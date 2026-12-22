// Usage: npm run make-admin -- you@example.com [password-for-a-new-account]
import { auth } from '../src/firebase.js';

const [email, password] = process.argv.slice(2);
if (!email) {
  console.error('Usage: npm run make-admin -- <email> [password]');
  process.exit(1);
}

let user;
try {
  user = await auth.getUserByEmail(email);
} catch (err) {
  if (err.code !== 'auth/user-not-found') throw err;
  if (!password) {
    console.error('No such user. Add a password to create one.');
    process.exit(1);
  }
  user = await auth.createUser({ email, password });
}
await auth.setCustomUserClaims(user.uid, { ...user.customClaims, admin: true });
console.log(`${email} is now an admin. Sign out and in again if already signed in.`);
