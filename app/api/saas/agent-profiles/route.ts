import { randomUUID } from 'crypto';
import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { execute, query, sqlValue } from '@/lib/saas/sqlite';

export async function GET(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const rows = query<Record<string, unknown>>(`
    SELECT
      id, tenant_id AS tenantId, owner_user_id AS ownerUserId, name, role_type AS roleType,
      relation, persona, avatar_url AS avatarUrl, voice_id AS voiceId, enabled,
      created_at AS createdAt, updated_at AS updatedAt
    FROM agent_profiles
    WHERE tenant_id = ${sqlValue(auth.tenantId)}
    ORDER BY created_at DESC
  `);
  return apiSuccess({ agentProfiles: rows });
}

export async function POST(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  try {
    const body = await request.json();
    if (!body.name || !body.roleType || !body.persona || !body.avatarUrl) {
      return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing agent profile fields');
    }
    const id = randomUUID();
    execute(`
      INSERT INTO agent_profiles (
        id, tenant_id, owner_user_id, name, role_type, relation, persona, avatar_url, voice_id, enabled
      ) VALUES (
        ${sqlValue(id)}, ${sqlValue(auth.tenantId)}, ${sqlValue(auth.userId)}, ${sqlValue(body.name)},
        ${sqlValue(body.roleType)}, ${sqlValue(body.relation)}, ${sqlValue(body.persona)},
        ${sqlValue(body.avatarUrl)}, ${sqlValue(body.voiceId)}, ${sqlValue(body.enabled !== false)}
      )
    `);
    return apiSuccess({ agentProfile: { id } }, 201);
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Failed to create agent profile', String(error));
  }
}
