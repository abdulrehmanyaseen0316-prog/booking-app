# EventPulse

Ticket booking web app and admin panel. React + Vite + Tailwind (`client/`), Node + Express (`server/`), Firebase Auth + Firestore.

Requires Node.js 22 or newer.

## 1. Firebase console (project `ticket-booking-app-384d9`)

1. **Firestore Database** → Create database (production mode).
2. **Authentication** → Sign-in method → enable **Anonymous** and **Email/Password**.
3. **Project settings** → Service accounts → Generate new private key. Save it as `server/serviceAccountKey.json`.
   This key gives full access to your project: never commit or share it.

## 2. Install and configure

```bash
npm install
cp server/.env.example server/.env     # Windows: copy server\.env.example server\.env
```

## 3. Security rules, sample data, admin account

```bash
npx firebase login
npx firebase deploy --only firestore:rules   # replaces the project's current rules
npm run seed
npm run make-admin -- you@example.com "a-strong-password"
```

## 4. Run

```bash
npm run dev
```

Storefront: http://localhost:5173. Admin panel: http://localhost:5173/admin

## Production

```bash
npm run build
npm start
```

The Node server serves both the API and the built app on `PORT`. Host it anywhere that runs Node (Render, Railway, Cloud Run).
Set `FIREBASE_PROJECT_ID` and provide the service account credentials on the host. Serve over HTTPS and add your domain
under Authentication → Settings → Authorized domains.

## Deploy to Vercel

Import the repository in Vercel with the repository root as the project root. The included `vercel.json` builds
the React app and routes `/api` requests to the Express API.

In the Vercel project's environment variables, set `FIREBASE_PROJECT_ID` to `ticket-booking-app-384d9` and
`FIREBASE_SERVICE_ACCOUNT_JSON` to the complete service-account JSON from Firebase. Add these variables to
Production and Preview as needed, then redeploy. Keep the service-account JSON in Vercel's encrypted environment
variables only; never commit it or add it to a client-side `VITE_` variable. Also add the deployed Vercel domain
under Firebase Authentication → Settings → Authorized domains.

## Tests

```bash
npm test
```

Runs the API tests on the Firebase emulators (needs Java; 21 recommended).

To run the whole app on the emulators: start `npx firebase emulators:start --project demo-eventpulse`,
set `VITE_USE_EMULATORS=true` in `client/.env`, and in `server/.env` set `FIREBASE_PROJECT_ID=demo-eventpulse`,
uncomment both emulator lines and remove `GOOGLE_APPLICATION_CREDENTIALS`.

## Data model

- `events/{id}`: title, category, date, time, venue, basePrice, capacity, bookedSeats[], status, featured, description
- `bookings/{id}`: userId, eventId, seats[], customer details, subtotal, discount, fees, total, status, createdAt

Browsers can only read. All writes go through the API, which calculates prices and books seats in a transaction.

## Before real customers

- **Payments:** checkout is a demo and collects no card details. Add a payment provider (verify on the server, then confirm the booking).
- **Abuse protection:** add rate limiting and Firebase App Check. Anyone can currently book seats without paying.
- **Tickets:** the QR code holds only the booking ID. There is no gate scanner or email delivery yet.
- **Accounts:** "My Tickets" is tied to an anonymous sign-in, so clearing browser data loses access to it.
