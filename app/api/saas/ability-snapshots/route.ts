import { type NextRequest } from 'next/server';
import { apiError, apiSuccess, API_ERROR_CODES } from '@/lib/server/api-response';
import { getAuthContext } from '@/lib/saas/auth';
import { query, sqlValue } from '@/lib/saas/sqlite';

export async function GET(request: NextRequest) {
  const auth = getAuthContext(request);
  if (!auth) return apiError(API_ERROR_CODES.INVALID_REQUEST, 401, 'Unauthorized');
  const studentId = request.nextUrl.searchParams.get('studentId');
  if (!studentId) {
    return apiError(API_ERROR_CODES.MISSING_REQUIRED_FIELD, 400, 'Missing studentId');
  }
  const rows = query<Record<string, unknown>>(`
    SELECT snapshots.*
    FROM ability_snapshots snapshots
    JOIN student_profiles students ON students.id = snapshots.student_profile_id
    WHERE snapshots.student_profile_id = ${sqlValue(studentId)}
      AND students.tenant_id = ${sqlValue(auth.tenantId)}
    ORDER BY snapshots.calculated_at DESC
  `);
  return apiSuccess({ snapshots: rows });
}
