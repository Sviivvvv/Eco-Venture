import { Router } from 'express';
import { pool } from '../../db.js';
import { upload, albumDirWeb, coverDirWeb } from '../../utils/uploader.js';
import fs from 'fs';
import fsp from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { authRequired } from '../../middleware/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// blocks non-admins and expects authRequired to set req.user
const ensureAdmin = (req, res, next) =>
  (!req.user || req.user.role !== 'admin') ? res.status(403).json({ error: 'Admins only' }) : next();

// maps a /storage/... web URL to a filesystem path
function diskFromWeb(webPath) {
  if (!webPath) return null;
  const clean = webPath.replace(/^\/+/, '');
  if (!clean.startsWith('storage/')) return null;
  const candidates = [
    path.join(__dirname, '..', '..', '..', 'public', clean),
    path.join(process.cwd(), 'public', clean),
  ];
  for (const p of candidates) if (fs.existsSync(p)) return p;
  return candidates[0];
}

// removes a file if it exists; ignores failures
async function safeUnlink(webPath) {
  try {
    const fp = diskFromWeb(webPath);
    if (fp && fs.existsSync(fp)) await fsp.unlink(fp);
  } catch {}
}

// sends a tour update to all connected clients; skips if socket server is missing
function emitTour(io, event, row) {
  if (!io || !row) return;
  io.emit(`tours:${event}`, {
    id: row.id,
    name: row.name,
    start_date: row.start_date,
    price: row.price,
    image_url: row.image_url,
    category_id: row.category_id,
  });
}

const r = Router();

// LIST
r.get('/tours', authRequired, ensureAdmin, async (req, res) => {
  const hasPaging = !!req.query.page;
  const q = (req.query.q || '').trim();

  if (!hasPaging) {
    // non-paginated search for admin tables or selects
    let where = '1=1';
    const args = [];
    if (q) {
      where += ' AND (name LIKE ? OR location LIKE ?)';
      args.push(`%${q}%`, `%${q}%`);
    }
    try {
      const [rows] = await pool.query(`SELECT * FROM tours WHERE ${where} ORDER BY id DESC`, args);
      return res.json(rows);
    } catch {
      return res.status(500).json({ error: 'Failed to load tours' });
    }
  }

  // server-side pagination with a hard cap
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '10', 10), 1), 50);

  let where = '1=1';
  const args = [];
  if (q) {
    where += ' AND (t.name LIKE ? OR t.location LIKE ?)';
    args.push(`%${q}%`, `%${q}%`);
  }

  try {
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM tours t WHERE ${where}`,
      args
    );

    const [rows] = await pool.query(
      `SELECT t.id, t.category_id, c.name AS category,
              t.name, t.location, t.description,
              t.price, t.available_slots,
              t.start_date, t.end_date,
              t.image_url
       FROM tours t
       JOIN categories c ON c.id = t.category_id
       WHERE ${where}
       ORDER BY t.id DESC
       LIMIT ? OFFSET ?`,
      [...args, pageSize, (page - 1) * pageSize]
    );

    res.json({ page, pageSize, total, items: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load tours' });
  }
});

// GET ONE + album
r.get('/tours/:id', authRequired, ensureAdmin, async (req, res) => {
  const id = Number(req.params.id);
  try {
    const [[tour]] = await pool.query('SELECT * FROM tours WHERE id=?', [id]);
    if (!tour) return res.status(404).json({ error: 'Not found' });

    // ordered album for gallery UIs
    const [album] = await pool.query(
      'SELECT id,tour_id,url,alt,sort_order FROM tour_images WHERE tour_id=? ORDER BY sort_order,id',
      [id]
    );
    res.json({ ...tour, album });
  } catch {
    res.status(500).json({ error: 'Failed to load tour' });
  }
});

// CREATE
r.post(
  '/tours',
  authRequired,
  ensureAdmin,
  upload.fields([{ name: 'cover', maxCount: 1 }, { name: 'album', maxCount: 50 }]),
  async (req, res) => {
    const {
      category_id, category_name, name, location, description,
      price, available_slots, start_date, end_date,
    } = req.body;

    try {
      // resolves category by id or name
      let catId = category_id ? Number(category_id) : null;
      if (!catId && category_name) {
        const [[row]] = await pool.query('SELECT id FROM categories WHERE name=?', [category_name]);
        catId = row?.id ?? null;
      }
      if (!catId) return res.status(400).json({ error: 'Category is required' });

      // optional cover upload
      const coverFile = req.files?.cover?.[0];
      const coverUrl = coverFile ? `${coverDirWeb}/${coverFile.filename}` : null;

      // creates the tour
      const [result] = await pool.query(
        `INSERT INTO tours (category_id,name,location,description,price,available_slots,start_date,end_date,image_url)
         VALUES (?,?,?,?,?,?,?,?,?)`,
        [
          catId,
          name ?? '',
          location ?? null,
          description ?? null,
          Number(price ?? 0),
          Number(available_slots ?? 0),
          start_date || null,
          end_date || null,
          coverUrl,
        ]
      );
      const tourId = result.insertId;

      // optional album upload
      const albumFiles = req.files?.album ?? [];
      if (albumFiles.length) {
        let sort = 1;
        const vals = albumFiles.map((f) => [tourId, `${albumDirWeb}/${f.filename}`, '', sort++]);
        await pool.query('INSERT INTO tour_images (tour_id,url,alt,sort_order) VALUES ?', [vals]);
      }

      const [[newTour]] = await pool.query('SELECT * FROM tours WHERE id=?', [tourId]);

      emitTour(req.app.get('io'), 'created', newTour);
      if (albumFiles.length) req.app.get('io')?.to('admins').emit('album:added', { tour_id: tourId, added: albumFiles.length });

      res.status(201).json(newTour);
    } catch {
      res.status(500).json({ error: 'Failed to create tour' });
    }
  }
);

// UPDATE
r.put(
  '/tours/:id',
  authRequired,
  ensureAdmin,
  upload.fields([{ name: 'cover', maxCount: 1 }, { name: 'album', maxCount: 50 }]),
  async (req, res) => {
    const id = Number(req.params.id);

    try {
      const [[tour]] = await pool.query('SELECT * FROM tours WHERE id=?', [id]);
      if (!tour) return res.status(404).json({ error: 'Not found' });

      const {
        category_id, category_name, name, location, description,
        price, available_slots, start_date, end_date,
      } = req.body;

      // picks current category unless a new one is supplied
      let catId = category_id ? Number(category_id) : tour.category_id;
      if (category_name) {
        const [[row]] = await pool.query('SELECT id FROM categories WHERE name=?', [category_name]);
        if (row?.id) catId = row.id;
      }

      // optional cover replacement
      const coverFile = req.files?.cover?.[0];
      let image_url = tour.image_url;
      if (coverFile) {
        await safeUnlink(tour.image_url);
        image_url = `${coverDirWeb}/${coverFile.filename}`;
        req.app.get('io')?.to('admins').emit('admin:cover-updated', { tour_id: id });
      }

      // updates core fields
      await pool.query(
        `UPDATE tours SET category_id=?, name=?, location=?, description=?, price=?, available_slots=?,
          start_date=?, end_date=?, image_url=? WHERE id=?`,
        [
          catId,
          name ?? tour.name,
          location ?? tour.location,
          description ?? tour.description,
          price ?? tour.price,
          available_slots ?? tour.available_slots,
          start_date ?? tour.start_date,
          end_date ?? tour.end_date,
          image_url,
          id,
        ]
      );

      // optional album additions
      const albumFiles = req.files?.album ?? [];
      if (albumFiles.length) {
        const [[{ maxSort }]] = await pool.query(
          'SELECT COALESCE(MAX(sort_order),0) AS maxSort FROM tour_images WHERE tour_id=?',
          [id]
        );
        let sort = Number(maxSort) + 1;
        const vals = albumFiles.map((f) => [id, `${albumDirWeb}/${f.filename}`, '', sort++]);
        await pool.query('INSERT INTO tour_images (tour_id,url,alt,sort_order) VALUES ?', [vals]);
        req.app.get('io')?.to('admins').emit('album:added', { tour_id: id, added: albumFiles.length });
      }

      const [[updated]] = await pool.query('SELECT * FROM tours WHERE id=?', [id]);
      emitTour(req.app.get('io'), 'updated', updated);
      res.json(updated);
    } catch {
      res.status(500).json({ error: 'Failed to update tour' });
    }
  }
);

// DELETE
r.delete('/tours/:id', authRequired, ensureAdmin, async (req, res) => {
  const id = Number(req.params.id);

  try {
    const [[tour]] = await pool.query('SELECT * FROM tours WHERE id=?', [id]);
    if (!tour) return res.status(404).json({ error: 'Not found' });

    // removes cover and album files from disk
    const [imgs] = await pool.query('SELECT url FROM tour_images WHERE tour_id=?', [id]);
    await safeUnlink(tour.image_url);
    await Promise.all(imgs.map((x) => safeUnlink(x.url)));

    // deletes the tour row
    await pool.query('DELETE FROM tours WHERE id=?', [id]);

    req.app.get('io')?.emit('tours:deleted', { id, name: tour.name });
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete tour' });
  }
});

// PATCH album item
r.patch('/tours/:id/album/:imgId', authRequired, ensureAdmin, upload.single('image'), async (req, res) => {
  const id = Number(req.params.id);
  const imgId = Number(req.params.imgId);

  try {
    const [[img]] = await pool.query('SELECT * FROM tour_images WHERE id=? AND tour_id=?', [imgId, id]);
    if (!img) return res.status(404).json({ error: 'Not found' });

    const { alt, sort_order } = req.body;
    let url = img.url;
    const replacing = !!req.file;
    if (replacing) {
      await safeUnlink(img.url);
      url = `${albumDirWeb}/${req.file.filename}`;
    }

    await pool.query('UPDATE tour_images SET url=?, alt=?, sort_order=? WHERE id=?', [
      url,
      alt ?? img.alt,
      sort_order ?? img.sort_order,
      imgId,
    ]);

    const [[updated]] = await pool.query('SELECT id,tour_id,url,alt,sort_order FROM tour_images WHERE id=?', [imgId]);

    req.app.get('io')?.to('admins').emit('album:updated', {
      tour_id: id,
      image_id: imgId,
      action: replacing ? 'replaced' : 'meta',
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Failed to update album item' });
  }
});

// DELETE album image
r.delete('/tours/:id/album/:imgId', authRequired, ensureAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const imgId = Number(req.params.imgId);

  try {
    const [[img]] = await pool.query('SELECT * FROM tour_images WHERE id=? AND tour_id=?', [imgId, id]);
    if (!img) return res.status(404).json({ error: 'Not found' });

    await safeUnlink(img.url);
    await pool.query('DELETE FROM tour_images WHERE id=?', [imgId]);

    req.app.get('io')?.to('admins').emit('album:deleted', { tour_id: id, image_id: imgId });
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete album item' });
  }
});

// BULK SORT
r.put('/tours/:id/album/sort', authRequired, ensureAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const { order = [] } = req.body || {};

  try {
    // order is an array of image ids in desired order
    if (!Array.isArray(order) || !order.length) return res.json({ ok: true });

    await Promise.all(
      order.map((imgId, i) =>
        pool.query('UPDATE tour_images SET sort_order=? WHERE id=? AND tour_id=?', [i + 1, imgId, id])
      )
    );

    req.app.get('io')?.to('admins').emit('album:updated', { tour_id: id, action: 'sorted' });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to sort album' });
  }
});

export default r;
