'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  Bot,
  CheckCircle2,
  History,
  Loader2,
  LogOut,
  Play,
  Plus,
  Sparkles,
  UserRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import type {
  GoalType,
  PracticeIntensity,
  RoleInteractionMode,
  Subject,
} from '@/lib/saas/types';

const TOKEN_KEY = 'homeclass_token';

type Student = {
  id: string;
  nickname: string;
  age?: number;
  grade?: string;
  subjects?: string[];
  currentLevel?: string;
  interests?: string[];
};

type Lesson = {
  id: string;
  studentProfileId: string;
  classroomId: string;
  title: string;
  subject: Subject;
  status: string;
  createdAt: string;
};

type AbilitySnapshot = {
  id: string;
  skill_id: string;
  subject: string;
  score: number;
  confidence: number;
  evidence_count: number;
  trend: 'up' | 'flat' | 'down';
  calculated_at: string;
};

type AgentProfile = {
  id: string;
  name: string;
  roleType: string;
  relation?: string;
  persona: string;
  avatarUrl: string;
};

type LessonForm = {
  subject: Subject;
  goalType: GoalType;
  focusText: string;
  durationMinutes: number;
  practiceIntensity: PracticeIntensity;
  roleInteractionMode: RoleInteractionMode;
  needHomework: boolean;
  rawUserInput: string;
};

const defaultLessonForm: LessonForm = {
  subject: 'ket',
  goalType: 'remediate',
  focusText: 'Writing email',
  durationMinutes: 25,
  practiceIntensity: 'balanced',
  roleInteractionMode: 'high',
  needHomework: true,
  rawUserInput: '作文薄弱，希望多互动、多纠错。',
};

const subjectOptions: Array<{ value: Subject; label: string }> = [
  { value: 'ket', label: 'KET 英语' },
  { value: 'math', label: '数学' },
  { value: 'custom', label: '自定义' },
];

const goalOptions: Array<{ value: GoalType; label: string }> = [
  { value: 'diagnose', label: '先诊断' },
  { value: 'remediate', label: '补弱提升' },
  { value: 'preview', label: '预习新课' },
  { value: 'review', label: '复习巩固' },
  { value: 'exam', label: '考试训练' },
  { value: 'homework', label: '作业讲解' },
  { value: 'custom', label: '自定义' },
];

const intensityOptions: Array<{ value: PracticeIntensity; label: string }> = [
  { value: 'light', label: '轻练习' },
  { value: 'balanced', label: '讲练平衡' },
  { value: 'intensive', label: '强化练习' },
];

const interactionOptions: Array<{ value: RoleInteractionMode; label: string }> = [
  { value: 'standard', label: '标准互动' },
  { value: 'high', label: '高互动' },
  { value: 'exam', label: '小考官模拟' },
  { value: 'peer', label: '同伴陪练' },
];

async function apiFetch<T>(path: string, token: string | null, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init.body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || '请求失败');
  }
  return json as T;
}

function splitList(value: string): string[] {
  return value
    .split(/[，,、\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function scoreColor(score: number) {
  if (score >= 85) return 'bg-emerald-500';
  if (score >= 70) return 'bg-sky-500';
  if (score >= 55) return 'bg-amber-500';
  return 'bg-rose-500';
}

export default function Page() {
  const [token, setToken] = useState<string | null>(null);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authForm, setAuthForm] = useState({
    email: 'parent@example.com',
    password: 'secret123',
    name: '家长A',
  });
  const [students, setStudents] = useState<Student[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [studentForm, setStudentForm] = useState({
    nickname: '小雨',
    age: 10,
    grade: '五年级',
    currentLevel: '基础一般，写作表达不稳定',
    interests: '动画, 侦探故事',
  });
  const [lessonForm, setLessonForm] = useState<LessonForm>(defaultLessonForm);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [snapshots, setSnapshots] = useState<AbilitySnapshot[]>([]);
  const [agentProfiles, setAgentProfiles] = useState<AgentProfile[]>([]);
  const [agentForm, setAgentForm] = useState({
    name: '错题侦探',
    persona: '负责发现错误原因，并用鼓励式语言引导学生修正。',
    avatarUrl: '/avatars/curious.png',
  });
  const [preview, setPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const selectedStudent = useMemo(
    () => students.find((student) => student.id === selectedStudentId),
    [selectedStudentId, students],
  );

  const selectedStudentLessons = useMemo(
    () => lessons.filter((lesson) => lesson.studentProfileId === selectedStudentId),
    [lessons, selectedStudentId],
  );

  const latestSnapshots = useMemo(() => {
    const seen = new Set<string>();
    return snapshots.filter((snapshot) => {
      if (seen.has(snapshot.skill_id)) return false;
      seen.add(snapshot.skill_id);
      return true;
    });
  }, [snapshots]);

  const lessonPayload = useMemo(
    () => ({
      studentId: selectedStudentId,
      subject: lessonForm.subject,
      goalType: lessonForm.goalType,
      focusAreas: splitList(lessonForm.focusText),
      durationMinutes: lessonForm.durationMinutes,
      practiceIntensity: lessonForm.practiceIntensity,
      roleInteractionMode: lessonForm.roleInteractionMode,
      needHomework: lessonForm.needHomework,
      rawUserInput: lessonForm.rawUserInput,
    }),
    [lessonForm, selectedStudentId],
  );

  const loadWorkspace = async (authToken: string, studentId = selectedStudentId) => {
    const [studentData, agentData] = await Promise.all([
      apiFetch<{ students: Student[] }>('/api/saas/students', authToken),
      apiFetch<{ agentProfiles: AgentProfile[] }>('/api/saas/agent-profiles', authToken),
    ]);
    setStudents(studentData.students);
    setAgentProfiles(agentData.agentProfiles);
    const activeStudentId = studentId || studentData.students[0]?.id || '';
    setSelectedStudentId(activeStudentId);
    const lessonsData = await apiFetch<{ lessons: Lesson[] }>('/api/saas/lessons', authToken);
    setLessons(lessonsData.lessons);
    if (activeStudentId) {
      const abilityData = await apiFetch<{ snapshots: AbilitySnapshot[] }>(
        `/api/saas/ability-snapshots?studentId=${encodeURIComponent(activeStudentId)}`,
        authToken,
      );
      setSnapshots(abilityData.snapshots);
    } else {
      setSnapshots([]);
    }
  };

  useEffect(() => {
    const saved = window.localStorage.getItem(TOKEN_KEY);
    if (!saved) return;
    setToken(saved);
    loadWorkspace(saved).catch(() => {
      window.localStorage.removeItem(TOKEN_KEY);
      setToken(null);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-time token hydration
  }, []);

  useEffect(() => {
    if (!token || !selectedStudentId) return;
    apiFetch<{ snapshots: AbilitySnapshot[] }>(
      `/api/saas/ability-snapshots?studentId=${encodeURIComponent(selectedStudentId)}`,
      token,
    )
      .then((data) => setSnapshots(data.snapshots))
      .catch(() => setSnapshots([]));
  }, [selectedStudentId, token]);

  const run = async (task: () => Promise<void>, success?: string) => {
    setLoading(true);
    setError('');
    setMessage('');
    try {
      await task();
      if (success) setMessage(success);
    } catch (err) {
      setError(err instanceof Error ? err.message : '操作失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAuth = () =>
    run(async () => {
      const path =
        authMode === 'register' ? '/api/saas/auth/register' : '/api/saas/auth/login';
      const payload =
        authMode === 'register'
          ? authForm
          : { email: authForm.email, password: authForm.password };
      const data = await apiFetch<{ token: string }>(path, null, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      window.localStorage.setItem(TOKEN_KEY, data.token);
      setToken(data.token);
      await loadWorkspace(data.token);
    }, authMode === 'register' ? '账号已创建' : '已登录');

  const handleLogout = () => {
    window.localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setStudents([]);
    setLessons([]);
    setSnapshots([]);
    setPreview('');
  };

  const createStudent = () =>
    token &&
    run(async () => {
      const data = await apiFetch<{ student: Student }>('/api/saas/students', token, {
        method: 'POST',
        body: JSON.stringify({
          nickname: studentForm.nickname,
          age: Number(studentForm.age) || undefined,
          grade: studentForm.grade,
          currentLevel: studentForm.currentLevel,
          subjects: [lessonForm.subject],
          interests: splitList(studentForm.interests),
        }),
      });
      await loadWorkspace(token, data.student.id);
    }, '学生档案已创建');

  const createPreview = () =>
    token &&
    run(async () => {
      if (!selectedStudentId) throw new Error('请先创建或选择学生');
      const data = await apiFetch<{ preview: { normalizedPrompt: string } }>(
        '/api/saas/lesson-requests/preview',
        token,
        { method: 'POST', body: JSON.stringify(lessonPayload) },
      );
      setPreview(data.preview.normalizedPrompt);
    }, '已生成课程需求预览');

  const createLesson = () =>
    token &&
    run(async () => {
      if (!selectedStudentId) throw new Error('请先创建或选择学生');
      const data = await apiFetch<{
        lesson: Lesson;
        lessonRequest: { normalizedPrompt: string };
        classroom: { id: string; url: string };
      }>('/api/saas/lessons', token, {
        method: 'POST',
        body: JSON.stringify(lessonPayload),
      });
      setPreview(data.lessonRequest.normalizedPrompt);
      await loadWorkspace(token, selectedStudentId);
    }, '课程已生成，可从历史记录进入课堂');

  const recordPractice = (lesson: Lesson) =>
    token &&
    run(async () => {
      const skill = `${lesson.subject}-${splitList(lessonForm.focusText)[0] || 'practice'}`;
      await apiFetch('/api/saas/learning-events', token, {
        method: 'POST',
        body: JSON.stringify({
          studentProfileId: lesson.studentProfileId,
          lessonId: lesson.id,
          eventType: 'practice_scored',
          skillTags: [skill],
          score: 8,
          maxScore: 10,
          correctness: true,
          subject: lesson.subject,
          payload: { source: 'home-dashboard' },
        }),
      });
      await loadWorkspace(token, selectedStudentId);
    }, '已记录一次练习表现');

  const createAgent = () =>
    token &&
    run(async () => {
      await apiFetch('/api/saas/agent-profiles', token, {
        method: 'POST',
        body: JSON.stringify({
          name: agentForm.name,
          roleType: 'coach',
          relation: 'custom',
          persona: agentForm.persona,
          avatarUrl: agentForm.avatarUrl,
        }),
      });
      await loadWorkspace(token, selectedStudentId);
    }, '自定义角色已保存');

  if (!token) {
    return (
      <main className="min-h-screen bg-[#f7f9fb] text-slate-950">
        <div className="mx-auto flex min-h-screen w-full max-w-6xl items-center px-5 py-10">
          <section className="grid w-full gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div className="space-y-7">
              <div className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600 shadow-sm">
                <Sparkles className="size-4 text-cyan-600" />
                小薇课堂
              </div>
              <div className="space-y-4">
                <h1 className="max-w-3xl text-4xl font-semibold leading-tight tracking-normal text-slate-950 md:text-5xl">
                  家庭教育场景里的 AI 互动课堂
                </h1>
                <p className="max-w-2xl text-base leading-7 text-slate-600">
                  为家长和家教老师提供低门槛的课程生成、互动课堂、学习历史和能力趋势追踪。
                </p>
              </div>
              <div className="grid max-w-3xl gap-3 sm:grid-cols-3">
                {['KET 写作补弱', '数学错因诊断', '多角色陪练'].map((item) => (
                  <div key={item} className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
                    <CheckCircle2 className="mb-3 size-5 text-emerald-600" />
                    <p className="text-sm font-medium text-slate-800">{item}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-5 flex rounded-md bg-slate-100 p-1">
                {(['register', 'login'] as const).map((mode) => (
                  <button
                    key={mode}
                    onClick={() => setAuthMode(mode)}
                    className={cn(
                      'h-9 flex-1 rounded-md text-sm font-medium transition',
                      authMode === mode
                        ? 'bg-white text-slate-950 shadow-sm'
                        : 'text-slate-500 hover:text-slate-800',
                    )}
                  >
                    {mode === 'register' ? '注册试用' : '登录'}
                  </button>
                ))}
              </div>
              <div className="space-y-3">
                {authMode === 'register' && (
                  <Field label="姓名">
                    <Input
                      value={authForm.name}
                      onChange={(event) =>
                        setAuthForm((prev) => ({ ...prev, name: event.target.value }))
                      }
                    />
                  </Field>
                )}
                <Field label="邮箱">
                  <Input
                    value={authForm.email}
                    onChange={(event) =>
                      setAuthForm((prev) => ({ ...prev, email: event.target.value }))
                    }
                  />
                </Field>
                <Field label="密码">
                  <Input
                    type="password"
                    value={authForm.password}
                    onChange={(event) =>
                      setAuthForm((prev) => ({ ...prev, password: event.target.value }))
                    }
                  />
                </Field>
                <Button
                  className="w-full bg-cyan-600 hover:bg-cyan-700"
                  onClick={handleAuth}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
                  {authMode === 'register' ? '进入试用' : '登录工作台'}
                </Button>
                {error && <p className="text-sm text-rose-600">{error}</p>}
              </div>
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f9fb] text-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-md bg-cyan-600 text-white">
              <BookOpenCheck className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold leading-4">小薇课堂</p>
              <p className="text-xs text-slate-500">家庭互动课堂 SaaS</p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={handleLogout}>
            <LogOut className="size-4" />
            退出
          </Button>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-5 lg:grid-cols-[280px_1fr_320px]">
        <aside className="space-y-4">
          <Panel title="学生档案" icon={<UserRound className="size-4" />}>
            <div className="space-y-3">
              <Input
                placeholder="学生昵称"
                value={studentForm.nickname}
                onChange={(event) =>
                  setStudentForm((prev) => ({ ...prev, nickname: event.target.value }))
                }
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  type="number"
                  value={studentForm.age}
                  onChange={(event) =>
                    setStudentForm((prev) => ({ ...prev, age: Number(event.target.value) }))
                  }
                />
                <Input
                  placeholder="年级"
                  value={studentForm.grade}
                  onChange={(event) =>
                    setStudentForm((prev) => ({ ...prev, grade: event.target.value }))
                  }
                />
              </div>
              <Textarea
                placeholder="当前水平"
                value={studentForm.currentLevel}
                onChange={(event) =>
                  setStudentForm((prev) => ({ ...prev, currentLevel: event.target.value }))
                }
              />
              <Input
                placeholder="兴趣，用逗号分隔"
                value={studentForm.interests}
                onChange={(event) =>
                  setStudentForm((prev) => ({ ...prev, interests: event.target.value }))
                }
              />
              <Button variant="outline" className="w-full" onClick={createStudent} disabled={loading}>
                <Plus className="size-4" />
                新建学生
              </Button>
            </div>
            {students.length > 0 && (
              <div className="mt-4 space-y-2">
                {students.map((student) => (
                  <button
                    key={student.id}
                    onClick={() => setSelectedStudentId(student.id)}
                    className={cn(
                      'w-full rounded-md border px-3 py-2 text-left text-sm transition',
                      selectedStudentId === student.id
                        ? 'border-cyan-300 bg-cyan-50 text-cyan-950'
                        : 'border-slate-200 bg-white hover:bg-slate-50',
                    )}
                  >
                    <span className="block font-medium">{student.nickname}</span>
                    <span className="block truncate text-xs text-slate-500">
                      {student.grade || '未填写年级'} · {student.currentLevel || '待诊断'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="自定义角色" icon={<Bot className="size-4" />}>
            <div className="space-y-3">
              <Input
                value={agentForm.name}
                onChange={(event) =>
                  setAgentForm((prev) => ({ ...prev, name: event.target.value }))
                }
              />
              <Textarea
                value={agentForm.persona}
                onChange={(event) =>
                  setAgentForm((prev) => ({ ...prev, persona: event.target.value }))
                }
              />
              <Button variant="outline" className="w-full" onClick={createAgent} disabled={loading}>
                保存角色
              </Button>
            </div>
            <div className="mt-4 space-y-2">
              {agentProfiles.map((agent) => (
                <div key={agent.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <p className="text-sm font-medium">{agent.name}</p>
                  <p className="line-clamp-2 text-xs text-slate-500">{agent.persona}</p>
                </div>
              ))}
            </div>
          </Panel>
        </aside>

        <section className="space-y-4">
          <Panel
            title={selectedStudent ? `${selectedStudent.nickname}的课程生成` : '课程生成'}
            icon={<Sparkles className="size-4" />}
          >
            <div className="grid gap-3 md:grid-cols-4">
              <SelectField
                label="学科"
                value={lessonForm.subject}
                options={subjectOptions}
                onChange={(value) =>
                  setLessonForm((prev) => ({ ...prev, subject: value as Subject }))
                }
              />
              <SelectField
                label="目标"
                value={lessonForm.goalType}
                options={goalOptions}
                onChange={(value) =>
                  setLessonForm((prev) => ({ ...prev, goalType: value as GoalType }))
                }
              />
              <SelectField
                label="强度"
                value={lessonForm.practiceIntensity}
                options={intensityOptions}
                onChange={(value) =>
                  setLessonForm((prev) => ({
                    ...prev,
                    practiceIntensity: value as PracticeIntensity,
                  }))
                }
              />
              <SelectField
                label="互动"
                value={lessonForm.roleInteractionMode}
                options={interactionOptions}
                onChange={(value) =>
                  setLessonForm((prev) => ({
                    ...prev,
                    roleInteractionMode: value as RoleInteractionMode,
                  }))
                }
              />
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-[1fr_160px]">
              <Field label="重点能力或知识点">
                <Input
                  value={lessonForm.focusText}
                  onChange={(event) =>
                    setLessonForm((prev) => ({ ...prev, focusText: event.target.value }))
                  }
                />
              </Field>
              <Field label="课程时长">
                <Input
                  type="number"
                  value={lessonForm.durationMinutes}
                  onChange={(event) =>
                    setLessonForm((prev) => ({
                      ...prev,
                      durationMinutes: Number(event.target.value) || 20,
                    }))
                  }
                />
              </Field>
            </div>
            <div className="mt-3">
              <Field label="补充需求">
                <Textarea
                  value={lessonForm.rawUserInput}
                  onChange={(event) =>
                    setLessonForm((prev) => ({ ...prev, rawUserInput: event.target.value }))
                  }
                />
              </Field>
            </div>
            <label className="mt-3 flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={lessonForm.needHomework}
                onChange={(event) =>
                  setLessonForm((prev) => ({ ...prev, needHomework: event.target.checked }))
                }
                className="size-4 rounded border-slate-300"
              />
              生成课后练习和给家长/老师看的下一步建议
            </label>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button variant="outline" onClick={createPreview} disabled={loading}>
                {loading ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                预览课程需求
              </Button>
              <Button
                className="bg-cyan-600 hover:bg-cyan-700"
                onClick={createLesson}
                disabled={loading || !selectedStudentId}
              >
                <Play className="size-4" />
                生成互动课堂
              </Button>
            </div>
            {preview && (
              <div className="mt-4 rounded-lg border border-cyan-200 bg-cyan-50 p-4 text-sm leading-6 text-slate-700">
                <p className="mb-2 font-medium text-cyan-950">结构化课程需求</p>
                <pre className="max-h-72 overflow-auto whitespace-pre-wrap font-sans">{preview}</pre>
              </div>
            )}
          </Panel>

          <Panel title="课程历史" icon={<History className="size-4" />}>
            {selectedStudentLessons.length === 0 ? (
              <Empty text="暂无课程，先生成一节互动课。" />
            ) : (
              <div className="space-y-3">
                {selectedStudentLessons.map((lesson) => (
                  <div
                    key={lesson.id}
                    className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 md:flex-row md:items-center md:justify-between"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{lesson.title}</p>
                      <p className="text-xs text-slate-500">
                        {lesson.subject.toUpperCase()} · {lesson.status} ·{' '}
                        {new Date(lesson.createdAt).toLocaleString('zh-CN')}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" size="sm" onClick={() => recordPractice(lesson)}>
                        记录练习
                      </Button>
                      <Button size="sm" className="bg-cyan-600 hover:bg-cyan-700" asChild>
                        <a href={`/classroom/${lesson.classroomId}`}>
                          进入课堂
                          <ArrowRight className="size-4" />
                        </a>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </section>

        <aside className="space-y-4">
          <Panel title="能力趋势" icon={<BarChart3 className="size-4" />}>
            {latestSnapshots.length === 0 ? (
              <Empty text="完成练习记录后，这里会显示能力变化。" />
            ) : (
              <div className="space-y-4">
                {latestSnapshots.map((snapshot) => (
                  <div key={snapshot.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <span className="truncate font-medium">{snapshot.skill_id}</span>
                      <span className="text-slate-500">
                        {Math.round(snapshot.score)} · {snapshot.trend}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100">
                      <div
                        className={cn('h-full rounded-full', scoreColor(snapshot.score))}
                        style={{ width: `${Math.round(snapshot.score)}%` }}
                      />
                    </div>
                    <p className="text-xs text-slate-500">
                      证据 {snapshot.evidence_count} 次 · 置信度{' '}
                      {Math.round(snapshot.confidence * 100)}%
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel title="一期闭环" icon={<CheckCircle2 className="size-4" />}>
            <div className="space-y-3 text-sm text-slate-600">
              {[
                '账号注册与登录',
                '家庭学生档案',
                '引导式课程需求',
                '互动课堂生成',
                '课程历史记录',
                '能力趋势分析',
                '自定义陪练角色',
              ].map((item) => (
                <div key={item} className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-emerald-600" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </Panel>

          {(message || error) && (
            <div
              className={cn(
                'rounded-lg border p-4 text-sm shadow-sm',
                error
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : 'border-emerald-200 bg-emerald-50 text-emerald-700',
              )}
            >
              {error || message}
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}

function Panel({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-4 flex items-center gap-2">
        <div className="flex size-7 items-center justify-center rounded-md bg-slate-100 text-slate-600">
          {icon}
        </div>
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-slate-500">{label}</span>
      {children}
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: Array<{ value: string; label: string }>;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 w-full rounded-md border border-input bg-transparent px-2.5 text-sm shadow-xs outline-none transition focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-5 text-center text-sm text-slate-500">
      {text}
    </div>
  );
}
