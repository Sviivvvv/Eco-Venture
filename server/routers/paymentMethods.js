import { Router } from 'express';
import crypto from 'crypto';
import { pool } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { cardInputSchema } from '../utils/validators.js';

const router = Router();

/* list user's saved cards */
router.get('/payment-methods', authRequired, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, brand, last4, exp_month AS expMonth, exp_year AS expYear,
              name_on_card AS nameOnCard, is_default AS isDefault, created_at AS createdAt
       FROM payment_methods
       WHERE user_id=?
       ORDER BY is_default DESC, created_at DESC`,
      [req.user.id]
    );
    res.json(rows);
  } catch (e) {
    console.error(e); // dev log
    res.status(500).json({ error: 'Server error' });
  }
});

/* create a saved card; emits a socket notice on success or failure */
router.post('/payment-methods', authRequired, async (req, res) => {
  try {
    const vals = cardInputSchema.parse(req.body); // validates and normalizes inputs

    // fingerprint from PAN + expiry (no raw PAN stored)
    const fingerprint = crypto
      .createHash('sha256')
      .update(`${vals.cardNumber}|${vals.expMonth}|${vals.expYear}`)
      .digest('hex');

    const [result] = await pool.query(
      `INSERT INTO payment_methods
       (user_id, brand, last4, exp_month, exp_year, name_on_card, is_default, fingerprint)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, vals.brand, vals.last4, vals.expMonth, vals.expYear, vals.nameOnCard, 0, fingerprint]
    );

    const pm = {
      id: result.insertId,
      brand: vals.brand,
      last4: vals.last4,
      expMonth: vals.expMonth,
      expYear: vals.expYear,
      nameOnCard: vals.nameOnCard,
    };

    // success notification
    const io = req.app.get('io');
    io?.to(`user:${req.user.id}`).emit('pm:added', { id: pm.id, last4: pm.last4, brand: pm.brand });
    io?.to('admins').emit('admin:pm:new', { user_id: req.user.id, last4: pm.last4 });

    res.status(201).json(pm);
  } catch (e) {
    const io = req.app.get('io');

    if (e.issues) {
      // validation failed
      io?.to(`user:${req.user.id}`).emit('pm:error', { code: 'validation', message: 'Invalid card input' });
      return res.status(400).json({ error: 'Invalid card input', details: e.issues });
    }

    if (e?.code === 'ER_DUP_ENTRY') {
      // same card already saved
      io?.to(`user:${req.user.id}`).emit('pm:error', { code: 'duplicate', message: 'This card already exists' });
      return res.status(409).json({ error: 'This card already exists' });
    }

    console.error(e); // dev log
    // generic failure
    io?.to(`user:${req.user.id}`).emit('pm:error', { code: 'server', message: 'Server error' });
    return res.status(500).json({ error: 'Server error' });
  }
});

/* delete a saved card by id */
router.delete('/payment-methods/:id', authRequired, async (req, res) => {
  try {
    const id = Number(req.params.id);
    await pool.query('DELETE FROM payment_methods WHERE id=? AND user_id=?', [id, req.user.id]);
    const io = req.app.get('io');
    io?.to(`user:${req.user.id}`).emit('pm:deleted', { id }); // delete notification
    res.json({ ok: true });
  } catch (e) {
    console.error(e); // dev log
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
