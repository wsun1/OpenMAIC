import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { execute, queryOne, sqlValue } from '@/lib/saas/sqlite';

function parseJsonArray(value: unknown): unknown[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function mapStudent(row: Record<string, unknown>) {
  return {
    id: row.id,
    tenantId: row.tenantId,
    ownerUserId: row.ownerUserId,
    nickname: row.nickname,
    age: row.age,
    grade: row.grade,
    avatarUrl: row.avatarUrl,
    learningGoals: parseJsonArray(row.learningGoalsJson),
    subjects: parseJsonArray(row.subjectsJson),
    currentLevel: row.currentLevel,
    interests: parseJsonArray(row.interestsJson),
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function findStudent(id: string, tenantId: string) {
  return queryOne<Record<string, unknown>>(`
    SELECT
      id, tenant_id AS tenantId, owner_user_id AS ownerUserId, nickname, age, grade,
      avatar_url AS avatarUrl, learning_goals_json AS learningGoalsJson,
      subjects_json AS subjectsJson, current_level AS currentLevel,
      interests_json AS interestsJson, notes, created_at AS createdAt, updated_at AS updatedAt
    FROM student_profiles
    WHERE id = ${sqlValue(id)} AND tenant_id = ${sqlValue(tenantId)}
  `);
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const { id } = await ctx.params;
  const row = findStudent(id, auth.tenantId);
  if (!row) return apiError(API_ERROR_CODES.INVALID_REQUEST, 404, 'Student not found');
  return apiSuccess({ student: mapStudent(row) });
}

export async function PATCH(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const { id } = await ctx.params;
  const existing = findStudent(id, auth.tenantId);
  if (!existing) return apiError(API_ERROR_CODES.INVALID_REQUEST, 404, 'Student not found');
  const body = await request.json();
  execute(`
    UPDATE student_profiles SET
      nickname = COALESCE(${sqlValue(body.nickname)}, nickname),
      age = ${body.age === undefined ? 'age' : sqlValue(body.age)},
      grade = ${body.grade === undefined ? 'grade' : sqlValue(body.grade)},
      current_level = ${body.currentLevel === undefined ? 'current_level' : sqlValue(body.currentLevel)},
      interests_json = ${body.interests === undefined ? 'interests_json' : sqlValue(body.interests)},
      notes = ${body.notes === undefined ? 'notes' : sqlValue(body.notes)},
      updated_at = CURRENT_TIMESTAMP
    WHERE id = ${sqlValue(id)} AND tenant_id = ${sqlValue(auth.tenantId)}
  `);
  return apiSuccess({ student: mapStudent(findStudent(id, auth.tenantId)!) });
}
