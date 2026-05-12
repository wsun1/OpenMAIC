# OpenMAIC 项目深度调研文档

调研对象：`/Users/ivan/workplace/aiedu/OpenMAIC`  
代码版本：本地 `package.json` 显示 `0.2.1`，许可证为 `AGPL-3.0`  
调研日期：2026-04-29  
调研方式：基于本地源码、README、CHANGELOG、prompt 模板、API 路由、核心业务模块和测试/评测脚本进行代码级分析。

## 1. 执行摘要

OpenMAIC（Open Multi-Agent Interactive Classroom）是一个面向 AI 教育场景的开源互动课堂生成与运行平台。它的核心不是单纯生成 PPT，而是把“主题/文档输入”转化为一个可播放、可讨论、可交互、可导出的课堂产品：包含幻灯片、测验、交互式 HTML/3D/模拟/游戏/代码组件、PBL 项目制学习、AI 教师和 AI 同学的多智能体讨论、白板推导、语音讲解、媒体生成与课程导出。

从架构看，OpenMAIC 是一个 Next.js App Router 单体应用，前后端共用 TypeScript 类型体系。服务端负责 LLM 调用、异步课堂生成、PDF 解析、媒体/TTS/Web Search/模型校验等 API；前端负责课堂生成 UI、课堂播放、状态持久化、多智能体实时 SSE 消费、动作执行、白板/幻灯片/交互 iframe 渲染、导出导入等。核心业务抽象集中在 `lib/generation`、`lib/orchestration`、`lib/playback`、`lib/action`、`lib/api`、`lib/store`、`lib/media`、`lib/audio` 和 `lib/pdf`。

技术亮点在于：

- 两阶段课堂生成：需求/文档到结构化场景大纲，再到每个场景的内容与动作。
- 多智能体运行时：LangGraph Director 选择下一位智能体，智能体输出结构化文本与动作，前端统一执行。
- 统一动作系统：同一套 `Action` 类型支撑离线播放和在线互动，覆盖 speech、spotlight、laser、whiteboard、widget 等课堂行为。
- 多 provider 生态：LLM、TTS、ASR、PDF、图片、视频、Web Search 都有 provider registry 和配置层。
- 深度交互模式：把教育内容生成扩展到模拟实验、思维导图/流程图、在线编程、游戏和 3D 可视化。
- 数据与交付闭环：本地 IndexedDB 持久化、服务端课堂 JSON 持久化、PPTX/HTML/课堂 ZIP 导出、OpenClaw 聊天应用入口。

结论：OpenMAIC 已具备“AI 生成课程 + 多智能体授课 + 互动学习对象 + 课堂资产导出”的产品雏形。它适合作为垂直教育产品、企业培训系统、AI 助教平台、学科交互课件生产工具的底座。若要做垂直方向深度优化，应围绕“领域知识库 + 课程标准/能力图谱 + 题库评测 + 交互模板 + 教学效果数据闭环 + 内容审核与合规”进行工程化增强，而不是仅改 prompt。

## 2. 产品定位

OpenMAIC 的产品定位可以概括为：面向任意主题或文档的一键式多智能体互动课堂生成平台。

它覆盖三类核心用户：

- 学习者：输入一个想学的主题，获得一节可播放、可提问、可互动的课堂。
- 教师/培训师：上传资料或描述目标，快速生成课件、测验、互动实验和课堂脚本。
- 平台/机构：通过自部署和 provider 配置，把 OpenMAIC 作为 AI 课程生产与交付组件嵌入现有 LMS、企业培训或知识管理系统。

它的差异化不在“生成一份静态内容”，而在“生成可运行的课堂状态机”。课堂包含结构、内容、动作、智能体、媒体、问答上下文和交互控件，因而更接近一个轻量教育应用，而不是文档生成器。

## 3. 技术架构

### 3.1 总体分层

```mermaid
flowchart TD
  U["用户/教师/OpenClaw"] --> UI["Next.js 前端界面"]
  UI --> API["Next.js API Routes"]
  UI --> LocalDB["IndexedDB / localStorage"]

  API --> Gen["课堂生成流水线 lib/generation"]
  API --> Orchestration["多智能体编排 lib/orchestration"]
  API --> Providers["Provider 配置与适配层"]
  API --> ServerStore["data/classrooms 与 data/classroom-jobs"]

  Providers --> LLM["LLM Providers"]
  Providers --> PDF["PDF Providers"]
  Providers --> Media["Image/Video Providers"]
  Providers --> Audio["TTS/ASR Providers"]
  Providers --> Search["Web Search"]

  Gen --> StageAPI["Stage API"]
  Orchestration --> SSE["SSE 事件流"]
  SSE --> ActionEngine["ActionEngine"]
  ActionEngine --> Renderers["Slide / Quiz / Interactive / PBL / Whiteboard"]
```

主要分层如下：

| 层级 | 关键模块 | 职责 |
| --- | --- | --- |
| 应用入口 | `app/page.tsx`、`app/classroom/[id]/page.tsx`、`app/generation-preview/page.tsx` | 首页生成、课堂播放、生成预览 |
| API 层 | `app/api/*/route.ts` | 课堂生成、聊天 SSE、PDF 解析、媒体、TTS、ASR、测验判分、provider 校验等 |
| 生成层 | `lib/generation/*`、`lib/server/classroom-generation.ts` | 大纲生成、场景内容生成、动作生成、媒体/TTS 后处理、课堂持久化 |
| 编排层 | `lib/orchestration/*`、`lib/chat/agent-loop.ts` | LangGraph Director、智能体结构化输出、SSE 事件协议、白板上下文摘要 |
| 动作与播放层 | `lib/action/engine.ts`、`lib/playback/engine.ts` | 统一执行课堂动作，管理播放/暂停/讨论/恢复状态机 |
| 内容渲染层 | `components/stage`、`components/slide-renderer`、`components/scene-renderers`、`components/whiteboard` | 幻灯片、测验、交互 iframe、PBL、白板渲染 |
| 状态与存储 | `lib/store/*`、`lib/utils/database.ts`、`lib/server/classroom-storage.ts` | Zustand 状态、IndexedDB、本地课堂、服务端课堂 JSON |
| Provider 生态 | `lib/ai`、`lib/audio`、`lib/media`、`lib/pdf`、`lib/web-search` | 多模型、多媒体、多解析、多搜索服务接入 |
| Prompt 系统 | `lib/prompts/*` | 文件化 prompt、snippet、条件块、变量插值 |
| 评测与测试 | `tests`、`e2e`、`eval` | 单测、端到端测试、白板布局/语言一致性评测 |

### 3.2 技术栈

从 `package.json` 和源码可见：

- Web 框架：Next.js 16、React 19、TypeScript 5。
- 样式/UI：Tailwind CSS 4、Radix/Base UI、lucide-react、shadcn 组件结构。
- AI 调用：Vercel AI SDK、LangChain Core、LangGraph。
- 状态管理：Zustand、Dexie IndexedDB、localStorage persist。
- 内容渲染：自研 slide renderer、SVG 白板、ECharts、KaTeX、ProseMirror、iframe 交互页。
- 导出：`pptxgenjs` workspace 包、`mathml2omml`、JSZip、file-saver。
- 文档解析：unpdf、MinerU/MinerU Cloud。
- 测试：Vitest、Playwright、评测 runner。

### 3.3 核心数据模型

核心类型集中在 `lib/types`：

- `Stage`：一门课堂/课程，包含名称、语言指令、风格、白板、agentIds 或 generatedAgentConfigs。
- `Scene`：一个课堂场景，类型为 `slide`、`quiz`、`interactive`、`pbl`。
- `SceneOutline`：生成第一阶段产物，描述场景类型、标题、教学目标、keyPoints、quizConfig、widgetType、pblConfig、mediaGenerations 等。
- `SceneContent`：不同场景的具体内容，包括幻灯片 canvas、测验题、交互 HTML/PBL 配置。
- `Action`：课堂行为统一抽象，包括 `speech`、`spotlight`、`laser`、`play_video`、白板绘制、widget 操作、discussion 等。
- `AgentConfig`/`AgentInfo`：教师、助教、学生等智能体配置，包含 persona、role、priority、allowedActions。

这种模型的价值是把课堂从“文本结果”转为“可执行对象”。生成结果可以被播放、编辑、导出、恢复、继续互动。

## 4. 核心工作流程

### 4.1 异步课堂生成流程

服务端入口是 `app/api/generate-classroom/route.ts`，它创建 job，返回 `jobId` 和 `pollUrl`，后台通过 `after()` 调用 `runClassroomGenerationJob`。核心生成逻辑在 `lib/server/classroom-generation.ts`。

```mermaid
sequenceDiagram
  participant Client as 用户/前端
  participant API as /api/generate-classroom
  participant Job as job runner
  participant LLM as LLM provider
  participant Store as data/classrooms

  Client->>API: POST requirement/pdfContent/options
  API->>Job: 创建异步任务
  API-->>Client: 202 jobId + pollUrl
  Job->>LLM: 解析需求生成 outlines
  Job->>LLM: 可选生成 agent profiles
  loop 每个 outline
    Job->>LLM: 生成 scene content
    Job->>LLM: 生成 scene actions
    Job->>Job: createSceneWithActions
  end
  Job->>Job: 可选媒体生成/TTS
  Job->>Store: persistClassroom JSON
  Client->>API: GET pollUrl
  API-->>Client: succeeded + classroom URL
```

生成阶段可以拆为：

1. 模型解析：`resolveModel` 从请求、环境变量、`server-providers.yml` 和 `DEFAULT_MODEL` 解析 provider/model/API key/baseUrl。
2. 可选 Web Search：`buildSearchQuery` + Tavily，把最新资料作为 `researchContext` 注入大纲生成。
3. 大纲生成：`generateSceneOutlinesFromRequirements` 使用 `requirements-to-outlines` prompt 输出 `{ languageDirective, outlines }`。
4. 智能体生成：当 `agentMode === "generate"` 时，由 LLM 生成 3-5 个 agent profile；失败则回退默认 agent。
5. 场景生成：逐个 outline 调用 `generateSceneContent` 和 `generateSceneActions`。
6. 交互组件生成：interactive outline 按 `widgetType` 路由到 simulation、diagram、code、game、visualization3d prompt，并生成 teacherActions。
7. 媒体后处理：可选生成图片/视频并替换占位符。
8. TTS 后处理：可选为 speech action 生成语音。
9. 持久化：写入 `data/classrooms/{id}.json` 并返回 `/classroom/{id}`。

需要注意：`lib/generation/pipeline-runner.ts` 也有并行版本 `generateFullScenes`，但服务端 `generateClassroom` 当前采取逐场景串行生成，便于进度上报和失败隔离。前端生成路径和服务端异步生成路径复用了大量生成函数，但执行策略不同。

### 4.2 大纲生成流程

`lib/generation/outline-generator.ts` 的职责是把输入需求、PDF 文本、PDF 图片描述、Web Search、媒体开关、用户画像转为 `SceneOutline[]`。

关键机制：

- 语言一致性：输出 `languageDirective`，后续内容和动作生成都传递该指令，避免场景语言漂移。
- PDF 图像引用：支持 `pdfImages` 和 `imageMapping`，可把 `img_1` 等图像 ID 注入 prompt。
- 媒体条件块：只有启用图片/视频生成时才插入相关 prompt snippet，避免模型在未启用能力时仍产出媒体请求。
- 交互强约束：interactive 场景必须携带 `widgetType` 与 `widgetOutline`。
- PBL 限制：最多一个 PBL，且需要 `pblConfig`。

该阶段决定课程结构质量，是垂直优化最重要的入口之一。

### 4.3 场景内容与动作生成流程

`lib/generation/scene-generator.ts` 是第二阶段核心：

- `generateSceneContent`：按场景类型生成内容。
  - slide：生成 PPTElement、背景、备注。
  - quiz：生成单选、多选、简答题及解析/判分 prompt。
  - interactive：根据 `widgetType` 生成 HTML/JS/CSS 交互页。
  - pbl：生成项目制学习配置。
- `generateSceneActions`：基于内容生成课堂动作脚本。
  - slide actions：speech、spotlight、laser、whiteboard、discussion 等。
  - quiz actions：讲解题目、引导作答。
  - interactive actions：指导操作 widget。
  - PBL actions：引导角色、任务和交付。
- `createSceneWithActions`：通过 Stage API 写入标准 `Scene`。

动作生成是 OpenMAIC 相比普通课件生成器的关键：LLM 不只生成“讲什么”，还生成“何时指哪里、何时说话、何时打开白板、何时触发讨论或操作交互组件”。

### 4.4 多智能体实时互动流程

运行时聊天入口为 `app/api/chat/route.ts`。前端把当前消息、课堂状态、agent 配置、用户 profile、directorState 发送给服务端，服务端以 SSE 返回 `agent_start`、`text_delta`、`action`、`cue_user`、`done` 等事件。

核心图在 `lib/orchestration/director-graph.ts`：

```mermaid
flowchart LR
  START --> Director
  Director -- next agent --> AgentGenerate
  AgentGenerate --> Director
  Director -- USER/END/max turns --> END
```

Director 策略：

- 单 agent：首轮直接派发该 agent，之后提示用户继续。
- 多 agent：首轮可用 triggerAgent 快路径，之后由 LLM Director 基于对话摘要、已发言 agent、白板 ledger、当前场景状态决定下一位 agent、USER 或 END。
- 每个请求只允许“再走一个 director→agent cycle”，前端 `runAgentLoop` 负责多轮循环，降低单次请求超时风险。

Agent 生成：

- 构造结构化 system prompt，包含 agent persona、角色规则、课堂状态、白板状态、同伴发言摘要、允许动作说明。
- 使用 `stateless-generate` 解析模型流式 JSON 片段。
- 输出文本和动作按原始顺序交错发送，前端边收边渲染/执行。
- 白板动作写入 `whiteboardLedger`，供 Director 后续判断拥挤、冲突和重复。

这个设计的优势是服务端无会话持久状态，状态由客户端快照携带；部署简单，横向扩展也更容易。但代价是每次请求 body 可能较大，复杂课堂下需要压缩/摘要策略。

### 4.5 播放与动作执行流程

`lib/playback/engine.ts` 是课堂回放状态机，`lib/action/engine.ts` 是动作执行层。

播放状态机覆盖：

- `idle`
- `playing`
- `paused`
- `live`

它支持：

- 自动播放预生成 speech/action。
- 暂停/恢复 TTS 或 fallback 阅读计时器。
- 遇到 discussion action 时显示主动讨论卡片。
- 用户确认后进入 live 讨论，再回到原课堂播放位置。
- 课堂完成后显示完成页。

ActionEngine 覆盖：

- 视觉动作：spotlight、laser。
- 音视频：speech、play_video。
- 白板：打开/关闭、文本、形状、图表、LaTeX、表格、线条、代码、代码编辑、清空、删除。
- Widget：highlight、setState、annotation、reveal。
- Discussion：由外部生命周期管理。

统一动作系统让“预生成课堂脚本”和“实时智能体互动”使用同一执行机制，这是系统可维护性的核心。

### 4.6 PDF、媒体、语音与导出流程

PDF：

- `lib/pdf/pdf-providers.ts` 支持 `unpdf`、`mineru`、`mineru-cloud`。
- `unpdf` 适合基础文本和图片提取。
- MinerU 适合表格、公式、OCR、Markdown 结构保留。

媒体：

- `lib/media/types.ts` 定义 Image/Video provider 扩展协议。
- 已有图片 provider：Seedream、OpenAI Image、Qwen Image、Nano Banana、MiniMax、Grok。
- 已有视频 provider：Seedance、Kling、Veo、Sora、MiniMax、Grok。
- 前端 `media-orchestrator` 可串行生成媒体并写入 IndexedDB；服务端课堂生成也有媒体后处理。

语音：

- TTS/ASR provider 在 `lib/audio`，支持 OpenAI/Azure/GLM/Qwen/Doubao/ElevenLabs/MiniMax/VoxCPM 等路径。
- v0.2.1 增加 VoxCPM2，支持自托管后端、prompt voice、clone voice、auto voice。

导出：

- `use-export-pptx.ts` 将 slide canvas 转为 PPTX，包含 HTML 文本、SVG、LaTeX/OMML 等处理。
- `use-export-classroom.ts` 导出课堂 ZIP，包含 manifest、场景、动作、音频、媒体、agent 配置。
- README 还说明支持交互式 HTML 导出。

## 5. 主要应用场景

### 5.1 个人学习与 AI 私教

用户输入“30 分钟学会 Python 基础”“给我讲清楚牛顿第二定律”，系统自动生成结构化课程。AI 教师负责讲解，AI 同学负责提问、补充和制造课堂感，用户可随时插入问答。

适合：

- 自学者快速入门。
- 复杂知识点拆解。
- 多语言学习辅助。
- 面试/考试前复习。

### 5.2 教师备课与互动课件生产

教师上传 PDF、课件或资料，生成课堂大纲、幻灯片、测验和互动演示。导出的 PPTX 可二次编辑，课堂 ZIP 可分享/迁移。

适合：

- K12/高校教师备课。
- 培训讲师快速生成内训材料。
- 教研团队批量生产标准课件。

### 5.3 企业培训与知识库课程化

企业可以把制度文档、产品文档、合规材料、售前材料转成互动培训课。多智能体可以模拟客户、专家、审计员、讲师等角色。

适合：

- 新员工 onboarding。
- 销售/客服话术训练。
- 合规、安全、隐私培训。
- 产品与技术 enablement。

### 5.4 STEM 交互实验

深度交互模式可以生成物理模拟、数学可视化、化学实验、3D 结构和代码执行练习。它适合把抽象知识做成可探索对象。

适合：

- 物理/化学/生物/数学可视化。
- 编程算法教学。
- 数据科学实验。
- 工程原理演示。

### 5.5 PBL 项目制学习

PBL 场景支持角色、问题板、里程碑和交付物，让学习者在任务中学习。AI agent 可作为导师、同伴、评审或项目角色。

适合：

- 软件工程项目课。
- 商业案例分析。
- 科研训练。
- 产品设计/创业课程。

### 5.6 聊天应用中的轻量课堂生成

OpenClaw 集成让用户可在飞书、Slack、Telegram 等入口触发课堂生成，降低部署和使用门槛。

适合：

- 团队知识分享。
- 社群学习。
- 企业 IM 内的即时培训。
- 个人 AI 助手扩展能力。

## 6. 商业价值

### 6.1 对教育机构

OpenMAIC 能降低课程生产成本，提高互动课件供给速度。传统一节高质量互动课通常需要教师、教研、设计、开发共同参与；OpenMAIC 把初稿生成、课件结构、测验、脚本、语音、互动页一次性自动化，教师从“从零制作”转为“审核与调优”。

可量化价值：

- 缩短备课周期。
- 提高课程多样性和个性化程度。
- 降低互动实验/课件开发门槛。
- 支持多语言课程快速本地化。

### 6.2 对企业培训

企业知识往往沉淀在 PDF、Wiki、PPT 和流程文档中，转化为可学习课程成本高。OpenMAIC 可以作为“知识库到培训课”的自动化工具，把静态文档变成讲解、测验、场景问答和角色扮演。

商业价值：

- 文档课程化，提升知识传递效率。
- 自动生成测验，支持培训效果检查。
- 多智能体模拟真实业务角色。
- 自部署满足数据安全要求。

### 6.3 对 AI 教育产品公司

OpenMAIC 可以作为产品底座：

- C 端 AI 私教 App 的课程生成引擎。
- B 端机构 SaaS 的互动课件生成模块。
- AI 助教/LMS 插件。
- 垂直学科交互实验生成器。

主要变现路径：

- SaaS 订阅：按教师席位、生成次数、存储容量收费。
- API/SDK：按课堂生成、TTS、媒体生成、并发调用计费。
- 垂直内容包：数学、医学、金融、编程等高质量模板/题库/课程标准包。
- 私有化部署：面向学校、企业、政府和培训机构。
- Marketplace：provider、交互 widget、课程模板、agent persona、题库插件生态。

### 6.4 对开源生态

AGPL-3.0 对商业闭源二次开发有约束，但有利于形成开源社区贡献。企业商业化需要关注许可证边界：如果以网络服务形式修改并提供给用户，通常需要开放相应修改源码。若要商业闭源，应评估与作者/团队的商业授权可能性。

## 7. 技术可扩展性分析

### 7.1 模型与 provider 扩展

可扩展性强。`lib/ai/providers.ts` 采用 provider registry，支持 OpenAI、Anthropic、Google、DeepSeek、Qwen、Kimi、MiniMax、GLM、SiliconFlow、Doubao、Tencent Hunyuan、OpenRouter、Grok、Xiaomi、Ollama 及 OpenAI-compatible API。

服务端配置通过 `lib/server/provider-config.ts` 支持：

- 环境变量。
- `server-providers.yml`。
- server-side key 不暴露给客户端。
- LLM/TTS/ASR/PDF/Image/Video/Web Search 分区配置。

扩展新 provider 的主要工作：

1. 增加 provider ID 和元数据。
2. 实现 SDK 或 OpenAI-compatible 适配。
3. 补齐模型能力元数据，如 context、output、vision、thinking。
4. 加入设置 UI、校验 API 和测试。

### 7.2 场景类型扩展

当前核心场景类型是 `slide`、`quiz`、`interactive`、`pbl`。扩展新场景类型需要修改：

- `lib/types/stage.ts` 的 `SceneType` 和 `SceneContent`。
- `lib/types/generation.ts` 的 `SceneOutline`。
- `lib/generation/scene-generator.ts` 的内容/动作生成分支。
- `components/scene-renderers` 的渲染器。
- prompt 模板和 action 约束。
- 导出/导入逻辑。

现有 Stage API 和 ActionEngine 已具备一定抽象，但新场景类型仍是跨层改动。建议后续抽象 Scene Plugin Registry，把“outline schema、content prompt、action prompt、renderer、exporter、capability”注册化。

### 7.3 交互 widget 扩展

interactive 已经从旧 `interactiveConfig` 迁移到 `widgetType + widgetOutline`，支持：

- simulation
- diagram
- code
- game
- visualization3d

这是垂直优化的重点扩展点。相比新增完整场景类型，新增 widget 更轻量，可复用 interactive scene 的 iframe 渲染、teacherActions 和 widget actions。

建议把 widget 进一步组件化：

- 定义 widget manifest：输入参数、状态 schema、教师可操作动作、评测事件。
- 提供安全运行沙箱和资源限制。
- 允许领域团队贡献模板，如“函数图像探索器”“电路实验台”“病例推理流程图”“财务报表分析器”。

### 7.4 Prompt 系统扩展

`lib/prompts` 已经文件化，支持：

- `templates/{promptId}/system.md`
- `templates/{promptId}/user.md`
- `snippets/*.md`
- `{{snippet:name}}`
- `{{#if flag}}...{{/if}}`
- `{{variable}}`

这让 prompt 可审阅、可测试、可按领域替换。当前 `tests/prompts` 已有模板测试。后续可加：

- prompt 版本号。
- prompt 实验配置。
- 不同学科/年龄/教学法的 prompt pack。
- 生成结果 schema 校验与自动修复策略。

### 7.5 动作系统扩展

`Action` 是系统最重要的可扩展接口之一。增加新课堂行为只需：

1. 在 `lib/types/action.ts` 增加 action 类型。
2. 在 `lib/orchestration/tool-schemas.ts` 增加动作描述和场景过滤。
3. 在 `lib/action/engine.ts` 实现执行。
4. 在生成 prompt 中暴露使用方式。
5. 在导出/导入 manifest 中处理。

潜在扩展动作：

- `collect_answer`：收集学生输入。
- `branch_to_scene`：根据答题结果跳转。
- `rubric_score`：按 rubric 打分。
- `show_hint`：分层提示。
- `start_lab_timer`：实验计时。
- `record_observation`：记录实验观察。
- `call_external_tool`：调用外部学科工具。

### 7.6 存储与部署扩展

当前有两种存储模式：

- 浏览器本地：Dexie IndexedDB，存 stages/scenes/audio/media/chat/playback/agents/voiceProfiles。
- 服务端文件：`data/classrooms` 和 `data/classroom-jobs`，用于异步生成课堂和轮询。

优点：部署简单、Vercel/Docker/本地都可运行。  
限制：生产级多用户、多租户、权限、审计、搜索、版本管理、并发任务队列不足。

商业化建议：

- 把 server file storage 抽象为 Postgres/S3/OSS/R2。
- job runner 改为 durable queue，如 Redis/BullMQ、Cloud Tasks、Temporal、Vercel Workflow。
- 增加租户、用户、课程版本、发布状态、权限模型。
- 生成资产统一对象存储，课堂 JSON 只保存引用。

### 7.7 评测扩展

项目已有：

- Vitest 单测。
- Playwright e2e。
- `eval/outline-language` 语言一致性评测。
- `eval/whiteboard-layout` 白板布局质量评测。

这说明项目已经开始把 LLM 质量变成可评估对象。后续垂直化必须继续扩展 eval，否则 prompt/模型切换会造成不可控质量波动。

## 8. 生态能力

### 8.1 Provider 生态

OpenMAIC 的 provider 生态覆盖：

- LLM：通用大模型和 OpenAI-compatible。
- TTS：云端、自定义、本地 VoxCPM2、浏览器 TTS。
- ASR：OpenAI Whisper、Qwen ASR、自定义。
- PDF：unpdf、MinerU、本地/云。
- 图片/视频：多家生成式媒体 provider。
- Web Search：Tavily。

这个设计适合国内外部署差异：海外可用 OpenAI/Anthropic/Gemini，国内可用 Qwen/GLM/DeepSeek/MiniMax/Doubao/Tencent/Xiaomi/Ollama 等。

### 8.2 OpenClaw 生态

`skills/openmaic` 提供 OpenClaw skill，支持：

- hosted mode：使用 `open.maic.chat` 访问码。
- local mode：引导 clone、配置、启动、生成。
- 异步生成：提交 job、轮询进度、返回课堂链接。
- 飞书、Slack、Telegram 等聊天入口。

这意味着 OpenMAIC 不限于 Web UI，可以成为个人 AI 助手的教育工具能力。

### 8.3 资产生态

OpenMAIC 生成结果不是一次性文本，而是可导出的课堂资产：

- PPTX：适合传统教学场景继续编辑。
- HTML：适合互动课件。
- ZIP：适合完整课堂迁移和备份。
- JSON：适合平台集成和二次渲染。

这为后续 marketplace 打基础：课程模板、交互组件、agent 角色、题库、媒体包、行业知识包都可成为生态资产。

### 8.4 开发者生态

扩展文档散布在源码注释和 README 中，尤其是 `lib/media/types.ts`、`lib/pdf/pdf-providers.ts` 对新增 provider 有清晰步骤。Prompt 文件化和测试体系也有利于外部贡献。

当前不足：

- 尚未形成正式 plugin API。
- Scene/widget/action/provider 扩展仍需改核心代码。
- 缺少领域模板包规范。
- 缺少稳定的课堂 JSON schema 文档。

## 9. 技术局限与风险

### 9.1 生成质量依赖模型和 prompt

复杂课程的大纲、场景、动作、交互 HTML 都由 LLM 生成。模型能力、上下文窗口、结构化输出稳定性会直接影响结果。项目有 `json-repair`、fallback 和 eval，但生产级垂直应用仍需更强 schema 校验、自动重试、局部修复和人工审核。

### 9.2 多智能体存在重复和跑偏风险

Director prompt 已明确要求角色多样性、内容去重和讨论推进，但多智能体天然容易重复解释、过度发言或抢角色。垂直化时需要更强的角色协议、rubric 和对话质量评估。

### 9.3 交互 HTML 的安全与可靠性

interactive 场景会生成 HTML/JS 并在 iframe 中运行。需要关注：

- XSS/脚本权限。
- iframe sandbox。
- 资源加载和离线可用性。
- 移动端适配。
- 性能和死循环。
- 教师动作与 DOM selector 的稳定性。

### 9.4 数据与多租户能力不足

当前本地优先和文件持久化适合 demo/个人/轻量部署。若用于学校或企业，需要补齐：

- 用户/组织/权限。
- 内容审核。
- 生成任务队列。
- 资产对象存储。
- 成本控制。
- 审计日志。
- 数据隔离。

### 9.5 学科正确性与合规

在医学、法律、金融、考试培训等高风险领域，不能只依赖通用模型。需要 RAG、权威来源、审核流、免责声明、版本追踪、答案依据和人工校验。

## 10. 垂直方向深度优化方案

垂直优化应从“模型生成课程”升级为“领域教学系统”。建议按六层改造。

### 10.1 第一层：领域知识底座

目标：让生成内容有稳定、权威、可追溯的知识来源。

建议：

- 建立领域知识库：教材、课程标准、考试大纲、企业 SOP、案例库、题库、FAQ。
- 引入 RAG：大纲生成、场景生成、测验生成、问答都应引用检索结果。
- 加入来源约束：关键事实必须带来源 ID 或文档片段引用。
- 增加知识版本：课程生成记录使用的教材版本、政策版本、知识库版本。
- 对高风险内容设置强制审核节点。

工程入口：

- 在 `generateSceneOutlinesFromRequirements` 增加 `domainContext`。
- 在 `generateSceneContent` 和 `generateSceneActions` 增加按 scene 检索。
- 把 `researchContext` 从 Web Search 扩展为统一 `evidenceContext`。
- 增加 `lib/domain` 或 `lib/rag` 模块，统一教材/题库/知识库查询。

### 10.2 第二层：课程标准与能力图谱

目标：从“按主题生成”变为“按学习目标和能力点生成”。

建议：

- 建立领域能力图谱：知识点、前置依赖、难度、常见误区、可测目标。
- 大纲生成前先做目标映射：需求 → 能力点 → 课程路径。
- 每个 scene 绑定 learningObjective、knowledgePointIds、prerequisites、assessmentCriteria。
- quiz 题目绑定能力点和 Bloom 层级。
- 完成页不只显示分数，还显示能力掌握情况。

工程入口：

- 扩展 `SceneOutline` 字段：`knowledgePointIds`、`difficulty`、`bloomLevel`、`misconceptions`、`assessmentGoal`。
- 扩展 `QuizQuestion`：`knowledgePointId`、`rubric`、`diagnosticTags`。
- 改造 completion summary，展示能力雷达图和补救建议。

### 10.3 第三层：领域交互模板

目标：减少 LLM 从零生成 HTML 的不稳定性，提高专业交互质量。

建议：

- 为领域构建高质量 widget 模板库，而不是完全让 LLM 写任意 HTML。
- LLM 只生成参数和讲解动作，前端用确定性组件渲染。
- 不同学科建立专属 widget：
  - 数学：函数图像、几何构造、概率采样、代数推导。
  - 物理：力学、电路、波动、热学模拟。
  - 编程：代码题、单元测试、算法可视化。
  - 医学：病例推理、解剖 3D、诊疗路径。
  - 金融：财报分析、估值模型、风险情景模拟。

工程入口：

- 把 `widgetType` 扩展为 `domainWidgetId`。
- 增加 widget registry：schema、renderer、teacherActions、state reducer。
- 对 HTML 生成保留为 fallback，高价值领域优先用确定性组件。

### 10.4 第四层：评测与反馈闭环

目标：让系统知道“学生有没有学会”，并反向调整教学。

建议：

- 统一测验、问答、交互行为、PBL 交付物的学习事件。
- 建立 learner model：知识点掌握、错误类型、学习速度、偏好。
- 支持自适应路径：答错后生成补救 scene 或切换讲解策略。
- 简答题/PBL 用 rubric 评分，不只给自由反馈。
- 对 AI 讲解质量做自动评测：事实正确、语言一致、难度匹配、互动合理、白板不重叠。

工程入口：

- 增加 `LearningEvent` 表：answer、hintUsed、widgetState、timeSpent、agentInteraction。
- 扩展 `lib/quiz/grading.ts` 为 rubric-based grading。
- 在 `PlaybackEngine` 中记录学习事件。
- 在 `Director` prompt 中加入 learner model，调节后续 agent 行为。

### 10.5 第五层：内容审核与安全

目标：让生成内容适合学校/企业生产使用。

建议：

- 生成后自动审核：事实、敏感内容、版权、偏见、年龄适配、领域禁忌。
- 对高风险领域启用 human-in-the-loop。
- 交互 HTML 做静态扫描、sandbox、资源白名单。
- 对 provider 成本和输出长度设预算。
- 记录生成 trace 和 prompt 版本。

工程入口：

- 增加 `lib/review`：scene review、action review、widget review。
- 在 `generateClassroom` 的 persist 前插入审核阶段。
- API 返回 review warnings，前端支持教师确认/修改。

### 10.6 第六层：产品化与平台化

目标：从开源 demo 变成可售卖平台能力。

建议：

- 用户/组织/课程库/权限。
- 课程版本管理：draft、review、published。
- 任务队列和成本统计。
- 对象存储和 CDN。
- 课程模板市场。
- 机构知识库管理。
- LMS 集成：LTI、SCORM/xAPI、企业 SSO。

工程入口：

- 替换文件存储为数据库和对象存储。
- 为 `/api/generate-classroom` 增加 tenantId/userId。
- 引入 job queue。
- 导出支持 SCORM/xAPI。
- 增加管理后台和课程审核流。

## 11. 垂直优化示例路线

### 11.1 K12 数学

重点优化：

- 课程标准和知识点图谱。
- 公式推导白板质量。
- 几何/函数/概率交互模板。
- 分层题库和错因诊断。
- 小步讲解与低龄语言控制。

建议新增：

- `domain/math-k12` 知识点 schema。
- 函数图像 widget、几何构造 widget。
- 自动生成“例题讲解 → 变式练习 → 错因反馈 → 补救讲解”链路。

### 11.2 医学教育

重点优化：

- 权威教材/指南 RAG。
- 病例推理 PBL。
- 解剖 3D/流程图模板。
- 强审核和免责声明。
- 学生诊断思路评分 rubric。

注意：医学场景高风险，必须区分教学模拟和医疗建议。

### 11.3 企业合规培训

重点优化：

- 企业制度库和法规版本。
- 情景选择题和角色扮演。
- 审计追踪和完成证明。
- 多语言和岗位差异化。

建议新增：

- 合规案例模板。
- 员工岗位画像。
- xAPI 埋点，回传 LMS。

### 11.4 编程教育

重点优化：

- 在线代码执行沙箱。
- 自动测试用例。
- 算法可视化。
- AI code review agent。
- 项目制 PBL 交付物评审。

工程建议：

- 当前 whiteboard 支持代码展示和编辑，但要做真正编程教学，需要引入安全执行环境。
- code widget 应接入测试 runner，而不是只渲染代码。

## 12. 优先级路线图

### P0：打牢生产化基础

- 数据库/对象存储替代文件持久化。
- job queue 替代单进程后台任务。
- 课程 JSON schema 文档化。
- provider 成本、错误、重试和降级策略。
- iframe 安全策略和 HTML 静态扫描。

### P1：领域内容质量

- 领域 RAG 和 evidenceContext。
- 能力图谱和课程标准字段。
- 领域 prompt pack。
- 题库/rubric/错因诊断。
- 生成后自动 review。

### P2：互动与评测闭环

- 领域 widget registry。
- 学习事件埋点。
- 自适应补救路径。
- PBL 交付物评分。
- 课堂效果分析面板。

### P3：生态与商业化

- 模板市场。
- provider/plugin registry。
- LMS/IM/企业 SSO 集成。
- 多租户权限与审计。
- 商业授权策略。

## 13. 关键源码索引

| 主题 | 路径 |
| --- | --- |
| 项目介绍与功能 | `README-zh.md`、`CHANGELOG.md` |
| 异步课堂生成 API | `app/api/generate-classroom/route.ts`、`app/api/generate-classroom/[jobId]/route.ts` |
| 服务端课堂生成 | `lib/server/classroom-generation.ts` |
| 大纲生成 | `lib/generation/outline-generator.ts` |
| 场景内容/动作生成 | `lib/generation/scene-generator.ts` |
| 生成 pipeline barrel | `lib/generation/generation-pipeline.ts` |
| 多智能体 Director 图 | `lib/orchestration/director-graph.ts` |
| 智能体循环 | `lib/chat/agent-loop.ts` |
| prompt 构造 | `lib/orchestration/prompt-builder.ts`、`lib/prompts` |
| 聊天 SSE API | `app/api/chat/route.ts` |
| 动作系统 | `lib/types/action.ts`、`lib/action/engine.ts`、`lib/orchestration/tool-schemas.ts` |
| 播放状态机 | `lib/playback/engine.ts`、`lib/playback/derived-state.ts` |
| Stage API | `lib/api/stage-api.ts` |
| 核心类型 | `lib/types/stage.ts`、`lib/types/generation.ts` |
| 状态管理 | `lib/store/stage.ts`、`lib/store/settings.ts` |
| IndexedDB | `lib/utils/database.ts` |
| 服务端课堂持久化 | `lib/server/classroom-storage.ts` |
| LLM provider | `lib/ai/providers.ts`、`lib/server/provider-config.ts`、`lib/server/resolve-model.ts` |
| PDF provider | `lib/pdf/pdf-providers.ts`、`lib/pdf/README.md` |
| 媒体 provider | `lib/media/types.ts`、`lib/media/image-providers.ts`、`lib/media/video-providers.ts` |
| 课堂 ZIP/PPTX 导出 | `lib/export/use-export-classroom.ts`、`lib/export/use-export-pptx.ts` |
| OpenClaw skill | `skills/openmaic/SKILL.md`、`skills/openmaic/references/*.md` |
| 测试与评测 | `tests`、`e2e`、`eval` |

## 14. 结论

OpenMAIC 的工程价值在于它已经把 AI 教育产品的多个关键部件串成了闭环：内容生成、课堂结构、智能体授课、动作播放、实时互动、白板、测验、交互组件、媒体、语音、导出和聊天应用入口。它的架构适合作为教育 AI 应用底座，尤其适合二次开发垂直学科或企业培训产品。

若继续投入，最值得做的不是简单增加模型或美化 UI，而是把 OpenMAIC 从“通用课堂生成器”升级为“领域教学操作系统”：用知识库保证正确性，用能力图谱保证教学路径，用领域 widget 保证互动质量，用评测闭环保证学习效果，用平台化能力保证商业交付。
