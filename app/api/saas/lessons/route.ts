import { randomUUID } from 'crypto';
import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { normalizeGuidedLessonInput } from '@/lib/saas/prompt-builder';
import { createStarterClassroom, type StarterAgentProfile } from '@/lib/saas/starter-classroom';
import { execute, query, queryOne, sqlValue } from '@/lib/saas/sqlite';
import type { GuidedLessonInput, StudentContext } from '@/lib/saas/types';
import { buildRequestOrigin, persistClassroom } from '@/lib/server/classroom-storage';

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

function mapLesson(row: Record<string, unknown>) {
  return {
    id: row.id,
    tenantId: row.tenantId,
    studentProfileId: row.studentProfileId,
    lessonRequestId: row.lessonRequestId,
    classroomId: row.classroomId,
    title: row.title,
    subject: row.subject,
    status: row.status,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function GET(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const studentId = request.nextUrl.searchParams.get('studentId');
  const whereStudent = studentId ? `AND student_profile_id = ${sqlValue(studentId)}` : '';
  const rows = query<Record<string, unknown>>(`
    SELECT
      id, tenant_id AS tenantId, student_profile_id AS studentProfileId,
      lesson_request_id AS lessonRequestId, openmaic_classroom_id AS classroomId,
      title, subject, status, started_at AS startedAt, completed_at AS completedAt,
      created_at AS createdAt, updated_at AS updatedAt
    FROM lessons
    WHERE tenant_id = ${sqlValue(auth.tenantId)} ${whereStudent}
    ORDER BY created_at DESC
  `);
  return apiSuccess({ lessons: rows.map(mapLesson) });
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

    const normalized = normalizeGuidedLessonInput(input, student);
    const agentProfiles = query<StarterAgentProfile>(`
      SELECT
        id, name, role_type AS roleType, persona, avatar_url AS avatarUrl
      FROM agent_profiles
      WHERE tenant_id = ${sqlValue(auth.tenantId)} AND enabled = 1
      ORDER BY created_at DESC
      LIMIT 3
    `);
    const classroom = createStarterClassroom(normalized, agentProfiles);
    const persisted = await persistClassroom(classroom, buildRequestOrigin(request));
    const requestId = randomUUID();
    const lessonId = randomUUID();

    execute(`
      INSERT INTO lesson_requests (
        id, tenant_id, student_profile_id, created_by_user_id, subject, goal_type,
        focus_areas_json, duration_minutes, practice_intensity, role_interaction_mode,
        need_homework, raw_user_input, normalized_prompt, status
      ) VALUES (
        ${sqlValue(requestId)}, ${sqlValue(auth.tenantId)}, ${sqlValue(input.studentId)}, ${sqlValue(auth.userId)},
        ${sqlValue(input.subject)}, ${sqlValue(input.goalType)}, ${sqlValue(input.focusAreas || [])},
        ${sqlValue(input.durationMinutes)}, ${sqlValue(input.practiceIntensity)}, ${sqlValue(input.roleInteractionMode)},
        ${sqlValue(input.needHomework)}, ${sqlValue(input.rawUserInput)}, ${sqlValue(normalized.normalizedPrompt)}, 'ready'
      );
      INSERT INTO lessons (
        id, tenant_id, student_profile_id, lesson_request_id, openmaic_classroom_id, title, subject, status
      ) VALUES (
        ${sqlValue(lessonId)}, ${sqlValue(auth.tenantId)}, ${sqlValue(input.studentId)}, ${sqlValue(requestId)},
        ${sqlValue(persisted.id)}, ${sqlValue(normalized.title)}, ${sqlValue(input.subject)}, 'ready'
      );
    `);

    const lesson = queryOne<Record<string, unknown>>(`
      SELECT
        id, tenant_id AS tenantId, student_profile_id AS studentProfileId,
        lesson_request_id AS lessonRequestId, openmaic_classroom_id AS classroomId,
        title, subject, status, started_at AS startedAt, completed_at AS completedAt,
        created_at AS createdAt, updated_at AS updatedAt
      FROM lessons
      WHERE id = ${sqlValue(lessonId)}
    `);

    return apiSuccess(
      {
        lesson: mapLesson(lesson!),
        lessonRequest: { id: requestId, normalizedPrompt: normalized.normalizedPrompt },
        classroom: { id: persisted.id, url: persisted.url },
      },
      201,
    );
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Failed to create lesson', String(error));
  }
}
