import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { db, generateId } from './db.ts';

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: string;
  phone: string;
  preferred_language: string;
  dietary_preference: string;
  health_goal: string;
  family_size: number;
  daily_calorie_target: number;
  budget_tier: string;
  cooking_experience: string;
  allergies: string;
  kitchen_equipment: string;
  onboarding_completed: boolean;
  created_at: string;
}

export interface AuthRequest extends Request {
  user?: SafeUser;
  authToken?: string;
}

const SESSION_COOKIE = 'smartchef_session';
const SESSION_DAYS = 14;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function toSafeUser(row: Record<string, unknown>): SafeUser {
  return {
    id: String(row.id),
    email: String(row.email),
    name: String(row.name),
    role: String(row.role || 'user'),
    phone: String(row.phone || ''),
    preferred_language: String(row.preferred_language || 'English'),
    dietary_preference: String(row.dietary_preference || 'Vegetarian'),
    health_goal: String(row.health_goal || 'Balanced Eating'),
    family_size: Number(row.family_size || 2),
    daily_calorie_target: Number(row.daily_calorie_target || 2000),
    budget_tier: String(row.budget_tier || 'Moderate'),
    cooking_experience: String(row.cooking_experience || 'Complete Beginner'),
    allergies: String(row.allergies || ''),
    kitchen_equipment: String(row.kitchen_equipment || 'Gas stove, Pan, Pressure cooker, Knife, Chopping board'),
    onboarding_completed: Boolean(row.onboarding_completed),
    created_at: String(row.created_at),
  };
}

export function createSession(userId: string): string {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  db.prepare(
    'INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)'
  ).run(hashToken(rawToken), userId, expires.toISOString(), now.toISOString());
  return rawToken;
}

export function deleteSession(rawToken: string) {
  db.prepare('DELETE FROM sessions WHERE token = ?').run(hashToken(rawToken));
}

function parseCookies(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(value);
    } catch {
      out[key] = value;
    }
  }
  return out;
}

export function setSessionCookie(req: Request, res: Response, rawToken: string) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAge = SESSION_DAYS * 24 * 60 * 60;
  const attrs = [
    `${SESSION_COOKIE}=${encodeURIComponent(rawToken)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
    ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

export function clearSessionCookie(req: Request, res: Response) {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const attrs = [
    `${SESSION_COOKIE}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
    ...(isHttps ? ['Secure', 'SameSite=None', 'Partitioned'] : ['SameSite=Lax']),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function extractToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, viaCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) {
    return { token: cookies[SESSION_COOKIE], viaCookie: true };
  }
  return { token: null, viaCookie: false };
}

function verifyCsrfForCookie(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;
  if (req.headers['x-requested-with'] === 'SmartChef') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] || req.headers.host) as string | undefined;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export function getUserFromToken(rawToken: string): SafeUser | null {
  const row = db
    .prepare(
      `SELECT u.*, s.expires_at FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(hashToken(rawToken)) as Record<string, unknown> | undefined;

  if (!row) return null;
  if (new Date(String(row.expires_at)).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(hashToken(rawToken));
    return null;
  }
  return toSafeUser(row);
}

export function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  const { token } = extractToken(req);
  if (token) {
    const user = getUserFromToken(token);
    if (user) {
      req.user = user;
      req.authToken = token;
    }
  }
  next();
}

export function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  const { token, viaCookie } = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Please sign in to access this feature.' });
  }
  if (viaCookie && !verifyCsrfForCookie(req)) {
    return res.status(403).json({ error: 'Request verification failed. Please retry from the app.' });
  }
  const user = getUserFromToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  }
  req.user = user;
  req.authToken = token;
  next();
}

export function createPasswordResetRecord(userId: string): string {
  const raw = crypto.randomBytes(24).toString('hex');
  const now = new Date();
  const expires = new Date(now.getTime() + 30 * 60 * 1000);
  db.prepare(
    'INSERT INTO password_resets (id, user_id, token_hash, expires_at, used, created_at) VALUES (?, ?, ?, ?, 0, ?)'
  ).run(generateId('rst'), userId, hashToken(raw), expires.toISOString(), now.toISOString());
  return raw;
}

export function createPhoneOtpRecord(phone: string): string {
  const code = String(crypto.randomInt(100000, 999999));
  const now = new Date();
  const expires = new Date(now.getTime() + 5 * 60 * 1000);
  db.prepare(
    'INSERT INTO phone_otps (id, phone, code_hash, expires_at, verified, created_at) VALUES (?, ?, ?, ?, 0, ?)'
  ).run(generateId('otp'), phone, hashPassword(code), expires.toISOString(), now.toISOString());
  return code;
}
