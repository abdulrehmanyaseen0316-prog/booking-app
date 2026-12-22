import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';

const options = {
  projectId: process.env.FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || 'ticket-booking-app-384d9',
};

if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  options.credential = cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON));
}

initializeApp(options);

export const auth = getAuth();
export const db = getFirestore();
export { FieldValue };
