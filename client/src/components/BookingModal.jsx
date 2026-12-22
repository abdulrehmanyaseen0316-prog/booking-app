import { useState } from 'react';
import {
  MAX_SEATS_PER_BOOKING, PROMO_CODES, SEAT_ROWS, formatDate, orderTotals, seatPrice,
} from '../../../shared/pricing.js';
import { auth } from '../firebase.js';
import { api, money } from '../lib.js';
import { Modal, ModalHeader, Ticket, useToast } from './ui.jsx';

const TIER = { VIP: 'text-violet-700 bg-violet-100', Gold: 'text-amber-700 bg-amber-100', General: 'text-slate-600 bg-slate-100' };

export default function BookingModal({ event, onClose, onViewTickets }) {
  const toast = useToast();
  const [step, setStep] = useState('seats');
  const [picked, setPicked] = useState([]);
  const [promoInput, setPromoInput] = useState('');
  const [promo, setPromo] = useState('');
  const [form, setForm] = useState({ customerName: '', customerEmail: '' });
  const [busy, setBusy] = useState(false);
  const [booking, setBooking] = useState(null);

  // Seats taken by someone else while this window is open drop out of the selection.
  const seats = picked.filter((s) => !event.bookedSeats.includes(s));
  const totals = orderTotals(event.basePrice, seats, promo);

  const toggle = (id) => {
    if (seats.includes(id)) return setPicked(seats.filter((s) => s !== id));
    if (seats.length >= MAX_SEATS_PER_BOOKING) return toast(`Maximum ${MAX_SEATS_PER_BOOKING} seats per booking.`, 'error');
    setPicked([...seats, id]);
  };

  const applyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    const valid = Object.hasOwn(PROMO_CODES, code);
    setPromo(valid ? code : '');
    toast(valid ? `${code} applied.` : 'Invalid promo code.', valid ? 'success' : 'error');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!seats.length) return setStep('seats');
    setBusy(true);
    try {
      const result = await api(auth, '/bookings', { body: { ...form, eventId: event.id, seats, promoCode: promo } });
      setBooking(result);
      setStep('done');
      toast(`Confirmed ${result.id}!`);
    } catch (err) {
      toast(err.message, 'error');
      setStep('seats');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal onClose={busy ? undefined : onClose} className="max-w-5xl">
      <ModalHeader eyebrow={event.category} title={event.title} onClose={onClose}
        subtitle={`${formatDate(event.date)} • ${event.time} • ${event.venue}`} />
      <div className="p-4 sm:p-6">
        {step === 'seats' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-5 min-w-0">
              <div className="bg-slate-900 text-slate-200 text-center py-2.5 rounded-2xl text-xs font-bold tracking-[0.25em] uppercase">Stage / Main Screen</div>
              <div className="space-y-3 bg-slate-50 p-3 sm:p-4 rounded-2xl border border-slate-200 overflow-x-auto">
                {SEAT_ROWS.map((row) => (
                  <div key={row.id} className="flex items-center justify-between gap-2 sm:gap-4">
                    <div className="flex items-center gap-2 w-24 sm:w-32 shrink-0">
                      <span className="font-bold text-slate-700 text-sm w-4">{row.id}</span>
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase ${TIER[row.tier]}`}>{row.tier}</span>
                      <span className="text-[11px] text-slate-400 hidden sm:inline">${Math.round(event.basePrice * row.mult)}</span>
                    </div>
                    <div className="flex gap-1.5 sm:gap-2">
                      {Array.from({ length: row.seats }, (_, i) => {
                        const id = `${row.id}${i + 1}`;
                        const booked = event.bookedSeats.includes(id);
                        const selected = seats.includes(id);
                        let cls = 'bg-slate-100 hover:bg-indigo-100 hover:border-indigo-400 text-slate-700 border-slate-200';
                        if (booked) cls = 'bg-slate-200 text-slate-400 border-slate-200 cursor-not-allowed opacity-60 line-through';
                        if (selected) cls = 'bg-indigo-600 text-white border-indigo-600 scale-105';
                        return (
                          <button key={id} disabled={booked} onClick={() => toggle(id)} aria-label={`Seat ${id}`} aria-pressed={selected}
                            className={`w-8 h-8 sm:w-9 sm:h-9 shrink-0 rounded-lg border text-xs font-bold transition-all ${cls}`}>{i + 1}</button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-5 text-xs font-medium text-slate-600">
                {[['bg-slate-100 border border-slate-300', 'Available'], ['bg-indigo-600', 'Selected'], ['bg-slate-300', 'Already Booked']].map(([c, l]) => (
                  <span key={l} className="flex items-center gap-1.5"><span className={`w-3.5 h-3.5 rounded ${c}`} />{l}</span>
                ))}
              </div>
            </div>

            <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-4 self-start">
              <h4 className="font-bold">Order Summary</h4>
              <div className="flex flex-wrap gap-1.5">
                {seats.length ? seats.map((s) => (
                  <span key={s} className="px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700 text-xs font-bold">{s} (${seatPrice(event.basePrice, s)})</span>
                )) : <span className="text-xs text-slate-400">Select one or more seats on the map to begin.</span>}
              </div>
              <div>
                <label className="label" htmlFor="promo">Promo Code</label>
                <div className="flex gap-2">
                  <input id="promo" value={promoInput} onChange={(e) => setPromoInput(e.target.value)} placeholder="SAVE10" className="field uppercase" />
                  <button onClick={applyPromo} className="px-3.5 rounded-xl bg-slate-900 text-white text-xs font-semibold">Apply</button>
                </div>
              </div>
              <dl className="border-t border-slate-200 pt-3 space-y-2 text-sm text-slate-600">
                <div className="flex justify-between"><dt>Subtotal</dt><dd>{money(totals.subtotal)}</dd></div>
                {promo && <div className="flex justify-between text-emerald-600 font-medium"><dt>Promo ({promo})</dt><dd>-{money(totals.discount)}</dd></div>}
                <div className="flex justify-between"><dt>Service Fees ({seats.length}×)</dt><dd>{money(totals.fees)}</dd></div>
                <div className="flex justify-between font-extrabold text-slate-900 text-base pt-2 border-t border-slate-200"><dt>Total</dt><dd>{money(totals.total)}</dd></div>
              </dl>
              <button disabled={!seats.length} onClick={() => setStep('checkout')} className="btn-primary w-full">Continue to Checkout →</button>
            </div>
          </div>
        )}

        {step === 'checkout' && (
          <form onSubmit={submit} className="max-w-xl mx-auto space-y-4">
            <button type="button" onClick={() => setStep('seats')} className="text-xs font-semibold text-indigo-600">← Back to Seat Selection</button>
            <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex items-center justify-between text-sm text-indigo-900">
              <p className="font-bold">{seats.length} Ticket(s): {seats.join(', ')}</p>
              <p className="text-lg font-extrabold">{money(totals.total)}</p>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="label" htmlFor="name">Full Name</label>
                <input id="name" required maxLength={100} className="field" placeholder="Jane Doe" value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })} />
              </div>
              <div>
                <label className="label" htmlFor="email">Email Address</label>
                <input id="email" required type="email" className="field" placeholder="jane@example.com" value={form.customerEmail}
                  onChange={(e) => setForm({ ...form, customerEmail: e.target.value })} />
              </div>
            </div>
            <p className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
              Demo checkout: no payment is taken and no card details are collected.
            </p>
            <button disabled={busy || !seats.length} className="btn-primary w-full py-3.5">
              {busy ? 'Booking…' : `Confirm Booking ${money(totals.total)}`}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="max-w-md mx-auto text-center space-y-5">
            <h4 className="text-2xl font-extrabold">Booking Confirmed!</h4>
            <Ticket booking={booking} />
            <div className="flex gap-3">
              <button onClick={onClose} className="btn-primary flex-1">Done</button>
              <button onClick={onViewTickets} className="flex-1 rounded-xl border border-slate-200 text-sm font-semibold">View My Tickets</button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
