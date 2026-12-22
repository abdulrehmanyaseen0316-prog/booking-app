import { initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyBPN2J-PyFC53qUw4Uis3KflkTUisIsqtM',
  authDomain: 'ticket-booking-app-384d9.firebaseapp.com',
  projectId: 'ticket-booking-app-384d9',
  storageBucket: 'ticket-booking-app-384d9.firebasestorage.app',
  messagingSenderId: '710588332600',
  appId: '1:710588332600:web:7dd5213abfd35de759c4cd',
  measurementId: 'G-LF65YY1P5P',
};

const emulators = import.meta.env.VITE_USE_EMULATORS === 'true';
const app = initializeApp(emulators ? { ...firebaseConfig, projectId: 'demo-eventpulse' } : firebaseConfig);

// Customers get an anonymous account. The admin uses a second app instance so
// signing in as admin does not replace the customer session and its tickets.
const adminApp = initializeApp(app.options, 'admin');

export const auth = getAuth(app);
export const db = getFirestore(app);
export const adminAuth = getAuth(adminApp);
export const adminDb = getFirestore(adminApp);

if (emulators) {
  for (const a of [auth, adminAuth]) connectAuthEmulator(a, 'http://127.0.0.1:9099', { disableWarnings: true });
  for (const d of [db, adminDb]) connectFirestoreEmulator(d, '127.0.0.1', 8080);
}
