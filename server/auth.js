import { permissionLabels, rolePermissions as roles } from '../shared/permissions.js';
import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const storeName = process.env.TRUSTCHECK_AUTH_STORE || 'auth';
if (!/^[a-z0-9_-]+$/i.test(storeName)) throw new Error('Invalid TRUSTCHECK_AUTH_STORE name.');
const storePath = fileURLToPath(new URL('../.trustcheck/' + storeName + '.json', import.meta.url));
const cookieName = 'trustcheck_session';
const sessionSeconds = 60 * 60 * 24 * 7;
function readStore() {
  try {
    return JSON.parse(readFileSync(storePath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return { users: [], sessions: [] };
    throw error;
  }
}

function writeStore(store) {
  mkdirSync(dirname(storePath), { recursive: true, mode: 0o700 });
  const temp = storePath + '.tmp';
  writeFileSync(temp, JSON.stringify(store), { mode: 0o600 });
  renameSync(temp, storePath);
}

class AuthError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function emailAddress(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64);
}

function addAccount(store, email, password, role) {
  email = emailAddress(email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw new AuthError(400, 'Enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new AuthError(400, 'Choose a password between 12 and 128 characters.');
  }
  if (store.users.some(user => user.email === email)) {
    throw new AuthError(409, 'An account already exists for that email address.');
  }
  const salt = randomBytes(16).toString('hex');
  const user = {
    id: randomBytes(16).toString('hex'), email, role, salt,
    passwordHash: hashPassword(password, salt).toString('hex'),
  };
  store.users.push(user);
  return user;
}

export function provisionAccount(email, password, role) {
  if (!Object.hasOwn(roles, role)) throw new Error('Role must be buyer, seller, or admin.');
  const store = readStore();
  const user = addAccount(store, email, password, role);
  writeStore(store);
  return publicAccount(store, user);
}

export function seedAdminAccount(email, password) {
  const store = readStore();
  const existing = store.users.find(user => user.email === emailAddress(email));
  if (existing) {
    if (existing.role !== 'admin') {
      throw new Error('This email already belongs to a non-admin account. Change its role in Accounts & permissions.');
    }
    return false;
  }
  addAccount(store, email, password, 'admin');
  writeStore(store);
  return true;
}

const lockedPermission = 'accounts:manage';

function permissionCatalog(store) {
  const defaults = Object.entries(permissionLabels).map(([code, label]) => ({
    code, label, roles: Object.keys(roles).filter(role => roles[role].includes(code)),
    builtIn: true, locked: code === lockedPermission,
  }));
  const overrides = new Map((store.permissions || []).map(permission => [permission.code, permission]));
  return [
    ...defaults.map(permission => ({ ...permission, ...overrides.get(permission.code) })),
    ...Array.from(overrides.values()).filter(permission => !Object.hasOwn(permissionLabels, permission.code)),
  ];
}

function savePermission(store, body, code) {
  const catalog = permissionCatalog(store);
  const creating = code === undefined;
  const key = creating && typeof body.code === 'string' ? body.code.trim().toLowerCase() : code;
  if (!key || key.length > 64 || !/^[a-z][a-z0-9-]*(?::[a-z][a-z0-9-]*)?$/.test(key)) {
    throw new AuthError(400, 'Use a key such as orders:refund. Use letters, numbers, and hyphens.');
  }
  const existing = catalog.find(permission => permission.code === key);
  if (creating && existing) throw new AuthError(409, 'That permission key already exists.');
  if (!creating && !existing) throw new AuthError(404, 'Permission not found.');
  const label = typeof body.label === 'string' ? body.label.trim() : '';
  if (!label || label.length > 100) throw new AuthError(400, 'Enter a label of up to 100 characters.');
  if (!Array.isArray(body.roles) || body.roles.some(role => typeof role !== 'string' || !Object.hasOwn(roles, role))) {
    throw new AuthError(400, 'Choose valid roles for this permission.');
  }
  const grants = Object.keys(roles).filter(role => body.roles.includes(role));
  if (key === lockedPermission && (grants.length !== 1 || grants[0] !== 'admin')) {
    throw new AuthError(400, 'Account and permission management must remain admin-only.');
  }

  const permission = { code: key, label, roles: grants };
  store.permissions = (store.permissions || []).filter(entry => entry.code !== key);
  store.permissions.push(permission);
  writeStore(store);
  return permissionCatalog(store);
}

function effectivePermissions(store, role) {
  return permissionCatalog(store).filter(permission => permission.roles.includes(role)).map(permission => permission.code);
}

function publicAccount(store, { id, email, role }) {
  return { id, email, role, permissions: effectivePermissions(store, role) };
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function sessionCookie(request, token, seconds) {
  const secure = request.socket.encrypted || process.env.TRUSTCHECK_SECURE_COOKIE === '1';
  return cookieName + '=' + token + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=' + seconds + (secure ? '; Secure' : '');
}

function signIn(request, response, store, user) {
  const token = randomBytes(32).toString('hex');
  const now = Date.now();
  const previousToken = readToken(request);
  const previousHash = previousToken && tokenHash(previousToken);
  store.sessions = store.sessions.filter(session => session.expiresAt > now && session.tokenHash !== previousHash);
  store.sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt: now + sessionSeconds * 1000 });
  writeStore(store);
  response.setHeader('Set-Cookie', sessionCookie(request, token, sessionSeconds));
  return { user: publicAccount(store, user) };
}

function readToken(request) {
  const value = request.headers.cookie?.split(';').map(piece => piece.trim()).find(piece => piece.startsWith(cookieName + '='));
  const token = value?.slice(cookieName.length + 1);
  return /^[a-f0-9]{64}$/.test(token || '') ? token : '';
}

function signedInUser(request, store) {
  const token = readToken(request);
  if (!token) return null;
  const hash = tokenHash(token);
  const session = store.sessions.find(candidate => candidate.tokenHash === hash && candidate.expiresAt > Date.now());
  return store.users.find(user => user.id === session?.userId) || null;
}

function requirePermission(store, user, permission) {
  if (!user) throw new AuthError(401, 'Sign in to continue.');
  if (!effectivePermissions(store, user.role).includes(permission)) throw new AuthError(403, 'Your account does not have this permission.');
}

async function readBody(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new AuthError(415, 'Send a JSON request.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 8192) throw new AuthError(413, 'The request is too large.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks).toString());
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error();
    return value;
  } catch {
    throw new AuthError(400, 'Enter valid account information.');
  }
}

const loginAttempts = new Map();
function limitAttempts(request) {
  const now = Date.now();
  for (const [key, attempt] of loginAttempts) {
    if (attempt.expiresAt <= now) loginAttempts.delete(key);
  }
  const address = request.socket.remoteAddress || 'unknown';
  const attempt = loginAttempts.get(address) || { count: 0, expiresAt: now + 60_000 };
  if (attempt.count >= 20) throw new AuthError(429, 'Too many attempts. Try again in a minute.');
  attempt.count++;
  loginAttempts.set(address, attempt);
}

async function handle(request, response, path) {
  const method = request.method;
  if (method !== 'GET') {
    const origin = request.headers.origin;
    if (origin && new URL(origin).host !== request.headers.host) {
      throw new AuthError(403, 'Use the TrustCheck site to submit this request.');
    }
  }

  const body = method === 'POST' || method === 'PATCH' ? await readBody(request) : {};
  const store = readStore();
  const user = signedInUser(request, store);

  if (method === 'GET' && path === '/api/auth/session') {
    return { user: user ? publicAccount(store, user) : null };
  }
  if (method === 'POST' && path === '/api/auth/register') {
    limitAttempts(request);
    return signIn(request, response, store, addAccount(store, body.email, body.password, 'buyer'));
  }
  const adminLogin = path === '/api/admin/login';
  if (method === 'POST' && (path === '/api/auth/login' || adminLogin)) {
    limitAttempts(request);
    const account = store.users.find(value => value.email === emailAddress(body.email));
    const password = typeof body.password === 'string' && body.password.length <= 128 ? body.password : '';
    const candidate = hashPassword(password, account?.salt || 'invalid-account');
    const expected = account ? Buffer.from(account.passwordHash, 'hex') : Buffer.alloc(64);
    if (!timingSafeEqual(candidate, expected) || !account || adminLogin !== (account.role === 'admin')) {
      throw new AuthError(401, 'The email or password is incorrect.');
    }
    return signIn(request, response, store, account);
  }
  if (method === 'POST' && path === '/api/auth/logout') {
    const token = readToken(request);
    if (token) {
      const hash = tokenHash(token);
      store.sessions = store.sessions.filter(session => session.tokenHash !== hash);
      writeStore(store);
    }
    response.setHeader('Set-Cookie', sessionCookie(request, '', 0));
    return { user: null };
  }
  if (path === '/api/admin/permissions' && (method === 'GET' || method === 'POST')) {
    requirePermission(store, user, 'accounts:manage');
    if (method === 'POST') {
      const permissions = savePermission(store, body);
      response.statusCode = 201;
      return { permissions, user: publicAccount(store, user) };
    }
    return { permissions: permissionCatalog(store) };
  }
  const permissionPath = /^\/api\/admin\/permissions\/([^/]+)$/.exec(path);
  if (permissionPath && method === 'PATCH') {
    requirePermission(store, user, 'accounts:manage');
    let code;
    try {
      code = decodeURIComponent(permissionPath[1]);
    } catch {
      throw new AuthError(400, 'Invalid permission key.');
    }
    const permissions = savePermission(store, body, code);
    return { permissions, user: publicAccount(store, user) };
  }
  if (path === '/api/admin/accounts' && method === 'GET') {
    requirePermission(store, user, 'accounts:manage');
    return { users: store.users.map(account => publicAccount(store, account)) };
  }
  const accountId = /^\/api\/admin\/accounts\/([a-f0-9]{32})$/.exec(path)?.[1];
  if (accountId && method === 'PATCH') {
    requirePermission(store, user, 'accounts:manage');
    if (accountId === user.id) throw new AuthError(400, 'Ask another administrator to change your role.');
    if (!Object.hasOwn(roles, body.role)) throw new AuthError(400, 'Select a valid role.');
    const account = store.users.find(value => value.id === accountId);
    if (!account) throw new AuthError(404, 'Account not found.');
    if (account.role !== body.role) {
      account.role = body.role;
      store.sessions = store.sessions.filter(session => session.userId !== account.id);
      writeStore(store);
    }
    return { user: publicAccount(store, account) };
  }
  throw new AuthError(404, 'API endpoint not found.');
}

export function authMiddleware(request, response, next) {
  const path = new URL(request.url, 'http://localhost').pathname;
  if (!path.startsWith('/api/')) return next();
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  handle(request, response, path).then(data => response.end(JSON.stringify(data))).catch(error => {
    response.statusCode = error.status || 500;
    if (!error.status) console.error(error);
    response.end(JSON.stringify({ error: error.status ? error.message : 'Account service is temporarily unavailable.' }));
  });
}

