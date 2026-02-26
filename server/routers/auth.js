import { Router } from 'express';
import bcrypt from 'bcrypt';
import { pool } from '../db.js';
import { signToken, authRequired } from '../middleware/auth.js';

const router = Router();

/* Register — always creates a customer */
router.post('/register', async (req, res) => {
  try {
    const { username, password } = req.body; // raw creds from client
    if (!username || !password) return res.status(400).json({ error: 'username & password required' });

    // checks if username is already taken
    const [[exists]] = await pool.query('SELECT id FROM users WHERE username = ? LIMIT 1', [username]);
    if (exists) return res.status(409).json({ error: 'Username already taken' });

    // hashes the password before storing
    const hash = await bcrypt.hash(password, 10);

    // creates the user row
    const [result] = await pool.query(
      'INSERT INTO users (username, password) VALUES (?, ?)',
      [username, hash]
    );

    // issues a token for immediate login
    const user = { id: result.insertId, username, role: 'customer' };
    const token = signToken(user);
    res.status(201).json({ token, user });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

/* Login */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body; // raw creds from client
    if (!username || !password) return res.status(400).json({ error: 'username & password required' });

    // fetches the user by username
    const [[row]] = await pool.query(
      'SELECT id, username, password, role FROM users WHERE username = ? LIMIT 1',
      [username]
    );
    if (!row) return res.status(401).json({ error: 'Invalid credentials' });

    // verifies the password hash
    const ok = await bcrypt.compare(password, row.password);
    if (!ok) return res.status(401).json({ error: 'Invalid credentials' });

    // normalizes role value
    const role = row.role === 'admin' ? 'admin' : 'customer';
    const user = { id: row.id, username: row.username, role };

    // issues a token for the session
    const token = signToken(user);
    res.json({ token, user });
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

/* Me */
router.get('/me', authRequired, (req, res) => {
  // returns the basic profile from the verified token
  const role = req.user.role === 'admin' ? 'admin' : 'customer';
  res.json({ id: req.user.id, username: req.user.username, role });
});

export default router;
