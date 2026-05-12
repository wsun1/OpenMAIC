export type TenantType = 'family' | 'tutor' | 'institution';
export type UserRole = 'parent' | 'tutor' | 'student' | 'admin';
export type Subject = 'ket' | 'math' | 'custom';
export type GoalType = 'diagnose' | 'remediate' | 'preview' | 'review' | 'exam' | 'homework' | 'custom';
export type PracticeIntensity = 'light' | 'balanced' | 'intensive';
export type RoleInteractionMode = 'standard' | 'high' | 'exam' | 'peer';

export interface StudentProfileInput {
  nickname: string;
  age?: number;
  grade?: string;
  avatarUrl?: string;
  learningGoals?: string[];
  subjects?: Subject[];
  currentLevel?: string;
  interests?: string[];
  notes?: string;
}

export interface GuidedLessonInput {
  studentId: string;
  subject: Subject;
  goalType: GoalType;
  focusAreas: string[];
  durationMinutes: number;
  practiceIntensity: PracticeIntensity;
  roleInteractionMode: RoleInteractionMode;
  needHomework: boolean;
  uploadedMaterialSummary?: string;
  rawUserInput?: string;
}

export interface StudentContext {
  nickname: string;
  age?: number;
  grade?: string;
  currentLevel?: string;
  interests?: string[];
  notes?: string;
}

export interface NormalizedLessonRequest {
  title: string;
  normalizedPrompt: string;
  tags: string[];
  subject: Subject;
  focusAreas: string[];
}

export interface AuthContext {
  sessionId: string;
  userId: string;
  tenantId: string;
  role: UserRole;
  name: string;
}
