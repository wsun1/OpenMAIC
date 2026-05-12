import { randomUUID } from 'crypto';
import type { Scene, Stage } from '@/lib/types/stage';
import type { PPTTextElement, Slide } from '@/lib/types/slides';
import type { Action } from '@/lib/types/action';
import type { NormalizedLessonRequest } from './types';

export interface StarterAgentProfile {
  id: string;
  name: string;
  roleType: string;
  persona: string;
  avatarUrl?: string;
}

const agentColors = ['#0891b2', '#16a34a', '#f59e0b', '#db2777', '#7c3aed', '#0f766e'];

interface LessonSection {
  title: string;
  subtitle: string;
  points: string[];
  prompt: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function textElement(
  id: string,
  content: string,
  left: number,
  top: number,
  width: number,
  height: number,
  fontSize: number,
): PPTTextElement {
  return {
    id,
    type: 'text',
    left,
    top,
    width,
    height,
    rotate: 0,
    content: `<p style="font-size:${fontSize}px;">${escapeHtml(content).replaceAll('\n', '<br/>')}</p>`,
    defaultFontName: '',
    defaultColor: '#1f2937',
  };
}

function sectionPlan(request: NormalizedLessonRequest): LessonSection[] {
  const focus = request.focusAreas.length ? request.focusAreas.join('、') : '本节课重点';
  const isKet = request.subject === 'ket';
  const isMath = request.subject === 'math';

  if (isKet) {
    return [
      {
        title: '课堂目标',
        subtitle: focus,
        points: [
          '明确今天要解决的具体问题',
          '用小考官提问确认学生已有基础',
          '建立一条可完成的课堂任务线',
        ],
        prompt: '先请学生说出自己写英文邮件时最容易卡住的一点。',
      },
      {
        title: 'A2 写作结构',
        subtitle: '先搭框架，再写句子',
        points: [
          '开头回应来信或说明目的',
          '主体覆盖题目要求的每个要点',
          '结尾使用自然、简短的结束语',
        ],
        prompt: '让同桌小伙伴举一个容易漏掉要点的例子，并请学生判断。',
      },
      {
        title: '示范改写',
        subtitle: '把中文想法变成 A2 英文',
        points: [
          '先写简单句，再补充时间、地点或原因',
          '优先保证清楚和完整，不追求复杂句',
          '检查动词时态、主谓一致和拼写',
        ],
        prompt: '请错题侦探指出示范句中一个可能出错的位置。',
      },
      {
        title: '互动练习',
        subtitle: '完成一封 25 词以上短邮件',
        points: [
          '根据题目列出 3 个必须回答的要点',
          '学生先口头组织，再写出第一版',
          '角色轮流给出一个具体反馈',
        ],
        prompt: '请学生先说出这封邮件必须包含的三个信息。',
      },
      {
        title: '纠错反馈',
        subtitle: '从错误中提炼规则',
        points: [
          '找出 1 个表达错误、1 个语法错误和 1 个遗漏点',
          '给出可直接替换的正确表达',
          '让学生复述自己的修改理由',
        ],
        prompt: '请鼓励官先肯定一个做得好的地方，再引导学生修正一个问题。',
      },
      {
        title: '总结与作业',
        subtitle: '带走一个可复用模板',
        points: [
          '复盘今天的邮件结构',
          '记录最需要继续练习的能力点',
          '布置 3 个短句改写或一封新邮件',
        ],
        prompt: '请学生用一句话总结今天写英文邮件最重要的规则。',
      },
    ];
  }

  if (isMath) {
    return [
      {
        title: '问题诊断',
        subtitle: focus,
        points: ['先确认题目条件', '找出学生最容易跳过的步骤', '判断是概念、计算还是审题问题'],
        prompt: '请学生说出题目里最关键的已知条件。',
      },
      {
        title: '概念讲解',
        subtitle: '把规则讲成可操作步骤',
        points: ['用一句话解释核心概念', '把解题流程拆成 3 步', '标出每一步为什么成立'],
        prompt: '让同桌小伙伴故意提出一个常见误解，请学生判断。',
      },
      {
        title: '例题示范',
        subtitle: '老师演示完整过程',
        points: ['先列式或画图', '逐步计算，不跳步', '每一步后做一次合理性检查'],
        prompt: '请学生预测下一步应该做什么。',
      },
      {
        title: '变式练习',
        subtitle: '换数字、换条件、换问法',
        points: ['保留核心方法', '改变一个条件', '让学生独立完成关键步骤'],
        prompt: '请错题侦探观察学生是否把旧题方法机械套用。',
      },
      {
        title: '错因复盘',
        subtitle: '把错题变成规则',
        points: ['定位错误发生在哪一步', '写出避免错误的检查点', '用一句话总结同类题方法'],
        prompt: '请学生说出下次遇到同类题先检查什么。',
      },
      {
        title: '课后巩固',
        subtitle: '少量高质量练习',
        points: ['完成 2 道同类题', '完成 1 道变式题', '记录一个仍不确定的问题'],
        prompt: '请鼓励官给学生一个具体可执行的课后目标。',
      },
    ];
  }

  return [
    {
      title: '学习目标',
      subtitle: focus,
      points: ['明确本节课要解决的问题', '确认学生已有基础', '建立互动任务线'],
      prompt: '请学生说出最想解决的一个问题。',
    },
    {
      title: '核心讲解',
      subtitle: '先理解，再练习',
      points: ['拆解关键概念', '给出简单示例', '用提问确认理解'],
      prompt: '让学生用自己的话复述关键概念。',
    },
    {
      title: '示范任务',
      subtitle: '看一遍完整过程',
      points: ['老师演示', '同伴提问', '错题侦探指出风险点'],
      prompt: '请学生判断示范中哪一步最关键。',
    },
    {
      title: '学生练习',
      subtitle: '边做边反馈',
      points: ['学生独立尝试', '角色给出分层提示', '保留学生自己的表达'],
      prompt: '请学生先完成第一步，再请求反馈。',
    },
    {
      title: '反馈提升',
      subtitle: '把问题变成下一步',
      points: ['指出做得好的地方', '修正一个主要问题', '给出可复用方法'],
      prompt: '请学生说出自己准备如何修改。',
    },
    {
      title: '总结复盘',
      subtitle: '形成长期记录',
      points: ['总结本节课收获', '记录薄弱点', '给出课后建议'],
      prompt: '请学生用一句话总结今天学到的内容。',
    },
  ];
}

function createSlide(stageId: string, order: number, section: LessonSection): Slide {
  return {
    id: `slide_${stageId}_${order}`,
    viewportSize: 1000,
    viewportRatio: 16 / 9,
    theme: {
      backgroundColor: '#ffffff',
      themeColors: ['#0891b2', '#16a34a', '#f59e0b'],
      fontColor: '#1f2937',
      fontName: '',
    },
    background: { type: 'solid', color: '#ffffff' },
    elements: [
      textElement(`title_${order}`, section.title, 70, 64, 780, 62, 32),
      textElement(`subtitle_${order}`, section.subtitle, 70, 132, 780, 44, 21),
      textElement(
        `body_${order}`,
        section.points.map((point) => `• ${point}`).join('\n'),
        88,
        220,
        760,
        210,
        23,
      ),
      textElement(`prompt_${order}`, `互动问题：${section.prompt}`, 88, 472, 760, 72, 20),
    ],
  };
}

function createActions(stageId: string, order: number, section: LessonSection): Action[] {
  return [
    {
      id: `speech_${stageId}_${order}`,
      type: 'speech',
      text: `第 ${order} 页，${section.title}。${section.points.join('。')}。`,
    },
    {
      id: `discussion_${stageId}_${order}`,
      type: 'discussion',
      topic: section.prompt,
      prompt: '请结合当前课堂目标，用家庭教育语气引导学生回答，并让其他角色补充。',
    },
  ];
}

function buildGeneratedAgents(stageId: string, profiles: StarterAgentProfile[] = []) {
  const baseAgents = [
    {
      id: `home-teacher-${stageId}`,
      name: '林老师',
      role: 'teacher',
      persona: '家庭教育场景的主讲老师，讲解清晰，善于用提问确认学生是否真正理解。',
      avatar: '/avatars/teacher.png',
      color: agentColors[0],
      priority: 10,
    },
    {
      id: `home-peer-${stageId}`,
      name: '同桌小伙伴',
      role: 'student',
      persona: '像同班同学一样陪学生一起思考，会主动说出常见困惑并邀请学生判断。',
      avatar: '/avatars/student1.svg',
      color: agentColors[1],
      priority: 6,
    },
    {
      id: `home-coach-${stageId}`,
      name: '鼓励官',
      role: 'assistant',
      persona: '关注学生信心和学习节奏，在学生卡住时给出温和提示和具体下一步。',
      avatar: '/avatars/assist.png',
      color: agentColors[2],
      priority: 5,
    },
  ];

  const customAgents = profiles.slice(0, 3).map((profile, index) => ({
    id: `custom-${profile.id}`,
    name: profile.name,
    role:
      profile.roleType === 'teacher'
        ? 'teacher'
        : profile.roleType === 'peer'
          ? 'student'
          : 'assistant',
    persona: profile.persona,
    avatar: profile.avatarUrl || ['/avatars/curious.png', '/avatars/thinker.png', '/avatars/assist-2.png'][index] || '/avatars/curious.png',
    color: agentColors[(index + baseAgents.length) % agentColors.length],
    priority: profile.roleType === 'teacher' ? 9 : 7,
  }));

  return [...baseAgents, ...customAgents];
}

function subjectFromTitle(title: string): NormalizedLessonRequest['subject'] {
  if (/ket|cambridge|a2 key/i.test(title)) return 'ket';
  if (/数学|math/i.test(title)) return 'math';
  return 'custom';
}

function focusFromTitle(title: string): string[] {
  const parts = title.split(/[：:]/);
  return parts[1] ? [parts[1].trim()] : [];
}

function normalizeAgentAvatar(agent: { name: string; role: string; avatar: string }, index: number) {
  if (agent.avatar.startsWith('/avatars/') || agent.avatar.startsWith('http')) return agent.avatar;
  if (agent.role === 'teacher' || agent.name.includes('老师')) return '/avatars/teacher.png';
  if (agent.role === 'student' || agent.name.includes('同桌')) return '/avatars/student1.svg';
  if (agent.name.includes('鼓励')) return '/avatars/assist.png';
  return ['/avatars/curious.png', '/avatars/thinker.png', '/avatars/assist-2.png'][index] || '/avatars/curious.png';
}

function normalizeGeneratedAgentConfigs(stageId: string, stage: Stage) {
  if (!stage.generatedAgentConfigs?.length) return buildGeneratedAgents(stageId);
  return stage.generatedAgentConfigs.map((agent, index) => ({
    ...agent,
    avatar: normalizeAgentAvatar(agent, index),
  }));
}

export function upgradeStarterClassroom<T extends { id: string; stage: Stage; scenes: Scene[] }>(
  classroom: T,
): T {
  const generatedAgentConfigs = normalizeGeneratedAgentConfigs(classroom.id, classroom.stage);
  const stage: Stage = {
    ...classroom.stage,
    agentIds: generatedAgentConfigs.map((agent) => agent.id),
    generatedAgentConfigs,
  };

  if (stage.style !== 'home-education' || classroom.scenes.length > 1) {
    return { ...classroom, stage };
  }

  const request: NormalizedLessonRequest = {
    title: stage.name,
    normalizedPrompt: stage.description || stage.name,
    tags: [],
    subject: subjectFromTitle(stage.name),
    focusAreas: focusFromTitle(stage.name),
  };
  const scenes = sectionPlan(request).map((section, index) => {
    const order = index + 1;
    return {
      id: `scene_${classroom.id}_${order}`,
      stageId: classroom.id,
      type: 'slide' as const,
      title: section.title,
      order,
      content: { type: 'slide' as const, canvas: createSlide(classroom.id, order, section) },
      actions: createActions(classroom.id, order, section),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
  });

  return { ...classroom, stage, scenes };
}

export function createStarterClassroom(
  request: NormalizedLessonRequest,
  agentProfiles: StarterAgentProfile[] = [],
): {
  id: string;
  stage: Stage;
  scenes: Scene[];
} {
  const id = randomUUID().replaceAll('-', '');
  const generatedAgentConfigs = buildGeneratedAgents(id, agentProfiles);
  const sections = sectionPlan(request);

  return {
    id,
    stage: {
      id,
      name: request.title,
      description: request.normalizedPrompt,
      style: 'home-education',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      agentIds: generatedAgentConfigs.map((agent) => agent.id),
      generatedAgentConfigs,
    },
    scenes: sections.map((section, index) => {
      const order = index + 1;
      return {
        id: `scene_${id}_${order}`,
        stageId: id,
        type: 'slide',
        title: section.title,
        order,
        content: { type: 'slide', canvas: createSlide(id, order, section) },
        actions: createActions(id, order, section),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
    }),
  };
}
