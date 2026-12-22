import { onSnapshot } from 'firebase/firestore';
import { useEffect, useState } from 'react';

export const CATEGORY_GRADIENTS = {
  Concerts: 'from-violet-600 via-purple-600 to-indigo-700',
  Sports: 'from-emerald-500 via-teal-600 to-cyan-700',
  Theater: 'from-rose-500 via-pink-600 to-fuchsia-700',
  Tech: 'from-blue-600 via-indigo-600 to-slate-800',
  Comedy: 'from-amber-500 via-orange-500 to-rose-600',
};

export const money = (n) => `$${Number(n || 0).toFixed(2).replace(/\.00$/, '')}`;

export const newestFirst = (a, b) => b.createdAt.localeCompare(a.createdAt);

// Live Firestore query. Pass null to skip. `queryKey` must change when the query does.
export function useLive(makeQuery, queryKey) {
  const [state, setState] = useState({ docs: [], loading: true, error: null });
  useEffect(() => {
    setState({ docs: [], loading: true, error: null });
    const q = makeQuery();
    if (!q) return undefined;
    return onSnapshot(
      q,
      (snap) => setState({ docs: snap.docs.map((d) => ({ ...d.data(), id: d.id })), loading: false, error: null }),
      (error) => setState({ docs: [], loading: false, error }),
    );
  }, [queryKey]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}

export async function api(auth, path, { method = 'POST', body } = {}) {
  const token = await auth.currentUser?.getIdToken();
  const res = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Cannot reach the server.');
  return data;
}
