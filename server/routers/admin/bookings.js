import { Router } from 'express';
import { pool } from '../../db.js';
import { authRequired, adminRequired } from '../../middleware/auth.js';
import { sendReceipt } from '../../utils/mailer.js';

const router = Router();
router.use(authRequired, adminRequired); // admin auth gate

// tiny helper to render the same receipt body for preview and email
function renderReceiptHtml(id, row) {
  // simple markup so most email clients display it correctly
  return `
    <h2>EcoVenture Receipt #${id}</h2>
    <p><b>${row.tourName}</b></p>
    <p>Date: ${row.bookingDate}</p>
    <p>Location: ${row.location || 'TBA'}</p>
    <p>Seats: ${row.seats}</p>
    <p>Payment: ${row.paymentType}</p>
    <p>Total: £${Number(row.totalPrice).toFixed(2)}</p>
  `;
}

/* Tours that have confirmed bookings (paginated) */
router.get('/bookings', async (req, res) => {
  const page = Math.max(parseInt(req.query.page || '1', 10), 1); // page number from query
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '10', 10), 1), 50); // hard cap for safety

  try {
    // summary per tour with confirmed bookings only
    const [items] = await pool.query(
      `SELECT
         t.id, t.name, t.image_url AS imageUrl, c.name AS category,
         COUNT(b.id)                  AS bookings,
         COALESCE(SUM(b.seats),0)     AS seats,
         COALESCE(SUM(b.total_price),0) AS revenue,
         MIN(b.booked_at)             AS firstBooked,
         MAX(b.booked_at)             AS lastBooked
       FROM tours t
       JOIN categories c ON c.id = t.category_id
       JOIN bookings b   ON b.tour_id = t.id AND b.status='confirmed'
       GROUP BY t.id
       ORDER BY lastBooked DESC
       LIMIT ? OFFSET ?`,
      [pageSize, (page - 1) * pageSize]
    );

    // total number of tours that have at least one confirmed booking
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM (
         SELECT 1
         FROM bookings b JOIN tours t ON t.id=b.tour_id
         WHERE b.status='confirmed'
         GROUP BY t.id
       ) x`
    );

    res.json({ page, pageSize, total, items });
  } catch (err) {
    // shields the route from crashing on DB errors
    res.status(500).json({ error: 'Failed to load bookings summary' });
  }
});

/* Bookings for one tour (paginated) */
router.get('/bookings/:tourId', async (req, res) => {
  const tourId = Number(req.params.tourId); // numeric id for the tour
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '10', 10), 1), 50);

  try {
    // basic tour info for the header
    const [[tour]] = await pool.query(
      `SELECT t.id, t.name, t.location, c.name AS category
       FROM tours t JOIN categories c ON c.id=t.category_id
       WHERE t.id=?`,
      [tourId]
    );
    if (!tour) return res.status(404).json({ error: 'Tour not found' });

    // count of confirmed bookings for the tour
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM bookings WHERE tour_id=? AND status='confirmed'`,
      [tourId]
    );

    // page of confirmed bookings ordered by most recent
    const [items] = await pool.query(
      `SELECT b.id, b.customer_name AS customer, b.contact_email AS email,
              b.booking_date AS bookingDate, b.seats,
              b.payment_type AS paymentType, b.total_price AS totalPrice,
              b.booked_at AS bookedAt, b.user_id AS userId
       FROM bookings b
       WHERE b.tour_id=? AND b.status='confirmed'
       ORDER BY b.booked_at DESC
       LIMIT ? OFFSET ?`,
      [tourId, pageSize, (page - 1) * pageSize]
    );

    res.json({ tour, page, pageSize, total, items });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load tour bookings' });
  }
});

/* Receipt preview for one booking */
router.get('/bookings/:bookingId/receipt', async (req, res) => {
  const id = Number(req.params.bookingId); // numeric id for the booking

  try {
    // fetches booking + tour details used in the receipt
    const [[row]] = await pool.query(
      `SELECT b.id, b.contact_email AS email, b.seats, b.total_price AS totalPrice,
              b.booking_date AS bookingDate, b.payment_type AS paymentType,
              t.name AS tourName, t.location
       FROM bookings b JOIN tours t ON t.id=b.tour_id
       WHERE b.id=?`,
      [id]
    );
    if (!row) return res.status(404).json({ error: 'Not found' });

    const html = renderReceiptHtml(id, row);
    res.json({ html, email: row.email });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load receipt' });
  }
});

/* Resend receipt email for a booking */
router.post('/bookings/:bookingId/resend', async (req, res) => {
  const id = Number(req.params.bookingId);

  try {
    // same data used for previewto avoid duplicate queries if cached upstream
    const [[row]] = await pool.query(
      `SELECT b.id, b.contact_email AS email, b.seats, b.total_price AS totalPrice,
              b.booking_date AS bookingDate, b.payment_type AS paymentType,
              t.name AS tourName, t.location
       FROM bookings b JOIN tours t ON t.id=b.tour_id
       WHERE b.id=?`,
      [id]
    );
    if (!row) return res.status(404).json({ error: 'Not found' });

    const html = renderReceiptHtml(id, row);

    await sendReceipt({ to: row.email, subject: `Your EcoVenture booking #${id}`, html });
    res.json({ ok: true });
  } catch (e) {
    // logs minimal info to avoid leaking internals in the response
    
    console.error('Resend failed:', e.message);
    res.status(500).json({ error: 'Failed to send email' });
  }
});

export default router;
