import { randomUUID } from 'crypto';
import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { execute, query, queryOne, sqlValue } from '@/lib/saas/sqlite';

function updateAbilitySnapshots(body: Record<string, unknown>) {
  const skillTags = Array.isArray(body.skillTags) ? body.skillTags.map(String) : [];
  const score = typeof body.score === 'number' ? body.score : undefined;
  const maxScore = typeof body.maxScore === 'number' && body.maxScore > 0 ? body.maxScore : undefined;
  if (!body.studentProfileId || skillTags.length === 0 || score === undefined || !maxScore) return;

  for (const skill of skillTags) {
    const pct = Math.max(0, Math.min(100, (score / maxScore) * 100));
    const previous = queryOne<{ score: number }>(`
      SELECT score FROM ability_snapshots
      WHERE student_profile_id = ${sqlValue(body.studentProfileId)} AND skill_id = ${sqlValue(skill)}
      ORDER BY calculated_at DESC
    `);
    const trend = previous ? (pct > previous.score + 2 ? 'up' : pct < previous.score - 2 ? 'down' : 'flat') : 'flat';
    const evidence = queryOne<{ count: number }>(`
      SELECT COUNT(*) AS count FROM learning_events
      WHERE student_profile_id = ${sqlValue(body.studentProfileId)}
        AND skill_tags_json LIKE ${sqlValue(`%${skill}%`)}
    `);
    execute(`
      INSERT INTO ability_snapshots (
        id, student_profile_id, subject, skill_id, score, confidence, evidence_count, trend
      ) VALUES (
        ${sqlValue(randomUUID())}, ${sqlValue(body.studentProfileId)}, ${sqlValue(body.subject || 'custom')},
        ${sqlValue(skill)}, ${sqlValue(pct)}, ${sqlValue(Math.min(1, (evidence?.count || 1) / 10))},
        ${sqlValue(evidence?.count || 1)}, ${sqlValue(trend)}
      )
    `);
  }
}

export async function GET(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const studentId = request.nextUrl.searchParams.get('studentId');
  if (!studentId) {
    return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing studentId');
  }
  const rows = query<Record<string, unknown>>(`
    SELECT events.*
    FROM learning_events events
    WHERE events.tenant_id = ${sqlValue(auth.tenantId)} AND events.student_profile_id = ${sqlValue(studentId)}
    ORDER BY events.created_at DESC
  `);
  return apiSuccess({ events: rows });
}

export async function POST(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  try {
    const body = await request.json();
    if (!body.studentProfileId || !body.lessonId || !body.eventType) {
      return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing event fields');
    }
    const lesson = queryOne<{ id: string }>(`
      SELECT id FROM lessons
      WHERE id = ${sqlValue(body.lessonId)} AND tenant_id = ${sqlValue(auth.tenantId)}
        AND student_profile_id = ${sqlValue(body.studentProfileId)}
    `);
    if (!lesson) return apiError(API_ERROR_CODES.INVALID_REQUEST, 404, 'Lesson not found');
    const id = randomUUID();
    execute(`
      INSERT INTO learning_events (
        id, tenant_id, student_profile_id, lesson_id, event_type, skill_tags_json,
        knowledge_point_ids_json, score, max_score, correctness, payload_json
      ) VALUES (
        ${sqlValue(id)}, ${sqlValue(auth.tenantId)}, ${sqlValue(body.studentProfileId)}, ${sqlValue(body.lessonId)},
        ${sqlValue(body.eventType)}, ${sqlValue(body.skillTags || [])}, ${sqlValue(body.knowledgePointIds || [])},
        ${sqlValue(body.score)}, ${sqlValue(body.maxScore)}, ${sqlValue(body.correctness)},
        ${sqlValue(body.payload || {})}
      )
    `);
    updateAbilitySnapshots(body);
    return apiSuccess({ event: { id } }, 201);
  } catch (error) {
    return apiError(API_ERROR_CODES.INTERNAL_ERROR, 500, 'Failed to record event', String(error));
  }
}
