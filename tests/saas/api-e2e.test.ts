import { mkdtempSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import path from 'path';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetSaasDbForTests } from '@/lib/saas/sqlite';
import { POST as register } from '@/app/api/saas/auth/register/route';
import { POST as login } from '@/app/api/saas/auth/login/route';
import { GET as me } from '@/app/api/saas/auth/me/route';
import { POST as createStudent, GET as listStudents } from '@/app/api/saas/students/route';
import { POST as previewLesson } from '@/app/api/saas/lesson-requests/preview/route';
import { POST as createLesson, GET as listLessons } from '@/app/api/saas/lessons/route';
import { GET as readClassroom } from '@/app/api/classroom/route';
import {
  POST as createLearningEvent,
  GET as listLearningEvents,
} from '@/app/api/saas/learning-events/route';
import { GET as listAbilitySnapshots } from '@/app/api/saas/ability-snapshots/route';
import {
  POST as createAgentProfile,
  GET as listAgentProfiles,
} from '@/app/api/saas/agent-profiles/route';

let tempDir: string;

type NextRequestInit = ConstructorParameters<typeof NextRequest>[1];
type TokenJson = { token: string };
type MeJson = { user: { name: string } };
type StudentJson = { student: { id: string; nickname: string } };
type StudentsJson = { students: unknown[] };
type PreviewJson = { preview: { normalizedPrompt: string } };
type LessonJson = {
  lesson: { id: string; title: string };
  classroom: { id: string };
};
type LessonsJson = { lessons: unknown[] };
type ClassroomJson = {
  classroom: {
    scenes: unknown[];
    stage: { generatedAgentConfigs: Array<{ name: string; avatar: string }> };
  };
};
type EventsJson = { events: unknown[] };
type AbilityJson = { snapshots: Array<{ skill_id: string; score: number }> };
type AgentsJson = { agentProfiles: unknown[] };

function request(url: string, init?: NextRequestInit) {
  return new NextRequest(url, init);
}

async function json<T>(res: Response) {
  return res.json() as Promise<T>;
}

function authed(token: string, body?: unknown): NonNullable<NextRequestInit> {
  return {
    method: body ? 'POST' : 'GET',
    headers: {
      authorization: `Bearer ${token}`,
      ...(body ? { 'content-type': 'application/json' } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  };
}

beforeEach(() => {
  tempDir = mkdtempSync(path.join(tmpdir(), 'homeclass-saas-'));
  process.env.SAAS_SQLITE_PATH = path.join(tempDir, 'saas.sqlite');
  resetSaasDbForTests();
});

afterEach(() => {
  delete process.env.SAAS_SQLITE_PATH;
  resetSaasDbForTests();
  rmSync(tempDir, { recursive: true, force: true });
});

describe('SaaS API E2E', () => {
  it('covers register, student, guided lesson, classroom, events, ability and roles', async () => {
    const registerRes = await register(
      request('http://localhost/api/saas/auth/register', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          email: 'parent@example.com',
          password: 'secret123',
          name: '家长A',
        }),
      }),
    );
    expect(registerRes.status).toBe(201);
    const registered = await json<TokenJson>(registerRes);
    const token = registered.token;
    expect(token).toBeTruthy();

    const loginRes = await login(
      request('http://localhost/api/saas/auth/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: 'parent@example.com', password: 'secret123' }),
      }),
    );
    expect(loginRes.status).toBe(200);
    expect((await json<TokenJson>(loginRes)).token).toBeTruthy();

    const meRes = await me(request('http://localhost/api/saas/auth/me', authed(token)));
    expect(meRes.status).toBe(200);
    expect((await json<MeJson>(meRes)).user.name).toBe('家长A');

    const studentRes = await createStudent(
      request(
        'http://localhost/api/saas/students',
        authed(token, {
          nickname: '小雨',
          age: 10,
          grade: '五年级',
          subjects: ['ket'],
          currentLevel: '基础一般',
          interests: ['动画'],
        }),
      ),
    );
    expect(studentRes.status).toBe(201);
    const student = (await json<StudentJson>(studentRes)).student;
    expect(student.nickname).toBe('小雨');

    const studentsRes = await listStudents(request('http://localhost/api/saas/students', authed(token)));
    expect((await json<StudentsJson>(studentsRes)).students).toHaveLength(1);

    const agentRes = await createAgentProfile(
      request(
        'http://localhost/api/saas/agent-profiles',
        authed(token, {
          name: '错题侦探',
          roleType: 'coach',
          relation: 'custom',
          persona: '负责发现错误原因，并用鼓励式语言引导学生修正。',
          avatarUrl: '/avatars/curious.png',
        }),
      ),
    );
    expect(agentRes.status).toBe(201);

    const guidedInput = {
      studentId: student.id,
      subject: 'ket',
      goalType: 'remediate',
      focusAreas: ['Writing email'],
      durationMinutes: 20,
      practiceIntensity: 'balanced',
      roleInteractionMode: 'high',
      needHomework: true,
      rawUserInput: '作文薄弱',
    };

    const previewRes = await previewLesson(
      request('http://localhost/api/saas/lesson-requests/preview', authed(token, guidedInput)),
    );
    expect(previewRes.status).toBe(200);
    const preview = (await json<PreviewJson>(previewRes)).preview;
    expect(preview.normalizedPrompt).toContain('25 词以上');

    const lessonRes = await createLesson(
      request('http://localhost/api/saas/lessons', authed(token, guidedInput)),
    );
    expect(lessonRes.status).toBe(201);
    const createdLesson = await json<LessonJson>(lessonRes);
    expect(createdLesson.lesson.title).toContain('Writing email');
    expect(createdLesson.classroom.id).toBeTruthy();

    const lessonsRes = await listLessons(request('http://localhost/api/saas/lessons', authed(token)));
    expect((await json<LessonsJson>(lessonsRes)).lessons).toHaveLength(1);

    const classroomRes = await readClassroom(
      request(`http://localhost/api/classroom?id=${createdLesson.classroom.id}`),
    );
    expect(classroomRes.status).toBe(200);
    const classroom = (await json<ClassroomJson>(classroomRes)).classroom;
    expect(classroom.scenes.length).toBeGreaterThanOrEqual(6);
    expect(classroom.stage.generatedAgentConfigs.map((agent) => agent.name)).toContain('错题侦探');
    expect(classroom.stage.generatedAgentConfigs.every((agent) => agent.avatar.startsWith('/avatars/'))).toBe(true);

    const eventRes = await createLearningEvent(
      request(
        'http://localhost/api/saas/learning-events',
        authed(token, {
          studentProfileId: student.id,
          lessonId: createdLesson.lesson.id,
          eventType: 'quiz_submitted',
          skillTags: ['ket-writing'],
          score: 8,
          maxScore: 10,
          correctness: true,
          subject: 'ket',
          payload: { source: 'api-e2e' },
        }),
      ),
    );
    expect(eventRes.status).toBe(201);

    const eventsRes = await listLearningEvents(
      request(`http://localhost/api/saas/learning-events?studentId=${student.id}`, authed(token)),
    );
    expect((await json<EventsJson>(eventsRes)).events).toHaveLength(1);

    const abilityRes = await listAbilitySnapshots(
      request(`http://localhost/api/saas/ability-snapshots?studentId=${student.id}`, authed(token)),
    );
    const snapshots = (await json<AbilityJson>(abilityRes)).snapshots;
    expect(snapshots).toHaveLength(1);
    expect(snapshots[0].skill_id).toBe('ket-writing');
    expect(snapshots[0].score).toBe(80);

    const agentsRes = await listAgentProfiles(
      request('http://localhost/api/saas/agent-profiles', authed(token)),
    );
    expect((await json<AgentsJson>(agentsRes)).agentProfiles).toHaveLength(1);
  });
});
