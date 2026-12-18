import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { provisionAccount } from './auth.js';

const [role, email] = process.argv.slice(2);
if (!email || !['buyer', 'seller', 'admin'].includes(role)) {
  console.error('Usage: npm run account:create -- <buyer|seller|admin> <email>');
  process.exitCode = 1;
} else {
  let password = process.env.TRUSTCHECK_ACCOUNT_PASSWORD;
  if (!password && process.stdin.isTTY) {
    const output = new Writable({ write(_chunk, _encoding, done) { done(); } });
    process.stdout.write('Password (12–128 characters, input hidden): ');
    const prompt = createInterface({ input: process.stdin, output, terminal: true });
    try {
      password = await prompt.question('');
    } finally {
      prompt.close();
      process.stdout.write('\n');
    }
  }
  try {
    const account = provisionAccount(email, password, role);
    console.log('Created ' + account.role + ' account for ' + account.email);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
