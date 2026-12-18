import { randomBytes } from 'node:crypto';
import { seedAdminAccount } from './auth.js';

const email = 'admin@gmail.com';
const suppliedPassword = process.env.TRUSTCHECK_ACCOUNT_PASSWORD;
const password = suppliedPassword || randomBytes(18).toString('base64url');

try {
  if (seedAdminAccount(email, password)) {
    console.log('Created admin account: ' + email);
    if (!suppliedPassword) console.log('Generated password: ' + password);
  } else {
    console.log('Admin account already exists: ' + email);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
