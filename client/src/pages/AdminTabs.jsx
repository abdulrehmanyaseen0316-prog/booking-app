import {
  ArcElement, CategoryScale, Chart, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip,
} from 'chart.js';
import { useState } from 'react';
import { Doughnut, Line } from 'react-chartjs-2';
import { CATEGORIES, formatDate } from '../../../shared/pricing.js';
import { Modal, ModalHeader, StatusBadge, Ticket } from '../components/ui.jsx';
import { money } from '../lib.js';

Chart.register(ArcElement, CategoryScale, Filler, Legend, LineElement, LinearScale, PointElement, Tooltip);

const pct = (e) => Math.round((e.bookedSeats.length / e.capacity) * 100);
const confirmedOnly = (list) => list.filter((b) => b.status === 'Confirmed');
const revenueOf = (list) => list.reduce((sum, b) => sum + b.total, 0);

function last7Days(bookings) {
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date();
    day.setDate(day.getDate() - (6 - i));
    return {
      label: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      revenue: revenueOf(bookings.filter((b) => new Date(b.createdAt).toDateString() === day.toDateString())),
    };
  });
}

function Table({ head, children }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left">
        <thead className="bg-slate-50 text-slate-500 text-xs uppercase tracking-wider">
          <tr>{head.map((h) => <th key={h} className="px-5 py-3">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

function BookingRow({ b, children }) {
  return (
    <tr className="hover:bg-slate-50">
      <td className="px-5 py-3.5 font-bold text-indigo-600 whitespace-nowrap">{b.id}</td>
      <td className="px-5 py-3.5"><p className="font-semibold text-slate-800">{b.customerName}</p><p className="text-xs text-slate-400">{b.customerEmail}</p></td>
      <td className="px-5 py-3.5 text-slate-700">{b.eventTitle}</td>
      <td className="px-5 py-3.5 text-xs font-semibold text-slate-600">{b.seats.join(', ')}</td>
      <td className="px-5 py-3.5 font-bold">{money(b.total)}</td>
      <td className="px-5 py-3.5"><StatusBadge status={b.status} /></td>
      {children}
    </tr>
  );
}

const BOOKING_HEAD = ['Booking ID', 'Customer', 'Event', 'Seats', 'Total', 'Status'];

export function Overview({ events, bookings, setTab }) {
  const confirmed = confirmedOnly(bookings);
  const sold = events.reduce((s, e) => s + e.bookedSeats.length, 0);
  const capacity = events.reduce((s, e) => s + e.capacity, 0);
  const days = last7Days(confirmed);
  const byCategory = confirmed.reduce((acc, b) => ({ ...acc, [b.category]: (acc[b.category] || 0) + b.total }), {});
  const kpis = [
    ['Total Revenue', money(revenueOf(confirmed)), `${confirmed.length} confirmed orders`],
    ['Seats Filled', sold, `of ${capacity} total capacity`],
    ['Active Events', events.filter((e) => e.status === 'Active').length, `${events.length} total in catalog`],
    ['Avg. Occupancy', `${capacity ? Math.round((sold / capacity) * 100) : 0}%`, 'Across all events'],
  ];
  const chartOptions = { responsive: true, maintainAspectRatio: false };

  return (
    <>
      <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(([label, value, sub]) => (
          <div key={label} className="card p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</p>
            <p className="text-3xl font-extrabold mt-2">{value}</p>
            <p className="text-xs text-slate-500 mt-1">{sub}</p>
          </div>
        ))}
      </div>
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="card p-5 lg:col-span-2 min-w-0">
          <h3 className="font-bold">Revenue Trend</h3>
          <p className="text-xs text-slate-500 mb-4">Confirmed revenue by booking day, last 7 days</p>
          <div className="h-64 relative">
            <Line options={{ ...chartOptions, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }, x: { grid: { display: false } } } }}
              data={{ labels: days.map((d) => d.label), datasets: [{ label: 'Revenue ($)', data: days.map((d) => d.revenue), borderColor: '#4f46e5', backgroundColor: 'rgba(79,70,229,0.1)', fill: true, tension: 0.3 }] }} />
          </div>
        </div>
        <div className="card p-5 min-w-0">
          <h3 className="font-bold">Sales by Category</h3>
          <p className="text-xs text-slate-500 mb-4">Distribution of confirmed revenue</p>
          <div className="h-64 relative">
            {confirmed.length ? (
              <Doughnut options={{ ...chartOptions, cutout: '65%', plugins: { legend: { position: 'bottom' } } }}
                data={{ labels: Object.keys(byCategory), datasets: [{ data: Object.values(byCategory), backgroundColor: ['#4f46e5', '#10b981', '#ec4899', '#f59e0b', '#0ea5e9'], borderWidth: 0 }] }} />
            ) : <p className="text-sm text-slate-400">No sales yet.</p>}
          </div>
        </div>
      </div>
      <div className="card overflow-hidden">
        <div className="p-5 flex justify-between">
          <h3 className="font-bold">Recent Bookings</h3>
          <button onClick={() => setTab('bookings')} className="text-sm font-semibold text-indigo-600">View all →</button>
        </div>
        <Table head={BOOKING_HEAD}>{bookings.slice(0, 5).map((b) => <BookingRow key={b.id} b={b} />)}</Table>
      </div>
    </>
  );
}

export function Events({ events, run, openCreate }) {
  return (
    <div className="card overflow-hidden">
      <div className="p-5 flex justify-between items-center gap-3">
        <div>
          <h3 className="font-bold">All Events</h3>
          <p className="text-xs text-slate-500">Manage catalog, ticket inventory, and live visibility</p>
        </div>
        <button onClick={openCreate} className="btn-primary whitespace-nowrap">+ Create Event</button>
      </div>
      <Table head={['Event', 'Category', 'Date', 'Occupancy', 'Base Price', 'Status', 'Actions']}>
        {events.map((e) => {
          const next = e.status === 'Active' ? 'Paused' : 'Active';
          return (
            <tr key={e.id} className="hover:bg-slate-50">
              <td className="px-5 py-3.5"><p className="font-bold">{e.title}</p><p className="text-xs text-slate-500">{e.venue}</p></td>
              <td className="px-5 py-3.5">{e.category}</td>
              <td className="px-5 py-3.5 whitespace-nowrap">{formatDate(e.date)}</td>
              <td className="px-5 py-3.5 min-w-[140px]">
                <p className="text-xs font-semibold mb-1">{e.bookedSeats.length}/{e.capacity} ({pct(e)}%)</p>
                <div className="h-2 bg-slate-100 rounded-full"><div className="h-full bg-indigo-600 rounded-full" style={{ width: `${pct(e)}%` }} /></div>
              </td>
              <td className="px-5 py-3.5 font-bold">{money(e.basePrice)}</td>
              <td className="px-5 py-3.5"><StatusBadge status={e.status} /></td>
              <td className="px-5 py-3.5 whitespace-nowrap space-x-3 text-xs font-semibold">
                <button className="text-indigo-600" onClick={() => run(`/events/${e.id}/status`, { method: 'PATCH', body: { status: next } }, `"${e.title}" is now ${next}.`)}>
                  {e.status === 'Active' ? 'Pause' : 'Activate'}
                </button>
                <button className="text-rose-600" onClick={() => window.confirm(`Delete "${e.title}"? This cannot be undone.`) && run(`/events/${e.id}`, { method: 'DELETE' }, `Deleted "${e.title}".`)}>
                  Delete
                </button>
              </td>
            </tr>
          );
        })}
      </Table>
    </div>
  );
}

export function Bookings({ bookings, run }) {
  const [search, setSearch] = useState('');
  const [preview, setPreview] = useState(null);
  const q = search.toLowerCase();
  const list = bookings.filter((b) => [b.id, b.customerName, b.eventTitle].some((v) => v.toLowerCase().includes(q)));
  return (
    <div className="card overflow-hidden">
      <div className="p-5 flex flex-col sm:flex-row justify-between gap-3">
        <div>
          <h3 className="font-bold">Bookings & Orders</h3>
          <p className="text-xs text-slate-500">Search orders, inspect digital tickets, or process refunds</p>
        </div>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ID, name, or event..." className="field sm:w-72" />
      </div>
      <Table head={[...BOOKING_HEAD, 'Actions']}>
        {list.map((b) => (
          <BookingRow key={b.id} b={b}>
            <td className="px-5 py-3.5 whitespace-nowrap space-x-3 text-xs font-semibold">
              <button className="text-indigo-600" onClick={() => setPreview(b)}>View Ticket</button>
              {b.status === 'Confirmed' && (
                <button className="text-rose-600" onClick={() => window.confirm(`Refund ${b.id}?`) && run(`/bookings/${b.id}/cancel`, {}, `${b.id} cancelled and seats released.`)}>Refund</button>
              )}
            </td>
          </BookingRow>
        ))}
      </Table>
      {preview && <Modal onClose={() => setPreview(null)} className="max-w-md"><Ticket booking={preview} /></Modal>}
    </div>
  );
}

export function Analytics({ events, bookings }) {
  const confirmed = confirmedOnly(bookings);
  const top = [...events].sort((a, b) => b.bookedSeats.length - a.bookedSeats.length)[0];
  const insights = [
    ['Average Order Value', money(confirmed.length ? revenueOf(confirmed) / confirmed.length : 0)],
    ['Top Selling Event', top?.title || 'N/A'],
    ['Cancellation Rate', `${bookings.length ? Math.round(((bookings.length - confirmed.length) / bookings.length) * 100) : 0}%`],
  ];
  return (
    <div className="grid lg:grid-cols-2 gap-6">
      <div className="card p-6 space-y-4">
        <h3 className="font-bold">Occupancy Rate by Event</h3>
        {events.map((e) => (
          <div key={e.id}>
            <div className="flex justify-between gap-4 text-xs font-semibold mb-1">
              <span className="truncate">{e.title}</span><span className="text-indigo-600 shrink-0">{pct(e)}% ({e.bookedSeats.length}/{e.capacity})</span>
            </div>
            <div className="h-2.5 bg-slate-100 rounded-full"><div className="h-full bg-gradient-to-r from-indigo-500 to-violet-600 rounded-full" style={{ width: `${pct(e)}%` }} /></div>
          </div>
        ))}
      </div>
      <div className="card p-6 space-y-3 self-start">
        <h3 className="font-bold">Quick Insights</h3>
        {insights.map(([label, value]) => (
          <div key={label} className="p-3.5 rounded-xl bg-slate-50 flex justify-between gap-3 text-sm">
            <span className="text-slate-500">{label}</span><span className="font-bold text-right">{value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CreateEventModal({ run, onClose }) {
  const [form, setForm] = useState({ title: '', category: 'Concerts', basePrice: 49, date: '2027-03-10', time: '7:30 PM', venue: '', description: '' });
  const [busy, setBusy] = useState(false);
  const bind = (key) => ({ id: key, value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }), className: 'field' });
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await run('/events', { body: form }, `Published "${form.title}".`);
    setBusy(false);
    if (ok) onClose();
  };
  const field = (key, label, input) => <div><label className="label" htmlFor={key}>{label}</label>{input}</div>;
  return (
    <Modal onClose={onClose}>
      <ModalHeader title="Create New Event" onClose={onClose} />
      <form onSubmit={submit} className="p-6 space-y-4">
        {field('title', 'Event Title', <input required maxLength={120} placeholder="e.g. Midnight Jazz Festival" {...bind('title')} />)}
        <div className="grid grid-cols-2 gap-4">
          {field('category', 'Category', <select {...bind('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select>)}
          {field('basePrice', 'Base Price ($)', <input required type="number" min="10" {...bind('basePrice')} />)}
          {field('date', 'Date', <input required type="date" {...bind('date')} />)}
          {field('time', 'Time', <input required maxLength={20} {...bind('time')} />)}
        </div>
        {field('venue', 'Venue & City', <input required maxLength={160} placeholder="e.g. Grand Arena, Karachi" {...bind('venue')} />)}
        {field('description', 'Description', <textarea rows={2} maxLength={500} {...bind('description')} />)}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold">Cancel</button>
          <button disabled={busy} className="btn-primary">{busy ? 'Publishing…' : 'Publish Event'}</button>
        </div>
      </form>
    </Modal>
  );
}
