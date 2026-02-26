import { Router } from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import mime from 'mime-types';
import { pool } from '../db.js';

const router = Router();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// uploaded files root
const storageRoot = path.join(__dirname, '..', 'public', 'storage');

// sends a file with cache headers
function sendFile(req, res, absPath) {
  if (!fs.existsSync(absPath)) return res.status(404).end();
  const type = mime.lookup(absPath) || 'application/octet-stream';
  const isHashed = /\.[a-f0-9]{8,}\./i.test(path.basename(absPath));
  const maxAge = isHashed ? 31536000 : 86400; // 365d vs 1d

  const stat = fs.statSync(absPath);
  const mtime = stat.mtime.toUTCString();

  // basic conditional request support
  if (req.headers['if-modified-since'] === mtime) return res.status(304).end();

  res.setHeader('Content-Type', type);
  res.setHeader('Last-Modified', mtime);
  res.setHeader('Cache-Control', `public, max-age=${maxAge}${isHashed ? ', immutable' : ''}`);

  fs.createReadStream(absPath).on('error', () => res.status(500).end()).pipe(res);
}

// maps "/storage/..." to an absolute path; blocks traversal
function resolveWebPath(webPath) {
  if (!webPath || !webPath.startsWith('/storage/')) return null;
  const rest = webPath.replace('/storage/', '');
  const abs = path.normalize(path.join(storageRoot, rest));
  if (!abs.startsWith(storageRoot)) return null;
  return abs;
}

// serves a file when its /storage/... path is sent as base64 in ?u=
router.get('/by-path', (req, res) => {
  const b64 = req.query.u;
  if (!b64) return res.status(400).json({ error: 'missing u' });

  let webPath;
  try {
    webPath = Buffer.from(String(b64), 'base64').toString('utf8');
  } catch {
    return res.status(400).json({ error: 'bad base64' });
  }

  const abs = resolveWebPath(webPath);
  if (!abs) return res.status(400).json({ error: 'invalid path' });
  return sendFile(req, res, abs);
});

// tour cover by tour id
router.get('/cover/:tourId', async (req, res) => {
  try {
    const { tourId } = req.params;
    const [rows] = await pool.query('SELECT image_url FROM tours WHERE id=?', [tourId]);
    if (!rows.length || !rows[0].image_url) return res.status(404).end();

    const abs = resolveWebPath(rows[0].image_url);
    if (!abs) return res.status(400).end();
    return sendFile(req, res, abs);
  } catch {
    return res.status(500).end();
  }
});

// album image by image id
router.get('/album/:imageId', async (req, res) => {
  try {
    const { imageId } = req.params;
    const [rows] = await pool.query('SELECT url FROM tour_images WHERE id=?', [imageId]);
    if (!rows.length) return res.status(404).end();

    const abs = resolveWebPath(rows[0].url);
    if (!abs) return res.status(400).end();
    return sendFile(req, res, abs);
  } catch {
    return res.status(500).end();
  }
});

export default router;
