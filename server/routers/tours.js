import { Router } from 'express';
import { pool } from '../db.js';

const router = Router();

// lists tours with optional filters (categoryId, category name, search q)
router.get('/tours', async (req, res) => {
  try {
    const { categoryId, category, q } = req.query; // optional filters

    // base query + dynamic filters
    let sql = `
      SELECT t.id, t.name, t.description, c.name AS category,
             t.price, t.available_slots AS availableSlots,
             t.start_date AS startDate, t.end_date AS endDate,
             t.image_url AS imageUrl, t.category_id AS categoryId, t.location
      FROM tours t
      JOIN categories c ON c.id = t.category_id
      WHERE 1=1
    `;
    const params = [];

    // exact category match by id or name
    if (categoryId) { sql += ' AND t.category_id = ?'; params.push(Number(categoryId)); }
    if (category)   { sql += ' AND c.name = ?';        params.push(String(category)); }

    // simple search across name/description/category
    if (q) {
      sql += ' AND (t.name LIKE ? OR t.description LIKE ? OR c.name LIKE ?)';
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }

    // soonest first, then newest id
    sql += ' ORDER BY t.start_date ASC, t.id DESC';

    const [rows] = await pool.query(sql, params);
    res.json(rows);
  } catch (e) {
    // dev log
    console.error(e);
    res.status(500).json({ error: 'DB error' });
  }
});

// returns one tour plus its image list (cover first, then album)
router.get('/tours/:id', async (req, res) => {
  try {
    const tourId = Number(req.params.id);

    const [rows] = await pool.query(
      `SELECT t.id, t.name, t.description, c.name AS category,
              t.price, t.available_slots AS availableSlots,
              t.start_date AS startDate, t.end_date AS endDate,
              t.image_url AS imageUrl, t.category_id AS categoryId, t.location
       FROM tours t
       JOIN categories c ON c.id = t.category_id
       WHERE t.id = ?`,
      [tourId]
    );
    if (!rows.length) return res.status(404).json({ error: 'Not found' });

    const tour = rows[0];

    // album images ordered by sort then id
    const [imgs] = await pool.query(
      'SELECT url, alt FROM tour_images WHERE tour_id = ? ORDER BY sort_order ASC, id ASC',
      [tourId]
    );

    // cover first if present
    const images = [tour.imageUrl, ...imgs.map(i => i.url)].filter(Boolean);
    res.json({ ...tour, images });
  } catch (e) {
    // dev log
    console.error(e);
    res.status(500).json({ error: 'DB error' });
  }
});

// seats remaining for a given date; if no date, returns range info only
router.get('/tours/:id/availability', async (req, res) => {
  try {
    const tourId = Number(req.params.id);
    const date = String(req.query.date || '');

    // fetches capacity and date window
    const [[tour]] = await pool.query(
      'SELECT available_slots AS availableSlots, start_date AS startDate, end_date AS endDate FROM tours WHERE id=?',
      [tourId]
    );
    if (!tour) return res.status(404).json({ error: 'Tour not found' });

    // no date → just return window and capacity
    if (!date) {
      return res.json({
        date: null,
        availableSlots: Number(tour.availableSlots),
        startDate: tour.startDate,
        endDate: tour.endDate,
      });
    }

    // seats already booked for that date
    const [[agg]] = await pool.query(
      `SELECT COALESCE(SUM(seats),0) AS seatsBooked
       FROM bookings
       WHERE tour_id = ? AND booking_date = ? AND status='confirmed'`,
      [tourId, date]
    );

    const availableSlots = Number(tour.availableSlots || 0);
    const seatsBooked = Number(agg?.seatsBooked || 0);
    const slotsRemaining = Math.max(availableSlots - seatsBooked, 0);

    res.json({
      date,
      availableSlots,
      seatsBooked,
      slotsRemaining,
      startDate: tour.startDate,
      endDate: tour.endDate,
    });
  } catch (e) {
    // dev log
    console.error(e);
    res.status(500).json({ error: 'DB error' });
  }
});

export default router;
