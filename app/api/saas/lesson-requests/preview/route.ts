import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { normalizeGuidedLessonInput } from '@/lib/saas/prompt-builder';
import { queryOne, sqlValue } from '@/lib/saas/sqlite';
import type { GuidedLessonInput, StudentContext } from '@/lib/saas/types';

function parseJsonArray(value: unknown): string[] {
  if (typeof value !== 'string') return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function getStudent(studentId: string, tenantId: string): StudentContext | null {
  const row = queryOne<Record<string, unknown>>(`
    SELECT nickname, age, grade, current_level AS currentLevel, interests_json AS interestsJson, notes
    FROM student_profiles
    WHERE id = ${sqlValue(studentId)} AND tenant_id = ${sqlValue(tenantId)}
  `);
  if (!row) return null;
  return {
    nickname: String(row.nickname),
    age: typeof row.age === 'number' ? row.age : undefined,
    grade: row.grade ? String(row.grade) : undefined,
    currentLevel: row.currentLevel ? String(row.currentLevel) : undefined,
    interests: parseJsonArray(row.interestsJson),
    notes: row.notes ? String(row.notes) : undefined,
  };
}

export async function POST(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  try {
    const input = (await request.json()) as GuidedLessonInput;
    if (!input.studentId || !input.subject || !input.goalType) {
      return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing required lesson fields');
    }
    const student = getStudent(input.studentId, auth.tenantId);
    if (!student) return apiError(API_ERROR_CODES.INVALID_REQUEST, 404, 'Student not found');
    const preview = normalizeGuidedLessonInput(input, student);
    return apiSuccess({ preview });
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Failed to preview lesson request', String(error));
  }
}
