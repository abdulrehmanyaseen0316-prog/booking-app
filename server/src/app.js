import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express from 'express';
import { auth, db, FieldValue } from './firebase.js';
import {
  ALL_SEATS, CATEGORIES, MAX_SEATS_PER_BOOKING, PROMO_CODES, formatDate, orderTotals,
} from '../../shared/pricing.js';

const fail = (status, message) => Object.assign(new Error(message), { status });
const text = (value, label, max = 200) => {
  const s = typeof value === 'string' ? value.trim() : '';
  if (!s || s.length > max) throw fail(400, `${label} is required (max ${max} characters).`);
  return s;
};

async function requireUser(req, res, next) {
  const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
  if (!token) return next(fail(401, 'Sign in required.'));
  try {
    req.user = await auth.verifyIdToken(token);
    next();
  } catch {
    next(fail(401, 'Your session has expired. Reload and try again.'));
  }
}

const requireAdmin = [
  requireUser,
  (req, res, next) => next(req.user.admin === true ? undefined : fail(403, 'Admin access only.')),
];

export const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Book seats. Price and availability are decided here, inside one transaction,
// so two buyers can never get the same seat.
app.post('/api/bookings', requireUser, async (req, res) => {
  const body = req.body || {};
  const eventId = text(body.eventId, 'Event', 100);
  if (eventId.includes('/')) throw fail(400, 'Invalid event.');
  const customerName = text(body.customerName, 'Name', 100);
  const customerEmail = text(body.customerEmail, 'Email', 200);
  if (!/^\S+@\S+\.\S+$/.test(customerEmail)) throw fail(400, 'Enter a valid email address.');
  const seats = Array.isArray(body.seats) ? [...new Set(body.seats)] : [];
  if (!seats.length || seats.length > MAX_SEATS_PER_BOOKING || !seats.every((s) => ALL_SEATS.includes(s))) {
    throw fail(400, `Choose between 1 and ${MAX_SEATS_PER_BOOKING} valid seats.`);
  }
  const promo = String(body.promoCode || '').trim().toUpperCase();
  const promoCode = Object.hasOwn(PROMO_CODES, promo) ? promo : '';

  const id = `EP-${randomBytes(4).toString('hex').toUpperCase()}`;
  const eventRef = db.collection('events').doc(eventId);

  const booking = await db.runTransaction(async (tx) => {
    const snap = await tx.get(eventRef);
    if (!snap.exists) throw fail(404, 'Event not found.');
    const event = snap.data();
    if (event.status !== 'Active') throw fail(409, 'This event is not open for booking.');
    const taken = seats.filter((s) => event.bookedSeats.includes(s));
    if (taken.length) throw fail(409, `Just booked by someone else: ${taken.join(', ')}.`);

    const data = {
      id,
      userId: req.user.uid,
      eventId,
      eventTitle: event.title,
      eventDate: `${formatDate(event.date)} • ${event.time}`,
      eventVenue: event.venue,
      category: event.category,
      customerName,
      customerEmail,
      seats,
      promoCode,
      ...orderTotals(event.basePrice, seats, promoCode),
      status: 'Confirmed',
      createdAt: new Date().toISOString(),
    };
    tx.create(db.collection('bookings').doc(id), data);
    tx.update(eventRef, { bookedSeats: FieldValue.arrayUnion(...seats) });
    return data;
  });

  res.status(201).json(booking);
});

// Customers cancel their own booking; admins can refund any booking.
app.post('/api/bookings/:id/cancel', requireUser, async (req, res) => {
  const ref = db.collection('bookings').doc(req.params.id);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || (snap.data().userId !== req.user.uid && req.user.admin !== true)) {
      throw fail(404, 'Booking not found.');
    }
    const booking = snap.data();
    if (booking.status === 'Cancelled') throw fail(409, 'Booking is already cancelled.');
    const eventRef = db.collection('events').doc(booking.eventId);
    const event = await tx.get(eventRef);
    tx.update(ref, { status: 'Cancelled', cancelledAt: new Date().toISOString() });
    if (event.exists) tx.update(eventRef, { bookedSeats: FieldValue.arrayRemove(...booking.seats) });
  });
  res.json({ ok: true });
});

app.post('/api/events', requireAdmin, async (req, res) => {
  const body = req.body || {};
  const category = body.category;
  if (!CATEGORIES.includes(category)) throw fail(400, 'Unknown category.');
  const basePrice = Number(body.basePrice);
  if (!Number.isFinite(basePrice) || basePrice < 10 || basePrice > 100000) {
    throw fail(400, 'Base price must be at least 10.');
  }
  const date = text(body.date, 'Date', 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) throw fail(400, 'Invalid date.');

  const ref = db.collection('events').doc();
  await ref.create({
    title: text(body.title, 'Title', 120),
    category,
    basePrice,
    date,
    time: text(body.time, 'Time', 20),
    venue: text(body.venue, 'Venue', 160),
    description: String(body.description || '').trim().slice(0, 500) || 'Live experience presented by EventPulse.',
    capacity: ALL_SEATS.length,
    bookedSeats: [],
    status: 'Active',
    featured: false,
  });
  res.status(201).json({ id: ref.id });
});

app.patch('/api/events/:id/status', requireAdmin, async (req, res) => {
  const status = req.body?.status;
  if (!['Active', 'Paused'].includes(status)) throw fail(400, 'Status must be Active or Paused.');
  const ref = db.collection('events').doc(req.params.id);
  if (!(await ref.get()).exists) throw fail(404, 'Event not found.');
  await ref.update({ status });
  res.json({ ok: true });
});

app.delete('/api/events/:id', requireAdmin, async (req, res) => {
  const ref = db.collection('events').doc(req.params.id);
  await db.runTransaction(async (tx) => {
    const confirmed = await tx.get(
      db.collection('bookings').where('eventId', '==', req.params.id).where('status', '==', 'Confirmed').limit(1),
    );
    if (!confirmed.empty) throw fail(409, 'This event has confirmed bookings. Refund them or pause the event instead.');
    tx.delete(ref);
  });
  res.json({ ok: true });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

// In production the API also serves the built React app.
const dist = fileURLToPath(new URL('../../client/dist', import.meta.url));
if (existsSync(dist)) {
  app.use(express.static(dist));
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: dist }));
}

app.use((err, req, res, next) => {
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : err.message });
});
