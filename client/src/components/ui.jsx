import { QRCodeSVG } from 'qrcode.react';
import { createContext, useCallback, useContext, useState } from 'react';
import { CATEGORY_GRADIENTS, money } from '../lib.js';

const ToastContext = createContext(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const toast = useCallback((message, type = 'success') => {
    const id = Math.random();
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 3500);
  }, []);
  const colors = { success: 'bg-slate-900', error: 'bg-rose-600', info: 'bg-indigo-600' };
  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div role="status" className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none">
        {toasts.map((t) => (
          <div key={t.id} className={`${colors[t.type]} text-white px-4 py-3 rounded-xl shadow-lg text-sm font-medium animate-fade-in`}>
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function Modal({ onClose, className = 'max-w-lg', children }) {
  return (
    <div className="fixed inset-0 z-[70] overflow-y-auto bg-slate-900/60 backdrop-blur-sm p-2 sm:p-6 flex" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}
        className={`m-auto w-full ${className} bg-white rounded-3xl shadow-2xl overflow-hidden animate-fade-in`}>
        {children}
      </div>
    </div>
  );
}

export function ModalHeader({ title, subtitle, eyebrow, onClose }) {
  return (
    <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50">
      <div>
        {eyebrow && <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">{eyebrow}</span>}
        <h3 className="text-lg font-bold text-slate-900">{title}</h3>
        {subtitle && <p className="text-xs sm:text-sm text-slate-500">{subtitle}</p>}
      </div>
      <button onClick={onClose} aria-label="Close" className="p-2 rounded-xl hover:bg-slate-200 text-slate-500">✕</button>
    </div>
  );
}

export function StatusBadge({ status }) {
  const ok = status === 'Confirmed' || status === 'Active';
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>
      {status}
    </span>
  );
}

export function Ticket({ booking: b }) {
  const field = (label, value, extra = 'text-slate-800') => (
    <div>
      <p className="text-slate-400 uppercase font-semibold">{label}</p>
      <p className={`font-bold mt-0.5 break-words ${extra}`}>{value}</p>
    </div>
  );
  return (
    <div className="rounded-2xl overflow-hidden shadow-lg border border-slate-200 bg-white text-left">
      <div className={`bg-gradient-to-r ${CATEGORY_GRADIENTS[b.category]} px-5 py-4 text-white flex items-center justify-between gap-3`}>
        <div>
          <p className="text-[10px] uppercase tracking-widest text-white/80 font-bold">EventPulse Pass • {b.category}</p>
          <p className="font-bold leading-tight mt-0.5">{b.eventTitle}</p>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold">{b.status}</span>
      </div>
      <div className="p-5 relative border-b border-dashed border-slate-200">
        <div className="ticket-notch -left-3" />
        <div className="ticket-notch -right-3" />
        <div className="grid grid-cols-2 gap-3 text-xs">
          {field('Attendee', b.customerName)}
          {field('Booking ID', b.id, 'text-indigo-600')}
          {field('Date & Time', b.eventDate, 'text-slate-700')}
          {field('Seats', b.seats.join(', '))}
        </div>
      </div>
      <div className="p-4 flex items-center justify-between gap-4 bg-slate-50">
        <div className="min-w-0">
          <p className="text-[11px] text-slate-400 uppercase font-semibold">Total Paid</p>
          <p className="text-xl font-extrabold text-slate-900">{money(b.total)}</p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">{b.eventVenue}</p>
        </div>
        <div className="bg-white p-2 rounded-xl border border-slate-200">
          <QRCodeSVG value={b.id} size={80} />
        </div>
      </div>
    </div>
  );
}
