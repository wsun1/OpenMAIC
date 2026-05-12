import { execFileSync } from 'child_process';
import { mkdirSync } from 'fs';
import path from 'path';

let initializedPath: string | null = null;

const schema = `
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('family', 'tutor', 'institution')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('parent', 'tutor', 'student', 'admin')),
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  password_hash TEXT,
  name TEXT NOT NULL,
  avatar_url TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS student_profiles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  nickname TEXT NOT NULL,
  age INTEGER,
  grade TEXT,
  avatar_url TEXT,
  learning_goals_json TEXT NOT NULL DEFAULT '[]',
  subjects_json TEXT NOT NULL DEFAULT '[]',
  current_level TEXT,
  interests_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lesson_requests (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  created_by_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL CHECK (subject IN ('ket', 'math', 'custom')),
  goal_type TEXT NOT NULL,
  focus_areas_json TEXT NOT NULL DEFAULT '[]',
  duration_minutes INTEGER NOT NULL,
  practice_intensity TEXT NOT NULL CHECK (practice_intensity IN ('light', 'balanced', 'intensive')),
  role_interaction_mode TEXT NOT NULL CHECK (role_interaction_mode IN ('standard', 'high', 'exam', 'peer')),
  need_homework INTEGER NOT NULL DEFAULT 0,
  raw_user_input TEXT,
  normalized_prompt TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'submitted', 'generating', 'ready', 'failed')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  lesson_request_id TEXT NOT NULL REFERENCES lesson_requests(id) ON DELETE CASCADE,
  openmaic_classroom_id TEXT NOT NULL,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('ready', 'in_progress', 'completed', 'archived')),
  started_at TEXT,
  completed_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS learning_events (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  student_profile_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  skill_tags_json TEXT NOT NULL DEFAULT '[]',
  knowledge_point_ids_json TEXT NOT NULL DEFAULT '[]',
  score REAL,
  max_score REAL,
  correctness INTEGER,
  payload_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS ability_snapshots (
  id TEXT PRIMARY KEY,
  student_profile_id TEXT NOT NULL REFERENCES student_profiles(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  skill_id TEXT NOT NULL,
  score REAL NOT NULL,
  confidence REAL NOT NULL,
  evidence_count INTEGER NOT NULL DEFAULT 0,
  trend TEXT NOT NULL CHECK (trend IN ('up', 'flat', 'down')),
  calculated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS agent_profiles (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  owner_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  role_type TEXT NOT NULL CHECK (role_type IN ('teacher', 'peer', 'examiner', 'coach', 'custom')),
  relation TEXT CHECK (relation IN ('classmate', 'teacher', 'tutor', 'sibling', 'friend', 'custom')),
  persona TEXT NOT NULL,
  avatar_url TEXT NOT NULL,
  voice_id TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_student_profiles_tenant ON student_profiles(tenant_id);
CREATE INDEX IF NOT EXISTS idx_lessons_student ON lessons(student_profile_id, created_at);
CREATE INDEX IF NOT EXISTS idx_learning_events_student ON learning_events(student_profile_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ability_snapshots_student ON ability_snapshots(student_profile_id, subject);
`;

export function getSaasDbPath(): string {
  return process.env.SAAS_SQLITE_PATH || path.join(process.cwd(), 'data', 'saas.sqlite');
}

function runSql(dbPath: string, sql: string, json = false): string {
  const args = json ? ['-json', dbPath, `PRAGMA foreign_keys=ON; ${sql}`] : [dbPath, sql];
  return execFileSync('sqlite3', args, { encoding: 'utf8' });
}

export function ensureSaasDb(): string {
  const dbPath = getSaasDbPath();
  if (initializedPath === dbPath) return dbPath;
  mkdirSync(path.dirname(dbPath), { recursive: true });
  runSql(dbPath, schema);
  initializedPath = dbPath;
  return dbPath;
}

export function resetSaasDbForTests(): void {
  initializedPath = null;
}

export function sqlValue(value: unknown): string {
  if (value === null || value === undefined) return 'NULL';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : 'NULL';
  if (typeof value === 'boolean') return value ? '1' : '0';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return `'${text.replaceAll("'", "''")}'`;
}

export function execute(sql: string): void {
  runSql(ensureSaasDb(), `PRAGMA foreign_keys=ON; ${sql}`);
}

export function query<T = Record<string, unknown>>(sql: string): T[] {
  const out = runSql(ensureSaasDb(), sql, true).trim();
  return out ? (JSON.parse(out) as T[]) : [];
}

export function queryOne<T = Record<string, unknown>>(sql: string): T | null {
  return query<T>(`${sql} LIMIT 1`)[0] ?? null;
}
