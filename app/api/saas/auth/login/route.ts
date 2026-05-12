import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { createSession, verifyPassword } from '@/lib/saas/auth';
import { queryOne, sqlValue } from '@/lib/saas/sqlite';

interface UserRow {
  id: string;
  tenantId: string;
  role: string;
  email: string;
  name: string;
  passwordHash: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!email || !password) {
      return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing email or password');
    }

    const user = queryOne<UserRow>(`
      SELECT id, tenant_id AS tenantId, role, email, name, password_hash AS passwordHash
      FROM users
      WHERE email = ${sqlValue(email)}
    `);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Invalid email or password');
    }

    const token = createSession(user.id);
    return apiSuccess({
      token,
      user: { id: user.id, tenantId: user.tenantId, role: user.role, email: user.email, name: user.name },
    });
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Login failed', String(error));
  }
}
