import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { collection } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { adminAuth, adminDb } from '../firebase.js';
import { api, newestFirst, useLive } from '../lib.js';
import { useToast } from '../components/ui.jsx';
import { Analytics, Bookings, CreateEventModal, Events, Overview } from './AdminTabs.jsx';

const TABS = { overview: 'Dashboard Overview', events: 'Events Management', bookings: 'Bookings & Orders', analytics: 'Analytics & Insights' };
const LABELS = { overview: 'Overview', events: 'Events', bookings: 'Bookings & Orders', analytics: 'Analytics' };

export default function Admin() {
  const [session, setSession] = useState({ loading: true });
  useEffect(() => onAuthStateChanged(adminAuth, async (user) => {
    if (!user) return setSession({});
    const { claims } = await user.getIdTokenResult(true);
    setSession({ user, isAdmin: claims.admin === true });
  }), []);

  if (session.loading) return <p className="p-16 text-center text-slate-500">Loading…</p>;
  if (!session.isAdmin) return <Login user={session.user} />;
  return <Console />;
}

function Login({ user }) {
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await signInWithEmailAndPassword(adminAuth, form.email, form.password);
    } catch {
      setError('Sign-in failed. Check your email and password.');
    }
  };
  return (
    <main className="min-h-[80vh] flex items-center justify-center p-4">
      <form onSubmit={submit} className="card w-full max-w-sm p-6 space-y-4">
        <h1 className="text-xl font-bold">Admin sign in</h1>
        {user && (
          <p className="text-sm text-rose-600">
            {user.email} is not an admin. <button type="button" onClick={() => signOut(adminAuth)} className="underline">Sign out</button>
          </p>
        )}
        {['email', 'password'].map((name) => (
          <div key={name}>
            <label className="label" htmlFor={name}>{name}</label>
            <input id={name} type={name} required className="field" value={form[name]} onChange={(e) => setForm({ ...form, [name]: e.target.value })} />
          </div>
        ))}
        {error && <p className="text-sm text-rose-600">{error}</p>}
        <button className="btn-primary w-full">Sign in</button>
        <Link to="/" className="block text-center text-sm text-indigo-600">← Back to Storefront</Link>
      </form>
    </main>
  );
}

function Console() {
  const toast = useToast();
  const [tab, setTab] = useState('overview');
  const [menu, setMenu] = useState(false);
  const [creating, setCreating] = useState(false);

  const events = useLive(() => collection(adminDb, 'events'), 'events');
  const bookingsLive = useLive(() => collection(adminDb, 'bookings'), 'bookings');
  const bookings = [...bookingsLive.docs].sort(newestFirst);

  const run = async (path, options, message) => {
    try {
      await api(adminAuth, path, options);
      toast(message);
      return true;
    } catch (err) {
      toast(err.message, 'error');
      return false;
    }
  };

  const props = { events: events.docs, bookings, run, setTab, openCreate: () => setCreating(true) };
  const View = { overview: Overview, events: Events, bookings: Bookings, analytics: Analytics }[tab];

  return (
    <div className="min-h-screen flex bg-slate-100">
      {menu && <div onClick={() => setMenu(false)} className="fixed inset-0 bg-slate-900/50 z-40 lg:hidden" />}
      <aside className={`fixed lg:sticky top-[45px] left-0 z-50 lg:z-30 h-[calc(100vh-45px)] w-64 shrink-0 bg-slate-900 text-slate-300 flex flex-col transition-transform ${menu ? '' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="p-5 border-b border-slate-800">
          <p className="font-bold text-white">EventPulse</p>
          <p className="text-[11px] uppercase tracking-wider text-indigo-400 font-semibold">Admin Console</p>
        </div>
        <nav className="flex-1 p-4 space-y-1.5">
          {Object.entries(LABELS).map(([key, label]) => (
            <button key={key} onClick={() => { setTab(key); setMenu(false); }}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl text-sm font-medium ${tab === key ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`}>{label}</button>
          ))}
        </nav>
        <div className="p-4 border-t border-slate-800 space-y-2">
          <Link to="/" className="block text-center px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-sm font-semibold">← Back to Storefront</Link>
          <button onClick={() => signOut(adminAuth)} className="w-full text-sm py-2 text-slate-400 hover:text-white">Sign out</button>
        </div>
      </aside>

      <div className="flex-1 min-w-0">
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between sticky top-[45px] z-20">
          <div className="flex items-center gap-3">
            <button onClick={() => setMenu(true)} aria-label="Open menu" className="lg:hidden p-2">☰</button>
            <h1 className="text-lg sm:text-xl font-bold">{TABS[tab]}</h1>
          </div>
          <button onClick={() => setCreating(true)} className="btn-primary whitespace-nowrap">+ Create Event</button>
        </header>
        <main className="p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
          {(events.error || bookingsLive.error) && <p className="text-rose-600">Could not load data. Check that the Firestore rules are deployed.</p>}
          <View {...props} />
        </main>
      </div>

      {creating && <CreateEventModal run={run} onClose={() => setCreating(false)} />}
    </div>
  );
}
