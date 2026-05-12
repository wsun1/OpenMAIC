import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'crypto';
import type { NextRequest } from 'next/server';
import { execute, queryOne, sqlValue } from './sqlite';
import type { AuthContext, UserRole } from './types';

const SESSION_TTL_DAYS = 30;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const key = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${key}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  if (!stored) return false;
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const candidate = Buffer.from(scryptSync(password, salt, 64).toString('hex'));
  const expected = Buffer.from(key);
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function createSession(userId: string): string {
  const token = randomBytes(32).toString('base64url');
  const sessionId = randomUUID();
  const expires = new Date(Date.now() + SESSION_TTL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  execute(`
    INSERT INTO sessions (id, user_id, token_hash, expires_at)
    VALUES (${sqlValue(sessionId)}, ${sqlValue(userId)}, ${sqlValue(hashToken(token))}, ${sqlValue(expires)})
  `);
  return token;
}

export function getBearerToken(request: NextRequest): string | null {
  const auth = request.headers.get('authorization');
  if (!auth?.toLowerCase().startsWith('bearer ')) return null;
  return auth.slice(7).trim() || null;
}

export function getAuthContext(request: NextRequest): AuthContext | null {
  const token = getBearerToken(request);
  if (!token) return null;
  return queryOne<AuthContext>(`
    SELECT
      sessions.id AS sessionId,
      users.id AS userId,
      users.tenant_id AS tenantId,
      users.role AS role,
      users.name AS name
    FROM sessions
    JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ${sqlValue(hashToken(token))}
      AND sessions.expires_at > datetime('now')
  `);
}

export function requireAuth(request: NextRequest): AuthContext {
  const auth = getAuthContext(request);
  if (!auth) throw new Error('UNAUTHORIZED');
  return auth;
}

export function normalizeRole(role: unknown): UserRole {
  return role === 'tutor' || role === 'student' || role === 'admin' ? role : 'parent';
}
