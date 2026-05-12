import { randomUUID } from 'crypto';
import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { execute, query, sqlValue } from '@/lib/saas/sqlite';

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

export async function GET(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const rows = query<Record<string, unknown>>(`
    SELECT
      id, tenant_id AS tenantId, owner_user_id AS ownerUserId, nickname, age, grade,
      avatar_url AS avatarUrl, learning_goals_json AS learningGoalsJson,
      subjects_json AS subjectsJson, current_level AS currentLevel,
      interests_json AS interestsJson, notes, created_at AS createdAt, updated_at AS updatedAt
    FROM student_profiles
    WHERE tenant_id = ${sqlValue(auth.tenantId)}
    ORDER BY created_at DESC
  `);
  return apiSuccess({ students: rows.map(mapStudent) });
}

export async function POST(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  try {
    const body = await request.json();
    const nickname = String(body.nickname || '').trim();
    if (!nickname) {
      return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing nickname');
    }
    const id = randomUUID();
    execute(`
      INSERT INTO student_profiles (
        id, tenant_id, owner_user_id, nickname, age, grade, avatar_url,
        learning_goals_json, subjects_json, current_level, interests_json, notes
      ) VALUES (
        ${sqlValue(id)}, ${sqlValue(auth.tenantId)}, ${sqlValue(auth.userId)}, ${sqlValue(nickname)},
        ${sqlValue(body.age)}, ${sqlValue(body.grade)}, ${sqlValue(body.avatarUrl)},
        ${sqlValue(body.learningGoals || [])}, ${sqlValue(body.subjects || [])},
        ${sqlValue(body.currentLevel)}, ${sqlValue(body.interests || [])}, ${sqlValue(body.notes)}
      )
    `);
    const rows = query<Record<string, unknown>>(`
      SELECT
        id, tenant_id AS tenantId, owner_user_id AS ownerUserId, nickname, age, grade,
        avatar_url AS avatarUrl, learning_goals_json AS learningGoalsJson,
        subjects_json AS subjectsJson, current_level AS currentLevel,
        interests_json AS interestsJson, notes, created_at AS createdAt, updated_at AS updatedAt
      FROM student_profiles
      WHERE id = ${sqlValue(id)}
    `);
    return apiSuccess({ student: mapStudent(rows[0]) }, 201);
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Failed to create student', String(error));
  }
}
