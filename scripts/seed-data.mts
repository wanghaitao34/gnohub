/**
 * Catalog for development, previews and tests. "ai-literacy" is a real GnoHub course
 * (outline and durations from the instructor's finished videos; its price is still a
 * placeholder). All other courses are invented SAMPLE placeholders.
 *
 * Lessons: [English title, Chinese title, "mm:ss", isPreview?]
 */

type Lesson = [en: string, zh: string, duration: string, preview?: true];
type Chapter = { en: string; zh: string; lessons: Lesson[] };
type Text = {
  title: string;
  subtitle: string;
  description: string;
  instructorTitle: string;
  outcomes: string[];
};

export type SeedCourse = {
  slug: string;
  category: "ai" | "programming" | "design-product" | "growth";
  level: "beginner" | "intermediate" | "advanced";
  courseLanguage: string;
  instructorName: string;
  featured?: true;
  /** Price in USD cents for the INTL/US markets; 0 = free. Other markets derive from it. */
  usd: number;
  usdCompareAt?: number;
  en: Text;
  zh: Text;
  chapters: Chapter[];
};

export const seedCourses: SeedCourse[] = [
  {
    slug: "ai-literacy",
    category: "ai",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "经本正一",
    featured: true,
    usd: 2900, // placeholder price, to be set by the instructor
    en: {
      title: "AI Literacy",
      subtitle: "Understand AI, put AI agents to work, and find your place in the future of work.",
      description:
        "Start from AGI, generative AI and large language models to see how AI works and why intelligence keeps getting cheaper. Then learn how AI agents extend their abilities with connectors, skills and projects, try vibe coding yourself, and think through how AI will change work and what people should get good at.",
      instructorTitle: "Course instructor",
      outcomes: [
        "Explain AGI, generative AI and large language models in plain words",
        "Understand how AI agents use connectors (MCP), skills and projects",
        "Build small tools with AI through vibe coding",
        "Judge which parts of your work AI changes, and where human judgment matters",
      ],
    },
    zh: {
      title: "AI 素养课",
      subtitle: "看懂 AI，用好 AI 智能体，想清楚 AI 时代人的位置。",
      description:
        "从 AGI、生成式 AI 和大语言模型这些基本概念出发，了解 AI 的工作原理，以及智能的成本为什么在不断下降。接着认识能完成复杂任务的 AI 智能体，学会用连接器、技能和项目来拓展它的能力，亲手尝试氛围编程，最后一起探讨 AI 将如何改变未来的工作，以及人应该擅长什么。",
      instructorTitle: "课程讲师",
      outcomes: [
        "用自己的话讲清 AGI、生成式 AI 和大语言模型",
        "理解 AI 智能体如何借助连接器（MCP）、技能和项目完成任务",
        "用氛围编程让 AI 帮你做出小工具",
        "判断 AI 会改变工作的哪些部分，以及人的判断力用在哪里",
      ],
    },
    chapters: [
      {
        en: "Introduction",
        zh: "开场",
        lessons: [["Course introduction", "课程介绍", "01:49", true]],
      },
      {
        en: "AI fundamentals",
        zh: "AI 基本概念",
        lessons: [
          ["What is artificial general intelligence (AGI)", "什么是通用人工智能 AGI", "04:44", true],
          ["The five levels toward AGI", "AGI 五级阶梯", "03:06"],
          ["Generative AI", "生成式人工智能", "03:46"],
          ["What is a large language model", "什么是大语言模型", "04:11"],
          ["Intelligence as cheap as electricity", "智能像电一样便宜", "04:35"],
        ],
      },
      {
        en: "AI agents",
        zh: "AI 智能体",
        lessons: [
          ["From chat to agents", "从对话到智能体", "04:09"],
          ["MCP and connectors", "MCP和连接器", "03:47"],
          ["Skills", "Skill 技能", "04:54"],
          ["Projects and the context window", "项目与上下文窗口", "03:47"],
          ["Meet AGENTS.md", "认识 AGENTS.md", "03:29"],
        ],
      },
      {
        en: "Practice and the future of work",
        zh: "实践与未来工作",
        lessons: [
          ["Markdown, HTML and Three.js", "Markdown、HTML和Three.js", "02:54"],
          ["Vibe coding", "氛围编程", "04:01"],
          ["Is my job still safe?", "我的工作还安全吗？", "03:55"],
          ["People should be good at judgment", "人要擅长判断", "03:42"],
          ["Common AI tools", "常用的 AI 工具", "05:10"],
        ],
      },
      {
        en: "Conclusion",
        zh: "结语",
        lessons: [["Next steps", "下一步", "00:53"]],
      },
    ],
  },
  {
    slug: "ai-prompting-in-practice",
    category: "ai",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "Zhou Yu",
    featured: true,
    usd: 4900,
    usdCompareAt: 6900,
    en: {
      title: "AI Prompting in Practice",
      subtitle: "From one good prompt to an AI workflow you can rely on.",
      description:
        "Learn how large language models respond to instructions, then build reusable prompts and workflows for writing, analysis and everyday work.",
      instructorTitle: "AI application engineer",
      outcomes: [
        "Structure prompts with role, task, constraints and format",
        "Use AI for writing, analysis and coding tasks",
        "Build a reusable prompt library",
        "Bring AI into your daily workflow",
      ],
    },
    zh: {
      title: "AI 提示词工程实战",
      subtitle: "从写好一句提示词，到搭建能落地的 AI 工作流。",
      description: "理解大模型如何响应指令，再为写作、分析和日常工作搭建可复用的提示词与工作流。",
      instructorTitle: "AI 应用工程师",
      outcomes: ["掌握提示词的结构与常用模式", "用 AI 完成写作、分析与编程任务", "搭建可复用的提示词模板库", "把 AI 接入日常办公流程"],
    },
    chapters: [
      {
        en: "Meet large language models",
        zh: "认识大模型",
        lessons: [
          ["Course introduction", "课程导学", "04:12", true],
          ["What models can and cannot do", "大模型能做什么，不能做什么", "12:30", true],
          ["Judging the quality of an answer", "如何评估一次回答的好坏", "10:05"],
        ],
      },
      {
        en: "Prompting fundamentals",
        zh: "提示词的基本功",
        lessons: [
          ["Role, task, constraints, format", "角色、任务、约束、格式", "15:20"],
          ["Few-shot examples", "示例驱动：少样本提示", "13:48"],
          ["Step-by-step reasoning", "让模型一步一步思考", "11:36"],
        ],
      },
      {
        en: "Workflows",
        zh: "实战工作流",
        lessons: [
          ["Reports and proposals with AI", "用 AI 写周报与方案", "18:02"],
          ["A data analysis assistant", "数据分析助手", "16:44"],
          ["Your personal prompt library", "打造你的个人提示词库", "14:10"],
        ],
      },
    ],
  },
  {
    slug: "python-data-analysis",
    category: "programming",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "Lin Jia",
    featured: true,
    usd: 2900,
    usdCompareAt: 3900,
    en: {
      title: "Python for Data Analysis",
      subtitle: "Start from zero and work with real business data in pandas.",
      description: "Set up Python, learn pandas for cleaning and reshaping data, and present findings with clear charts.",
      instructorTitle: "Data analyst",
      outcomes: [
        "Set up Python and Jupyter",
        "Clean data with pandas",
        "Explain findings with charts",
        "Deliver a complete analysis report",
      ],
    },
    zh: {
      title: "Python 数据分析入门",
      subtitle: "零基础上手 Python，用 pandas 处理真实业务数据。",
      description: "搭建 Python 环境，学会用 pandas 清洗和整理数据，并用清晰的图表讲出结论。",
      instructorTitle: "数据分析师",
      outcomes: ["搭建 Python 与 Jupyter 环境", "掌握 pandas 的数据清洗", "用图表讲清楚数据结论", "完成一份完整的分析报告"],
    },
    chapters: [
      {
        en: "Getting ready",
        zh: "准备工作",
        lessons: [
          ["Course introduction", "课程导学", "03:40", true],
          ["Installing Python and Jupyter", "安装 Python 与 Jupyter", "09:15", true],
          ["Python syntax tour", "Python 语法速览", "16:20"],
        ],
      },
      {
        en: "pandas essentials",
        zh: "pandas 核心",
        lessons: [
          ["Reading Excel and CSV", "读取 Excel 与 CSV", "12:10"],
          ["Filter, sort and group", "筛选、排序与分组", "17:35"],
          ["Missing and duplicate values", "缺失值与重复值处理", "13:02"],
          ["Joining tables", "表格合并", "11:48"],
        ],
      },
      {
        en: "Charts and reporting",
        zh: "可视化与报告",
        lessons: [
          ["matplotlib basics", "matplotlib 基础图表", "14:26"],
          ["Case study: sales data", "销售数据综合案例", "22:40"],
        ],
      },
    ],
  },
  {
    slug: "product-management-zero-to-one",
    category: "design-product",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "Chen Mo",
    usd: 3900,
    en: {
      title: "Product Management from Zero to One",
      subtitle: "Research, prototyping and launch reviews, end to end.",
      description: "Walk through a full product cycle: find real needs, write clear requirements, prototype and review results with data.",
      instructorTitle: "Senior product manager",
      outcomes: [
        "Find real needs through user interviews",
        "Write clear product requirements",
        "Produce prototypes engineers can build from",
        "Review iterations with data",
      ],
    },
    zh: {
      title: "产品经理从 0 到 1",
      subtitle: "需求分析、原型设计、上线复盘，完整走一遍产品流程。",
      description: "完整走一遍产品周期：找到真实需求，写清楚需求文档，做原型，再用数据复盘。",
      instructorTitle: "资深产品经理",
      outcomes: ["用用户访谈找到真实需求", "写出清晰的需求文档", "画出可交付的产品原型", "用数据复盘迭代效果"],
    },
    chapters: [
      {
        en: "Where needs come from",
        zh: "需求从哪里来",
        lessons: [
          ["Course introduction", "课程导学", "05:02", true],
          ["Running user interviews", "用户访谈的方法", "15:44"],
          ["Prioritising requirements", "需求优先级排序", "12:18"],
        ],
      },
      {
        en: "Design and delivery",
        zh: "设计与交付",
        lessons: [
          ["Information architecture and flows", "信息架构与流程图", "14:30"],
          ["From low to high fidelity", "低保真到高保真原型", "18:12"],
          ["Writing a requirements doc", "需求文档怎么写", "13:55"],
        ],
      },
      {
        en: "After launch",
        zh: "上线之后",
        lessons: [
          ["Tracking and key metrics", "埋点与核心指标", "12:40"],
          ["A full release review", "一次完整的版本复盘", "16:08"],
        ],
      },
    ],
  },
  {
    slug: "building-a-design-system",
    category: "design-product",
    level: "intermediate",
    courseLanguage: "en",
    instructorName: "Ann Xu",
    usd: 5900,
    usdCompareAt: 7900,
    en: {
      title: "Building a Design System",
      subtitle: "Tokens, components and handoff in Figma, for a whole product.",
      description: "Define colour, type and spacing tokens, organise components and variants, and keep design and code in step.",
      instructorTitle: "Head of design",
      outcomes: [
        "Design tokens for colour, type and spacing",
        "Organise components and variants",
        "Hand off cleanly to engineering",
        "Maintain and evolve the system",
      ],
    },
    zh: {
      title: "UI 设计系统搭建",
      subtitle: "用 Figma 建立颜色、字体、组件，一套规范支撑整个产品。",
      description: "定义颜色、字号和间距令牌，组织组件与变体，让设计与代码保持一致。",
      instructorTitle: "设计负责人",
      outcomes: ["设计令牌：颜色、字号、间距", "组件与变体的组织方法", "设计与开发的协作交付", "维护与演进设计系统"],
    },
    chapters: [
      {
        en: "Foundations",
        zh: "基础",
        lessons: [
          ["Course introduction", "课程导学", "03:58", true],
          ["Why a design system", "为什么需要设计系统", "10:20", true],
          ["Colour and type tokens", "颜色与字体令牌", "16:34"],
        ],
      },
      {
        en: "Components",
        zh: "组件",
        lessons: [
          ["Buttons and form controls", "按钮与表单组件", "18:20"],
          ["Variants and auto layout", "变体与自动布局", "17:05"],
          ["Icons and illustration", "图标与插画规范", "12:42"],
        ],
      },
      {
        en: "In production",
        zh: "落地",
        lessons: [
          ["Naming with engineering", "与前端对齐命名", "13:16"],
          ["Docs and versioning", "文档与版本管理", "11:50"],
        ],
      },
    ],
  },
  {
    slug: "react-in-practice",
    category: "programming",
    level: "intermediate",
    courseLanguage: "en",
    instructorName: "Lin Jia",
    usd: 4900,
    en: {
      title: "React in Practice",
      subtitle: "From components to production: build a complete course storefront.",
      description: "Learn component thinking, state, routing and forms, then optimise and deploy a real project.",
      instructorTitle: "Data analyst",
      outcomes: [
        "Think in components and manage state",
        "Routing, forms and data fetching",
        "Common performance techniques",
        "Deploy the project",
      ],
    },
    zh: {
      title: "React 前端开发实战",
      subtitle: "从组件到上线，做一个完整的课程商城前端。",
      description: "学习组件化思维、状态、路由与表单，再优化并部署一个真实项目。",
      instructorTitle: "数据分析师",
      outcomes: ["组件化思维与状态管理", "路由、表单与接口请求", "性能优化的常用手段", "把项目部署上线"],
    },
    chapters: [
      {
        en: "Getting started",
        zh: "起步",
        lessons: [
          ["Course introduction", "课程导学", "04:30", true],
          ["Creating a project with Vite", "用 Vite 创建项目", "09:40"],
          ["JSX and components", "JSX 与组件", "15:12"],
        ],
      },
      {
        en: "Core skills",
        zh: "核心能力",
        lessons: [
          ["State and effects", "状态与副作用", "17:44"],
          ["Routes and pages", "路由与页面", "14:36"],
          ["Forms and validation", "表单与校验", "15:58"],
        ],
      },
      {
        en: "Shipping",
        zh: "上线",
        lessons: [
          ["Performance", "性能优化", "13:20"],
          ["Build and deploy", "打包与部署", "12:04"],
        ],
      },
    ],
  },
  {
    slug: "spoken-english-basics",
    category: "growth",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "Emma Li",
    usd: 1900,
    usdCompareAt: 2900,
    en: {
      title: "Spoken English Basics",
      subtitle: "Fifteen minutes a day to speak everyday and workplace English.",
      description: "Build confidence for daily situations and meetings, with a practice habit you can keep.",
      instructorTitle: "English teacher",
      outcomes: [
        "Introduce yourself naturally",
        "Handle everyday situations",
        "Phrases for meetings and email",
        "A daily practice habit",
      ],
    },
    zh: {
      title: "零基础英语口语",
      subtitle: "每天 15 分钟，开口说出日常和工作中的英语。",
      description: "在日常场景和会议中建立开口的信心，并养成能坚持的练习习惯。",
      instructorTitle: "英语教师",
      outcomes: ["自然地做自我介绍", "应对日常生活场景", "开会与邮件中的常用表达", "建立每天练习的习惯"],
    },
    chapters: [
      {
        en: "First words",
        zh: "开口第一步",
        lessons: [
          ["Course introduction", "课程导学", "03:20", true],
          ["Three keys to pronunciation", "发音的三个关键", "11:25", true],
          ["Introducing yourself", "自我介绍", "09:48"],
        ],
      },
      {
        en: "Everyday life",
        zh: "生活场景",
        lessons: [
          ["Ordering and shopping", "点餐与购物", "10:32"],
          ["Directions and travel", "问路与出行", "09:55"],
          ["Bookings and calls", "预约与电话", "10:18"],
        ],
      },
      {
        en: "At work",
        zh: "工作场景",
        lessons: [
          ["Speaking up in meetings", "会议中发言", "12:06"],
          ["Writing a good email", "写一封得体的邮件", "11:40"],
        ],
      },
    ],
  },
  {
    slug: "short-video-creation",
    category: "growth",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "Zhou Yu",
    usd: 2900,
    en: {
      title: "Short Video Creation",
      subtitle: "Script, shoot and edit on your phone, then grow your channel.",
      description: "Plan scripts with rhythm, shoot with good framing and light, edit with captions and music, and read your analytics.",
      instructorTitle: "AI application engineer",
      outcomes: [
        "Write scripts with rhythm",
        "Framing and light on a phone",
        "Editing, captions and music",
        "Positioning and analytics",
      ],
    },
    zh: {
      title: "短视频剪辑与运营",
      subtitle: "手机就能拍，学会脚本、剪辑和账号运营。",
      description: "写出有节奏的脚本，用好构图与光线，学会剪辑、字幕与配乐，并看懂后台数据。",
      instructorTitle: "AI 应用工程师",
      outcomes: ["写出有节奏的短视频脚本", "手机拍摄的构图与光线", "剪辑、字幕与配乐", "账号定位与数据复盘"],
    },
    chapters: [
      {
        en: "Planning",
        zh: "策划",
        lessons: [
          ["Course introduction", "课程导学", "03:44", true],
          ["Topics and scripts", "选题与脚本", "13:30"],
        ],
      },
      {
        en: "Shooting and editing",
        zh: "拍摄与剪辑",
        lessons: [
          ["Framing and light", "构图与光线", "12:48"],
          ["Editing rhythm", "剪辑节奏", "15:16"],
          ["Captions and music", "字幕与配乐", "11:02"],
        ],
      },
      {
        en: "Growing a channel",
        zh: "运营",
        lessons: [
          ["Positioning", "账号定位", "10:40"],
          ["Reading your analytics", "看懂后台数据", "12:22"],
        ],
      },
    ],
  },
  {
    slug: "personal-finance-101",
    category: "growth",
    level: "beginner",
    courseLanguage: "zh",
    instructorName: "Chen Mo",
    featured: true,
    usd: 0,
    en: {
      title: "Personal Finance 101",
      subtitle: "Budgeting, saving and investing basics. Free to learn.",
      description: "A simple, sustainable way to track spending, plan a monthly budget and understand risk before you invest.",
      instructorTitle: "Senior product manager",
      outcomes: [
        "A budgeting method you can keep",
        "Plan a monthly budget",
        "Understand saving and risk",
        "Read common investment products",
      ],
    },
    zh: {
      title: "个人理财第一课",
      subtitle: "记账、预算、储蓄与基础投资常识，免费学习。",
      description: "用简单、可坚持的方法记账，做出每月预算，并在投资前理解风险。",
      instructorTitle: "资深产品经理",
      outcomes: ["建立简单可坚持的记账方法", "做出每月预算", "理解储蓄与风险", "看懂常见理财产品"],
    },
    chapters: [
      {
        en: "Managing money",
        zh: "开始管理钱",
        lessons: [
          ["Course introduction", "课程导学", "03:10", true],
          ["Three accounts for your money", "用三个账户管理收支", "10:24", true],
          ["A monthly budget", "做一份月度预算", "11:30", true],
        ],
      },
      {
        en: "Money basics",
        zh: "理财常识",
        lessons: [
          ["Emergency funds", "应急资金", "09:12", true],
          ["Risk and return", "风险与收益", "12:44", true],
          ["Reading common products", "常见产品怎么看", "13:06", true],
        ],
      },
    ],
  },
];

/** Market prices derived from the USD price, rounded to whole units. Sample values only. */
export const marketRates: { market: string; currency: string; rate: number }[] = [
  { market: "INTL", currency: "USD", rate: 1 },
  { market: "US", currency: "USD", rate: 1 },
  { market: "HK", currency: "HKD", rate: 7.8 },
  { market: "SG", currency: "SGD", rate: 1.35 },
];
