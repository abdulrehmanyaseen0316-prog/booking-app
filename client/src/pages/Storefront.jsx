import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { collection, query, where } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CATEGORIES, formatDate } from '../../../shared/pricing.js';
import BookingModal from '../components/BookingModal.jsx';
import { Modal, ModalHeader, Ticket, useToast } from '../components/ui.jsx';
import { auth, db } from '../firebase.js';
import { CATEGORY_GRADIENTS, api, money, newestFirst, useLive } from '../lib.js';

const SORTS = {
  featured: () => 0,
  'date-asc': (a, b) => a.date.localeCompare(b.date),
  'price-asc': (a, b) => a.basePrice - b.basePrice,
  'price-desc': (a, b) => b.basePrice - a.basePrice,
};

export default function Storefront() {
  const toast = useToast();
  const [uid, setUid] = useState(null);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('featured');
  const [openId, setOpenId] = useState(null);
  const [showTickets, setShowTickets] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (user) => {
    if (user) return setUid(user.uid);
    signInAnonymously(auth).catch(() => toast('Could not start a session. Is Anonymous sign-in enabled?', 'error'));
  }), [toast]);

  const events = useLive(() => collection(db, 'events'), 'events');
  const mine = useLive(() => uid && query(collection(db, 'bookings'), where('userId', '==', uid)), uid);

  const active = events.docs.filter((e) => e.status === 'Active');
  const hero = active.find((e) => e.featured) || active[0];
  const q = search.trim().toLowerCase();
  const list = active
    .filter((e) => category === 'All' || e.category === category)
    .filter((e) => !q || [e.title, e.venue, e.category].some((v) => v.toLowerCase().includes(q)))
    .sort(SORTS[sort]);
  const openEvent = active.find((e) => e.id === openId);
  const myTickets = [...mine.docs].sort(newestFirst);
  const reset = () => { setCategory('All'); setSearch(''); setSort('featured'); };

  const cancel = async (id) => {
    if (!window.confirm('Cancel this ticket and release the seats?')) return;
    try {
      await api(auth, `/bookings/${id}/cancel`);
      toast(`Booking ${id} cancelled.`, 'info');
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <header className="bg-white/90 backdrop-blur-md border-b border-slate-200 sticky top-[45px] z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
          <button onClick={reset} className="text-xl font-extrabold tracking-tight">Event<span className="text-indigo-600">Pulse</span></button>
          <input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search events"
            placeholder="Search concerts, sports, venues, cities..."
            className="order-last md:order-none w-full md:max-w-md px-4 py-2 bg-slate-100 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-indigo-200 outline-none" />
          <div className="flex gap-2">
            <button onClick={() => setShowTickets(true)} className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-semibold">
              My Tickets
              <span className="min-w-[20px] h-5 px-1.5 inline-flex items-center justify-center text-xs font-bold bg-indigo-600 text-white rounded-full">
                {myTickets.filter((b) => b.status === 'Confirmed').length}
              </span>
            </button>
            <Link to="/admin" className="hidden sm:inline-flex items-center px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-indigo-50 text-sm font-semibold">Admin Panel</Link>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
        {events.loading && <p className="text-slate-500 text-center py-16">Loading events…</p>}
        {events.error && <p className="text-rose-600 text-center py-16">Could not load events. Check the Firestore setup and rules.</p>}

        {hero && (
          <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 text-white shadow-xl p-6 sm:p-10 lg:p-12 flex items-center justify-between gap-8">
            <div className="max-w-2xl space-y-4">
              <p className="inline-block px-3 py-1 rounded-full bg-white/15 text-xs font-semibold text-indigo-100">FEATURED EVENT • {hero.category.toUpperCase()}</p>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">{hero.title}</h1>
              <p className="text-indigo-100/90 text-sm sm:text-base">{hero.description}</p>
              <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-indigo-100 font-medium">
                <span>📅 {formatDate(hero.date)} • {hero.time}</span>
                <span>📍 {hero.venue}</span>
                <span className="text-amber-300 font-semibold">🔥 {hero.capacity - hero.bookedSeats.length} seats left</span>
              </div>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button onClick={() => setOpenId(hero.id)} className="px-6 py-3 rounded-xl bg-white text-indigo-900 font-bold text-sm hover:bg-indigo-50">
                  Book Tickets — From {money(hero.basePrice)}
                </button>
                <span className="text-xs text-indigo-200">Use code <strong className="text-white">SAVE10</strong> for 10% off</span>
              </div>
            </div>
            <div className="hidden lg:flex w-64 h-64 rounded-2xl bg-indigo-500/20 border border-white/15 items-center justify-center text-center shrink-0">
              <div>
                <p className="text-xs uppercase tracking-widest text-indigo-200 font-semibold">Starting At</p>
                <p className="text-5xl font-extrabold mt-1">{money(hero.basePrice)}</p>
                <p className="text-xs text-emerald-300 font-semibold mt-2">Instant Digital Ticket</p>
              </div>
            </div>
          </section>
        )}

        <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {['All', ...CATEGORIES].map((c) => (
              <button key={c} onClick={() => setCategory(c)} className={`px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap ${
                c === category ? 'bg-indigo-600 text-white' : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300'}`}>{c}</button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-slate-500 uppercase">
            Sort:
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-sm font-medium normal-case text-slate-700">
              <option value="featured">Featured</option>
              <option value="date-asc">Date: Soonest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </label>
        </section>

        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl sm:text-2xl font-bold">Upcoming Events</h2>
            <span className="text-sm text-slate-500">{list.length} event{list.length === 1 ? '' : 's'} available</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {list.map((e) => {
              const left = e.capacity - e.bookedSeats.length;
              return (
                <article key={e.id} className="card overflow-hidden flex flex-col hover:shadow-xl hover:-translate-y-0.5 transition-all">
                  <div className={`h-36 bg-gradient-to-br ${CATEGORY_GRADIENTS[e.category]} p-4 flex flex-col justify-between text-white text-xs font-semibold`}>
                    <div className="flex justify-between">
                      <span className="px-2.5 py-1 rounded-full bg-white/20">{e.category}</span>
                      <span className={`px-2.5 py-1 rounded-full font-bold ${left <= 12 ? 'bg-amber-400 text-slate-900' : 'bg-black/25'}`}>{left ? `${left} seats left` : 'Sold Out'}</span>
                    </div>
                    <p>{formatDate(e.date)} • {e.time}</p>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="font-bold text-lg leading-snug line-clamp-1">{e.title}</h3>
                      <p className="text-slate-500 text-sm mt-1 truncate">📍 {e.venue}</p>
                      <p className="text-slate-500 text-xs mt-2.5 line-clamp-2 leading-relaxed">{e.description}</p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <p className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">From</p>
                        <p className="text-lg font-extrabold">{money(e.basePrice)}</p>
                      </div>
                      <button disabled={!left} onClick={() => setOpenId(e.id)} className="btn-primary">{left ? 'Book Now' : 'Sold Out'}</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {!events.loading && !list.length && (
            <div className="text-center py-16 card">
              <p className="text-slate-500 font-medium">No events match your current search or filter.</p>
              <button onClick={reset} className="btn-primary mt-4">Clear Filters</button>
            </div>
          )}
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200 mt-12 py-8 px-4 text-center text-sm text-slate-500">© 2026 EventPulse Ticketing Platform</footer>

      {openEvent && uid && (
        <BookingModal key={openEvent.id} event={openEvent} onClose={() => setOpenId(null)}
          onViewTickets={() => { setOpenId(null); setShowTickets(true); }} />
      )}

      {showTickets && (
        <Modal onClose={() => setShowTickets(false)} className="max-w-2xl">
          <ModalHeader title="My Tickets" subtitle="All tickets booked from this browser" onClose={() => setShowTickets(false)} />
          <div className="p-5 sm:p-6 max-h-[70vh] overflow-y-auto space-y-4 bg-slate-50">
            {!myTickets.length && <p className="text-center py-12 text-slate-500">You haven't booked any tickets yet.</p>}
            {myTickets.map((b) => (
              <div key={b.id} className="space-y-2">
                <Ticket booking={b} />
                {b.status === 'Confirmed' && (
                  <div className="text-right">
                    <button onClick={() => cancel(b.id)} className="text-xs font-semibold text-rose-600 px-3 py-1 rounded-lg hover:bg-rose-50">Cancel Ticket & Release Seats</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
