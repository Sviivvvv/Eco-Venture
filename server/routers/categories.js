import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

// returns all categories sorted by name
router.get('/categories', async (_req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, name FROM categories ORDER BY name ASC');
    res.json(rows);
  } catch (e) {
    
    console.error(e);
    res.status(500).json({ error: 'DB error' });
  }
});

// returns one category by id
router.get('/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id); // numeric id from the path
    const [[row]] = await pool.query('SELECT id, name FROM categories WHERE id = ?', [id]);
    if (!row) return res.status(404).json({ error: 'Not found' });
    res.json(row);
  } catch (e) {
   
    console.error(e);
    res.status(500).json({ error: 'DB error' });
  }
});

export default router;
