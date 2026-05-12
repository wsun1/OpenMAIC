import { randomUUID } from 'crypto';
import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { createSession, hashPassword, normalizeRole } from '@/lib/saas/auth';
import { execute, queryOne, sqlValue } from '@/lib/saas/sqlite';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const name = String(body.name || '').trim();

    if (!email || !password || !name) {
      return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing email, password, or name');
    }
    if (password.length < 6) {
      return apiError(API_ERROR_CODES.INVALID_REQUEST, 400, 'Password must be at least 6 characters');
    }

    const existing = queryOne<{ id: string }>(`SELECT id FROM users WHERE email = ${sqlValue(email)}`);
    if (existing) {
      return apiError(API_ERROR_CODES.INVALID_REQUEST, 409, 'Email already registered');
    }

    const tenantId = randomUUID();
    const userId = randomUUID();
    const role = normalizeRole(body.role);
    execute(`
      INSERT INTO tenants (id, name, type)
      VALUES (${sqlValue(tenantId)}, ${sqlValue(`${name}的家庭学习空间`)}, ${sqlValue(role === 'tutor' ? 'tutor' : 'family')});
      INSERT INTO users (id, tenant_id, role, email, password_hash, name)
      VALUES (${sqlValue(userId)}, ${sqlValue(tenantId)}, ${sqlValue(role)}, ${sqlValue(email)}, ${sqlValue(hashPassword(password))}, ${sqlValue(name)});
    `);

    const token = createSession(userId);
    return apiSuccess({ token, user: { id: userId, tenantId, role, email, name } }, 201);
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Registration failed', String(error));
  }
}
