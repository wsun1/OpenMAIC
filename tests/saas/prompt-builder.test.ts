import { describe, expect, it } from 'vitest';
import { normalizeGuidedLessonInput } from '@/lib/saas/prompt-builder';
import type { GuidedLessonInput, StudentContext } from '@/lib/saas/types';

const student: StudentContext = {
  nickname: '小雨',
  age: 10,
  grade: '五年级',
  currentLevel: '基础一般',
  interests: ['动画', '宠物'],
  notes: '容易紧张，需要鼓励式反馈',
};

const input: GuidedLessonInput = {
  studentId: 'student-1',
  subject: 'ket',
  goalType: 'remediate',
  focusAreas: ['Writing email'],
  durationMinutes: 20,
  practiceIntensity: 'balanced',
  roleInteractionMode: 'high',
  needHomework: true,
  rawUserInput: '重点学习作文，别太难',
};

describe('SaaS guided lesson prompt builder', () => {
  it('normalizes KET guided input into a concrete classroom request', () => {
    const result = normalizeGuidedLessonInput(input, student);

    expect(result.title).toBe('小雨的KET / Cambridge A2 Key 英语备考：Writing email');
    expect(result.normalizedPrompt).toContain('20 分钟');
    expect(result.normalizedPrompt).toContain('KET / Cambridge A2 Key');
    expect(result.normalizedPrompt).toContain('25 词以上');
    expect(result.normalizedPrompt).toContain('同桌小伙伴');
    expect(result.normalizedPrompt).toContain('避免声称使用官方真题');
  });

  it('normalizes math input with step and misconception constraints', () => {
    const result = normalizeGuidedLessonInput(
      {
        ...input,
        subject: 'math',
        focusAreas: ['分数应用题'],
        roleInteractionMode: 'peer',
      },
      student,
    );

    expect(result.normalizedPrompt).toContain('K12 数学');
    expect(result.normalizedPrompt).toContain('分步骤');
    expect(result.normalizedPrompt).toContain('错因反馈');
    expect(result.normalizedPrompt).toContain('同桌式共同思考');
  });
});
