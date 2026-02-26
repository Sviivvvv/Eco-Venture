import { Router } from 'express';
import { pool } from '../db.js';
import { authRequired } from '../middleware/auth.js';
import { emailSchema, seatsSchema, paymentTypeSchema, isoDateSchema, isWithinInclusive } from '../utils/validators.js';
import { sendReceipt } from '../utils/mailer.js';

const router = Router();

/* My bookings */
router.get('/me/bookings', authRequired, async (req, res) => {
  const userId = req.user.id;
  const page = Math.max(parseInt(req.query.page || '1', 10), 1); // current page
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '6', 10), 1), 30); // hard cap
  const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null; // optional filter

  try {
    // base filter for this user and confirmed bookings
    let sql = `
      FROM bookings b
      JOIN tours t      ON t.id = b.tour_id
      JOIN categories c ON c.id = t.category_id
      WHERE b.user_id = ? AND b.status = 'confirmed'
    `;
    const params = [userId];
    if (categoryId) { sql += ' AND c.id = ?'; params.push(categoryId); }

    // total for pagination
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total ${sql}`, params);

    // page of items ordered by most recent
    const [rows] = await pool.query(
      `SELECT b.id,
              b.tour_id       AS tourId,
              b.seats,
              b.total_price   AS totalPrice,
              b.booked_at     AS bookedAt,
              b.booking_date  AS bookingDate,
              b.location,
              b.contact_email AS contactEmail,
              b.payment_type  AS paymentType,
              t.name          AS tourName,
              t.price,
              t.start_date    AS tourStartDate,
              t.end_date      AS tourEndDate,
              t.image_url     AS imageUrl,
              c.id            AS categoryId,
              c.name          AS category
       ${sql}
       ORDER BY b.booked_at DESC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, (page - 1) * pageSize]
    );

    res.json({ page, pageSize, total, items: rows });
  } catch {
    res.status(500).json({ error: 'Failed to load bookings' });
  }
});

/* Cancel booking */
router.delete('/bookings/:id', authRequired, async (req, res) => {
  const id = Number(req.params.id); // booking id
  try {
    // sets status to cancelled for this user's booking
    await pool.query('UPDATE bookings SET status="cancelled" WHERE id=? AND user_id=?', [id, req.user.id]);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: 'Failed to cancel booking' });
  }
});

/* Create booking and emits socket events */
router.post('/bookings', authRequired, async (req, res) => {
  try {
    const { tourId, seats, bookingDate, contactEmail, paymentType, paymentMethodId } = req.body;

    // basic input validation
    const nSeats = seatsSchema.parse(Number(seats));
    const date   = isoDateSchema.parse(String(bookingDate || ''));
    const email  = emailSchema.parse(String(contactEmail || ''));
    const pType  = paymentTypeSchema.parse(String(paymentType || 'pay_on_site'));

    // tour lookup
    const [[tour]] = await pool.query(
      `SELECT id, name, location, price, available_slots AS availableSlots, start_date AS startDate, end_date AS endDate
       FROM tours WHERE id = ?`,
      [Number(tourId)]
    );
    if (!tour) return res.status(404).json({ error: 'Tour not found' });

    // check date is within tour window
    if (!isWithinInclusive(date, tour.startDate, tour.endDate)) {
      return res.status(400).json({ error: 'Date must be within tour start/end' });
    }

    // seats remaining for that date
    const [[agg]] = await pool.query(
      `SELECT COALESCE(SUM(seats),0) AS seatsBooked
       FROM bookings WHERE tour_id=? AND booking_date=? AND status='confirmed'`,
      [tour.id, date]
    );
    const remaining = Math.max(Number(tour.availableSlots) - Number(agg?.seatsBooked || 0), 0);
    if (nSeats > remaining) return res.status(400).json({ error: `Only ${remaining} seats remaining for ${date}` });

    // optional saved card check
    let pmId = null;
    if (pType === 'card') {
      if (!paymentMethodId) return res.status(400).json({ error: 'paymentMethodId required for card payments' });
      const [[pm]] = await pool.query('SELECT id FROM payment_methods WHERE id=? AND user_id=?', [paymentMethodId, req.user.id]);
      if (!pm) return res.status(400).json({ error: 'Invalid payment method' });
      pmId = pm.id;
    }

    // total cost for the booking
    const totalPrice = Number(tour.price) * nSeats;

    // insert booking
    const [result] = await pool.query(
      `INSERT INTO bookings (tour_id, user_id, customer_name, location, contact_email,
                             seats, booking_date, payment_type, payment_method_id, total_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [tour.id, req.user.id, req.user.username, tour.location, email, nSeats, date, pType, pmId, totalPrice]
    );

    // socket notifications for user and admins
    const io = req.app.get('io');
    const payload = {
      booking_id: result.insertId,
      tour_id: tour.id,
      seats: nSeats,
      total_price: totalPrice,
      booking_date: date,
      customer_name: req.user.username,
    };
    if (req.user?.id) io?.to(`user:${req.user.id}`).emit('bookings:confirmed', payload); // user room
    io?.to('admins').emit('admin:bookings:new', payload); // admins room

    // email receipt
    sendReceipt({
      to: email,
      subject: `Your EcoVenture booking #${result.insertId}`,
      html: `
        <h2>Thanks for your booking!</h2>
        <p><b>${tour.name}</b> — ${date}</p>
        <p>Location: ${tour.location || 'TBA'}</p>
        <p>Seats: ${nSeats}</p>
        <p>Payment: ${pType}${pmId ? ' (saved card)' : ''}</p>
        <p>Total: £${totalPrice.toFixed(2)}</p>
      `,
    }).catch(e => console.error('Email error:', e.message));

    res.status(201).json({ id: result.insertId, totalPrice, remaining: remaining - nSeats });
  } catch (e) {
    if (e.issues) return res.status(400).json({ error: 'Invalid input', details: e.issues });
    // eslint-disable-next-line no-console
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

/* Update booking (date or seats) */
router.put('/bookings/:id', authRequired, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { seats, bookingDate, contactEmail, paymentType, paymentMethodId } = req.body;

    // checks ownership and status
    const [[bk]] = await pool.query('SELECT * FROM bookings WHERE id=? AND user_id=? AND status="confirmed"', [id, req.user.id]);
    if (!bk) return res.status(404).json({ error: 'Booking not found' });

    // pulls tour limits for validation
    const [[tour]] = await pool.query(
      `SELECT id, price, available_slots AS availableSlots, start_date AS startDate, end_date AS endDate
       FROM tours WHERE id=?`,
      [bk.tour_id]
    );

    // validation with current values as defaults
    const nSeats = seatsSchema.parse(Number(seats));
    const date   = isoDateSchema.parse(String(bookingDate || bk.booking_date));
    const email  = emailSchema.parse(String(contactEmail || bk.contact_email));
    const pType  = paymentTypeSchema.parse(String(paymentType || bk.payment_type));

    // date must be within tour window
    if (!isWithinInclusive(date, tour.startDate, tour.endDate)) {
      return res.status(400).json({ error: 'Date must be within tour start/end' });
    }

    // seats remaining excluding this booking
    const [[agg]] = await pool.query(
      `SELECT COALESCE(SUM(seats),0) AS seatsBooked
       FROM bookings
       WHERE tour_id=? AND booking_date=? AND status='confirmed' AND id<>?`,
      [tour.id, date, id]
    );
    const remaining = Math.max(Number(tour.availableSlots) - Number(agg?.seatsBooked || 0), 0);
    if (nSeats > remaining) return res.status(400).json({ error: `Only ${remaining} seats remaining for ${date}` });

    // optional saved card reference
    let pmId = null;
    if (pType === 'card' && paymentMethodId) {
      const [[pm]] = await pool.query('SELECT id FROM payment_methods WHERE id=? AND user_id=?', [paymentMethodId, req.user.id]);
      if (pm) pmId = pm.id;
    }

    // rebuild price from seats
    const totalPrice = Number(tour.price) * nSeats;

    // apply changes
    await pool.query(
      `UPDATE bookings
       SET seats=?, booking_date=?, contact_email=?, payment_type=?, payment_method_id=?, total_price=?
       WHERE id=? AND user_id=?`,
      [nSeats, date, email, pType, pmId, totalPrice, id, req.user.id]
    );

    res.json({ ok: true });
  } catch (e) {
    if (e.issues) return res.status(400).json({ error: 'Invalid input', details: e.issues });
   
    console.error(e);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
