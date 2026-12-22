// Loads the sample events and bookings from the design.
// Existing documents are left alone unless you pass --force.
import { db } from '../src/firebase.js';
import { ALL_SEATS, formatDate, orderTotals } from '../../shared/pricing.js';

const ev = (id, title, category, date, time, venue, basePrice, booked, description, featured = false) => ({
  id, title, category, date, time, venue, basePrice, description, featured,
  capacity: ALL_SEATS.length, bookedSeats: booked.split(' '), status: 'Active',
});

const events = [
  ev('evt-1', 'Aurora Synthwave World Tour', 'Concerts', '2027-01-18', '8:00 PM', 'Skyline Amphitheater, Karachi', 65,
    'A3 A4 B2 C5 C6 D4 E1 E2 E7 F3', 'An electrifying audiovisual night featuring live analog synths, laser choreography, and special guest DJs.', true),
  ev('evt-2', 'Global AI & Cloud Summit 2027', 'Tech', '2027-02-04', '9:30 AM', 'Expo Convention Hall, Lahore', 120,
    'A1 A2 A5 A6 B4 B5 C2 C3 D6', 'Keynotes from leading engineers, hands-on agentic AI workshops, and startup networking lounges.'),
  ev('evt-3', 'Championship Night: Titans vs Pulse', 'Sports', '2027-01-25', '7:00 PM', 'National Indoor Arena, Karachi', 45,
    'A2 A3 B1 B2 B6 C1 C4 C5 D1 D2 D3 E5 E6 F4', 'High-stakes finals showdown under the bright lights with halftime entertainment and fan zones.'),
  ev('evt-4', 'The Phantom Echo — Stage Musical', 'Theater', '2027-02-12', '6:30 PM', 'Arts Council Main Stage, Islamabad', 55,
    'A4 A5 C3 C4 D5 F1 F2', 'A critically acclaimed theatrical production blending orchestral scores with breathtaking stagecraft.'),
  ev('evt-5', 'Late Night Stand-Up Showcase', 'Comedy', '2027-01-30', '9:00 PM', 'Harbour Comedy Club, Karachi', 30,
    'B3 B4 B5 C6 C7 E3 E4 F6 F7 F8', 'Five touring comedians bring brand-new sets for an unforgettable evening of non-stop laughs.'),
  ev('evt-6', 'Acoustic Sunset Sessions', 'Concerts', '2027-02-20', '5:30 PM', 'Clifton Waterfront Deck, Karachi', 40,
    'A6 B7 C2 D8', 'Intimate golden-hour performances by indie vocalists accompanied by coastal breezes.'),
];

const bk = (id, eventId, customerName, customerEmail, seats, promoCode, createdAt) => {
  const e = events.find((x) => x.id === eventId);
  return {
    id, userId: 'seed', eventId, eventTitle: e.title, eventDate: `${formatDate(e.date)} • ${e.time}`,
    eventVenue: e.venue, category: e.category, customerName, customerEmail, seats, promoCode,
    ...orderTotals(e.basePrice, seats, promoCode), status: 'Confirmed', createdAt,
  };
};

const bookings = [
  bk('EP-84921', 'evt-1', 'Amina Tariq', 'amina.t@example.com', ['A3', 'A4'], '', '2026-12-20T14:20:00Z'),
  bk('EP-84915', 'evt-3', 'Zain Malik', 'zain.m@example.com', ['C4', 'C5', 'D3'], '', '2026-12-21T09:10:00Z'),
  bk('EP-84902', 'evt-2', 'Hassan Raza', 'hassan.r@example.com', ['A1', 'A2'], 'SAVE10', '2026-12-22T11:05:00Z'),
];

const force = process.argv.includes('--force');
for (const [collection, docs] of [['events', events], ['bookings', bookings]]) {
  for (const { id, ...rest } of docs) {
    const ref = db.collection(collection).doc(id);
    if (!force && (await ref.get()).exists) continue;
    await ref.set(collection === 'bookings' ? { id, ...rest } : rest);
    console.log(`wrote ${collection}/${id}`);
  }
}
console.log('Seed complete.');
