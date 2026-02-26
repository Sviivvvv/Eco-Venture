import { Router } from 'express';
import { pool } from '../../db.js';
import { authRequired } from '../../middleware/auth.js';

const r = Router();

// blocks non-admins; expects authRequired to set req.user
const ensureAdmin = (req, res, next) =>
  req.user?.role === 'admin' ? next() : res.status(403).json({ error: 'Admins only' });

// maps DB role to UI role
const mapDbToUi = (db) => (db === 'admin' ? 'admin' : 'customer');
// maps UI role to DB role
const mapUiToDb = (ui) => (ui === 'admin' ? 'admin' : 'student');

// list
r.get('/users', authRequired, ensureAdmin, async (req, res) => {
  const hasPaging = !!req.query.page;
  const q = (req.query.q || '').trim();
  const role = (req.query.role || '').toLowerCase(); // 'admin' | 'customer' | ''

  if (!hasPaging) {
    // non-paginated list for simple selects
    let where = '1=1';
    const args = [];
    if (q) { where += ' AND username LIKE ?'; args.push(`%${q}%`); }
    if (role === 'admin') where += ' AND role="admin"';
    else if (role === 'customer') where += ' AND role<>"admin"';

    try {
      const [rows] = await pool.query(
        `SELECT id, username, role FROM users WHERE ${where} ORDER BY (role='admin') DESC, id DESC`,
        args
      );
      return res.json(rows.map((u) => ({ ...u, role: mapDbToUi(u.role) })));
    } catch {
      return res.status(500).json({ error: 'Failed to load users' });
    }
  }

  // server-side pagination
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '10', 10), 1), 50);

  let where = '1=1';
  const args = [];
  if (q) { where += ' AND username LIKE ?'; args.push(`%${q}%`); }
  if (role === 'admin') where += ' AND role="admin"';
  else if (role === 'customer') where += ' AND role<>"admin"';

  try {
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM users WHERE ${where}`,
      args
    );

    const [rows] = await pool.query(
      `SELECT id, username, role
       FROM users
       WHERE ${where}
       ORDER BY (role='admin') DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...args, pageSize, (page - 1) * pageSize]
    );

    res.json({
      page,
      pageSize,
      total,
      items: rows.map((u) => ({ ...u, role: mapDbToUi(u.role) })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load users' });
  }
});

// change role (expects 'customer' or 'admin')
r.put('/users/:id/role', authRequired, ensureAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const uiRole = (req.body?.role || '').toLowerCase();
  if (!['customer', 'admin'].includes(uiRole)) return res.status(400).json({ error: 'Invalid role' });

  try {
    const dbRole = mapUiToDb(uiRole);
    await pool.query('UPDATE users SET role=? WHERE id=?', [dbRole, id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to change role' });
  }
});

// delete user
r.delete('/users/:id', authRequired, ensureAdmin, async (req, res) => {
  const id = Number(req.params.id);
  try {
    await pool.query('DELETE FROM users WHERE id=?', [id]);
    res.status(204).end();
  } catch {
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

export default r;
