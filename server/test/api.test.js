// Run with `npm test` (starts the Firebase emulators).
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { app } from '../src/app.js';
import { auth, db } from '../src/firebase.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Tests only run against the emulator.');

let server, base, alice, bob, admin, eventId;

async function signUp() {
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ returnSecureToken: true, email: `u${Math.random()}@test.dev`, password: 'secret123' }) },
  );
  return res.json();
}

const call = async (user, method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user && { Authorization: `Bearer ${user.idToken}` }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

const book = (user, seats, extra = {}) =>
  call(user, 'POST', '/api/bookings', { eventId, seats, customerName: 'Test', customerEmail: 't@test.dev', ...extra });

const newEvent = { title: 'Test Gig', category: 'Concerts', basePrice: 50, date: '2027-05-01', time: '8:00 PM', venue: 'Hall' };

before(async () => {
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
  [alice, bob] = [await signUp(), await signUp()];
  const a = await signUp();
  await auth.setCustomUserClaims(a.localId, { admin: true });
  const res = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: a.email, password: 'secret123', returnSecureToken: true }) },
  );
  admin = await res.json();
});

after(() => server.close());

test('only admins can create events', async () => {
  assert.equal((await call(null, 'POST', '/api/events', newEvent)).status, 401);
  assert.equal((await call(alice, 'POST', '/api/events', newEvent)).status, 403);
  const res = await call(admin, 'POST', '/api/events', newEvent);
  assert.equal(res.status, 201);
  eventId = res.body.id;
});

test('server calculates the price and ignores client totals', async () => {
  const res = await book(alice, ['A1', 'E1'], { promoCode: 'save10', total: 1 });
  assert.equal(res.status, 201);
  assert.equal(res.body.subtotal, 140);
  assert.equal(res.body.total, 135);
});

test('simultaneous buyers cannot get the same seat', async () => {
  const results = await Promise.all([book(alice, ['C1']), book(bob, ['C1'])]);
  assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
});

test('invalid seats are rejected', async () => {
  assert.equal((await book(alice, ['Z9'])).status, 400);
  assert.equal((await book(alice, [])).status, 400);
});

test('cancel releases seats and is limited to owner or admin', async () => {
  const { body } = await book(alice, ['F8']);
  assert.equal((await call(bob, 'POST', `/api/bookings/${body.id}/cancel`)).status, 404);
  assert.equal((await call(alice, 'POST', `/api/bookings/${body.id}/cancel`)).status, 200);
  assert.equal((await call(admin, 'POST', `/api/bookings/${body.id}/cancel`)).status, 409);
  const event = (await db.collection('events').doc(eventId).get()).data();
  assert.ok(!event.bookedSeats.includes('F8'));
});

test('paused events cannot be booked; events with bookings cannot be deleted', async () => {
  await call(admin, 'PATCH', `/api/events/${eventId}/status`, { status: 'Paused' });
  assert.equal((await book(bob, ['D1'])).status, 409);
  assert.equal((await call(admin, 'DELETE', `/api/events/${eventId}`)).status, 409);
});
