import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, NavLink, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './components/ui.jsx';
import './index.css';
import Storefront from './pages/Storefront.jsx';

const Admin = lazy(() => import('./pages/Admin.jsx'));

const tab = ({ isActive }) => `px-3 py-1 rounded-md font-semibold ${isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'}`;

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <nav className="bg-slate-900 h-[45px] px-4 flex items-center justify-between sticky top-0 z-50 text-sm">
          <span className="font-medium text-slate-300">EventPulse <span className="hidden sm:inline text-slate-500">| Live sync across Storefront & Admin</span></span>
          <div className="bg-slate-800 p-0.5 rounded-lg border border-slate-700">
            <NavLink to="/" end className={tab}>Customer View</NavLink>
            <NavLink to="/admin" className={tab}>Admin Panel</NavLink>
          </div>
        </nav>
        <Suspense fallback={<p className="p-16 text-center">Loading…</p>}>
          <Routes>
            <Route path="/admin" element={<Admin />} />
            <Route path="*" element={<Storefront />} />
          </Routes>
        </Suspense>
      </ToastProvider>
    </BrowserRouter>
  </StrictMode>,
);
