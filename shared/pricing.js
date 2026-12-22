// Used by both the React app (display) and the API (the price actually charged).
export const CATEGORIES = ['Concerts', 'Sports', 'Theater', 'Tech', 'Comedy'];
export const SERVICE_FEE_PER_TICKET = 4.5;
export const MAX_SEATS_PER_BOOKING = 8;
export const PROMO_CODES = { SAVE10: 0.1 };

export const SEAT_ROWS = [
  { id: 'A', tier: 'VIP', mult: 1.8, seats: 8 },
  { id: 'B', tier: 'VIP', mult: 1.8, seats: 8 },
  { id: 'C', tier: 'Gold', mult: 1.35, seats: 8 },
  { id: 'D', tier: 'Gold', mult: 1.35, seats: 8 },
  { id: 'E', tier: 'General', mult: 1, seats: 8 },
  { id: 'F', tier: 'General', mult: 1, seats: 8 },
];

export const ALL_SEATS = SEAT_ROWS.flatMap((r) =>
  Array.from({ length: r.seats }, (_, i) => `${r.id}${i + 1}`),
);

export function seatPrice(basePrice, seatId) {
  const row = SEAT_ROWS.find((r) => r.id === seatId[0]);
  return Math.round(basePrice * row.mult);
}

const cents = (n) => Math.round(n * 100) / 100;

export function orderTotals(basePrice, seats, promoCode = '') {
  const subtotal = seats.reduce((sum, s) => sum + seatPrice(basePrice, s), 0);
  const discount = cents(subtotal * (PROMO_CODES[promoCode] || 0));
  const fees = cents(seats.length * SERVICE_FEE_PER_TICKET);
  return { subtotal, discount, fees, total: cents(subtotal - discount + fees) };
}

export function formatDate(iso) {
  return new Date(`${iso}T00:00:00`).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}
