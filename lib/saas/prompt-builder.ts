import type {
  GoalType,
  GuidedLessonInput,
  NormalizedLessonRequest,
  PracticeIntensity,
  RoleInteractionMode,
  StudentContext,
  Subject,
} from './types';

const subjectLabels: Record<Subject, string> = {
  ket: 'KET / Cambridge A2 Key 英语备考',
  math: 'K12 数学',
  custom: '自定义主题',
};

const goalLabels: Record<GoalType, string> = {
  diagnose: '先诊断当前水平和薄弱点',
  remediate: '针对薄弱点补弱',
  preview: '预习新内容',
  review: '复习巩固',
  exam: '考试训练',
  homework: '作业或错题讲解',
  custom: '自定义学习目标',
};

const intensityLabels: Record<PracticeIntensity, string> = {
  light: '轻练习，以讲解和理解为主',
  balanced: '讲练平衡',
  intensive: '强化练习，更多即时反馈',
};

const interactionLabels: Record<RoleInteractionMode, string> = {
  standard: '标准互动，主讲老师为主，少量同伴提问',
  high: '高互动，多智能体频繁提问、示范和纠错',
  exam: '考试模拟，增加考官和陪练角色互动',
  peer: '同伴陪练，增加同桌式共同思考和判断',
};

function listOrFallback(values: readonly string[] | undefined, fallback: string): string {
  return values && values.length > 0 ? values.join('、') : fallback;
}

function studentLine(student: StudentContext): string {
  return [
    `学生昵称：${student.nickname}`,
    student.age ? `年龄：${student.age}` : undefined,
    student.grade ? `年级：${student.grade}` : undefined,
    student.currentLevel ? `当前水平：${student.currentLevel}` : '当前水平：不确定',
    student.interests?.length ? `兴趣：${student.interests.join('、')}` : undefined,
    student.notes ? `补充说明：${student.notes}` : undefined,
  ]
    .filter(Boolean)
    .join('；');
}

function subjectRequirements(input: GuidedLessonInput): string[] {
  if (input.subject === 'ket') {
    return [
      '课程必须围绕 KET / Cambridge A2 Key for Schools 的 A2 水平能力设计。',
      '如果重点包含 Reading，应设计短文本理解、关键词定位、干扰项辨析或匹配练习。',
      '如果重点包含 Writing，应包含 A2 写作结构、要点覆盖、基础语法纠错和改写示范；短邮件/便条练习需提醒 25 词以上。',
      '如果重点包含 Listening，应包含听前预测、关键词听辨和二次听力反馈。',
      '如果重点包含 Speaking，应包含考官问答、同伴互动和可操作的表达反馈。',
      `重点能力：${listOrFallback(input.focusAreas, '根据学生情况自动选择最需要补强的 KET 技能')}`,
    ];
  }

  if (input.subject === 'math') {
    return [
      '课程必须围绕校内数学理解、步骤推导、错因诊断和变式练习设计。',
      '讲解必须分步骤，不跳步；关键步骤需要让学生参与判断或填写。',
      '如果适合，应使用图形、数轴、函数图像、几何标注或白板推导增强理解。',
      '练习应包含例题、变式题和错因反馈。',
      `重点方向：${listOrFallback(input.focusAreas, '根据学生情况自动选择最需要补强的数学知识点')}`,
    ];
  }

  return [
    '课程必须适合家庭教育或家教老师带学场景。',
    '课程应包含讲解、互动提问、练习、反馈和课后建议。',
    `重点：${listOrFallback(input.focusAreas, '根据用户输入自动拆解重点')}`,
  ];
}

export function normalizeGuidedLessonInput(
  input: GuidedLessonInput,
  student: StudentContext,
): NormalizedLessonRequest {
  const focus = input.focusAreas[0] || goalLabels[input.goalType];
  const title = `${student.nickname}的${subjectLabels[input.subject]}：${focus}`;
  const lines = [
    `请生成一节 ${input.durationMinutes} 分钟的家庭教育 AI 互动课。`,
    `学科方向：${subjectLabels[input.subject]}。`,
    `学习目标：${goalLabels[input.goalType]}。`,
    `学生画像：${studentLine(student)}。`,
    `练习强度：${intensityLabels[input.practiceIntensity]}。`,
    `多智能体互动：${interactionLabels[input.roleInteractionMode]}。`,
    ...subjectRequirements(input),
    input.uploadedMaterialSummary
      ? `用户上传材料摘要：${input.uploadedMaterialSummary}`
      : '如无上传材料，请生成原创教学内容和原创练习，避免声称使用官方真题。',
    input.rawUserInput ? `用户原始补充需求：${input.rawUserInput}` : undefined,
    input.needHomework
      ? '课后需要生成 3-5 个巩固练习和给家长/老师看的下一步建议。'
      : '课后只需要生成简短复盘和下一步建议。',
    '课堂必须包含：导入、讲解、互动提问、学生练习、反馈、总结。',
    '角色应使用家庭教育语境：主讲老师、同桌小伙伴、错题侦探、鼓励官或小考官，不要使用任何底层技术或开源项目名称。',
  ].filter((line): line is string => Boolean(line));

  return {
    title,
    normalizedPrompt: lines.join('\n'),
    tags: [input.subject, input.goalType, ...input.focusAreas],
    subject: input.subject,
    focusAreas: input.focusAreas,
  };
}
