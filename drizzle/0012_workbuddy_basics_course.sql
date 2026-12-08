-- Adds the course "WorkBuddy 基础知识" (slug workbuddy-basics) with its 22 lessons,
-- each linked to its Cloudflare Stream video (Chinese captions are attached in Stream).
-- Skips itself when the course already exists. Courses are unlocked by the membership
-- subscription, so no per-course product or price is created. Instructor is a placeholder.
DO $$
DECLARE
  v_course_id uuid;
  v_chapter_id uuid;
  v_lesson_id uuid;
  v_video_id uuid;
  ch jsonb;
  ls jsonb;
  ci int := 0;
  li int;
BEGIN
  IF EXISTS (SELECT 1 FROM courses WHERE slug = 'workbuddy-basics') THEN
    RETURN;
  END IF;

  INSERT INTO courses (slug, status, category, level, course_language, instructor_name, featured, published_at)
  VALUES ('workbuddy-basics', 'published', 'ai', 'beginner', 'zh', '经本正一', true, now())
  RETURNING id INTO v_course_id;

  INSERT INTO course_translations (course_id, locale, title, subtitle, description, instructor_title, outcomes) VALUES
  (v_course_id, 'en', 'WorkBuddy Fundamentals',
   'Turn Tencent WorkBuddy into a dependable colleague that plans, works with your files and delivers results.',
   'Asking AI used to get you advice, and the rest of the work was still yours. WorkBuddy, an AI agent from Tencent, plans the steps itself, works with the files on your computer and delivers results you can check: proposals, data analysis, presentation decks. Starting from download, sign-in, models and tasks, the course covers workspaces and scheduled tasks; connectors, skills, experts and expert teams; the assistant and mobile remote control; and hands-on office work: documents, spreadsheets, the agent mailbox, browser control and project collaboration.',
   'Course instructor',
   ARRAY['Install WorkBuddy, create tasks and review what it produces',
         'Organise daily work with workspaces and scheduled tasks',
         'Extend it with connectors, skills, experts and expert teams',
         'Keep it working remotely from your phone',
         'Get documents, spreadsheets and email done with WorkBuddy']),
  (v_course_id, 'zh-CN', 'WorkBuddy 基础知识',
   '把腾讯 WorkBuddy 变成靠谱的同事：自己规划步骤、操作文件，交付可验收的成果。',
   '以前问 AI 只能拿到建议，剩下的活还得自己做。WorkBuddy 是腾讯出品的全场景 AI Agent 工具，能像同事一样自己规划步骤、操作电脑里的文件，交付方案、数据分析、汇报 PPT 等可验收的成果。课程从下载登录、模型和任务讲起，依次介绍工作空间与定时任务，连接器、技能、专家和专家团，助理与手机远程，再到写文档、编辑表格、Agent 邮箱、操控浏览器和项目协作等办公实战。',
   '课程讲师',
   ARRAY['安装登录 WorkBuddy，创建任务并查看产物',
         '用工作空间和定时任务组织日常工作',
         '用连接器、技能、专家和专家团扩展能力',
         '在手机上远程让 WorkBuddy 继续干活',
         '用 WorkBuddy 完成文档、表格、邮件等办公任务']);

  -- Chapters: [en, zh, lessons]; lessons: [en, zh, Stream video uid, seconds, isPreview]
  FOR ch IN SELECT * FROM jsonb_array_elements($json$[
 [
  "Introduction",
  "介绍",
  [
   [
    "Course introduction",
    "课程介绍",
    "f199d5a6cee4259b9f248c53527a819a",
    57,
    true
   ]
  ]
 ],
 [
  "Getting started",
  "入门",
  [
   [
    "Download, sign-in and pricing",
    "下载、登录与定价",
    "1c7a9b771e6b78cd49a88670f775f051",
    133,
    true
   ],
   [
    "Meet WorkBuddy",
    "认识 WorkBuddy",
    "814202b3ef0e3260465e5954b1d2e3d5",
    160,
    false
   ],
   [
    "Models",
    "模型",
    "cd1280b1d68721447346feaa3d689053",
    243,
    false
   ],
   [
    "Tasks",
    "任务",
    "44f3b63cde13d3cb8276d5109e3e7058",
    231,
    false
   ]
  ]
 ],
 [
  "Workspaces",
  "工作空间",
  [
   [
    "Use a local folder as a workspace",
    "设置本地文件夹为空间",
    "ea9c8404e0a2a6924af32852e7d0c0e3",
    230,
    false
   ],
   [
    "Run several tasks in a workspace",
    "在工作空间完成多任务",
    "4ef03204629279249bda66fe34bcc278",
    296,
    false
   ],
   [
    "Create a workspace",
    "新建工作空间",
    "4fdd2baf6b6c27e33ce2df382100e990",
    299,
    false
   ],
   [
    "Scheduled tasks",
    "定时任务",
    "03034a6c733f155c82b59f792e1855a2",
    201,
    false
   ]
  ]
 ],
 [
  "Extending WorkBuddy",
  "扩展能力",
  [
   [
    "Connectors",
    "连接器",
    "da15e507c379cc283f70ed860ce094cf",
    174,
    false
   ],
   [
    "Skills",
    "技能",
    "a59b56d94c239f16df8018687dafb630",
    371,
    false
   ],
   [
    "Experts",
    "专家",
    "f22d9879833af0d1e16f9fec8dd38f3e",
    318,
    false
   ],
   [
    "Expert teams",
    "专家团",
    "667fb10d33869662f8b11024316ea4a6",
    236,
    false
   ],
   [
    "Buddy apps",
    "Buddy 应用",
    "ecb849f47defa06ee09a5e47aae820cb",
    154,
    false
   ]
  ]
 ],
 [
  "Assistant and mobile",
  "助理与移动端",
  [
   [
    "The assistant (OpenClaw)",
    "助理（OpenClaw 功能）",
    "648ba869a45c9128d4eab448a81a7927",
    182,
    false
   ],
   [
    "Mini program and mobile app",
    "小程序与移动 App",
    "d22239580ec182cdb4b53e0b80b71c6d",
    222,
    false
   ]
  ]
 ],
 [
  "WorkBuddy at work",
  "办公实战",
  [
   [
    "Agent mailbox",
    "Agent 邮箱",
    "b01040f99f72f345285cfcf78c5041fa",
    144,
    false
   ],
   [
    "Control the browser",
    "操控浏览器",
    "aa4115331018226bc611d87a4e13b069",
    129,
    false
   ],
   [
    "Write documents with WorkBuddy",
    "WorkBuddy 编写文档",
    "6ef0e4f0dbc3783152030596d36109b6",
    170,
    false
   ],
   [
    "Edit spreadsheets with WorkBuddy",
    "WorkBuddy 编辑表格",
    "d97ce50b17dfcc39f6d6c97b29c2bc2a",
    452,
    false
   ],
   [
    "Collaborate with projects",
    "用项目协作",
    "7baeb14c7f766c7f2f53f9873e61ddb5",
    189,
    false
   ]
  ]
 ],
 [
  "Next steps",
  "下一步",
  [
   [
    "Next steps",
    "下一步",
    "797274c12e7f34b4c6890f3d4021eaac",
    33,
    false
   ]
  ]
 ]
]$json$::jsonb)
  LOOP
    INSERT INTO chapters (course_id, position) VALUES (v_course_id, ci) RETURNING id INTO v_chapter_id;
    INSERT INTO chapter_translations (chapter_id, locale, title) VALUES
      (v_chapter_id, 'en', ch->>0), (v_chapter_id, 'zh-CN', ch->>1);
    li := 0;
    FOR ls IN SELECT * FROM jsonb_array_elements(ch->2) LOOP
      INSERT INTO video_assets (provider, provider_asset_id, duration_seconds)
      VALUES ('cloudflare-stream', ls->>2, (ls->>3)::int)
      ON CONFLICT (provider, provider_asset_id) DO UPDATE SET duration_seconds = EXCLUDED.duration_seconds
      RETURNING id INTO v_video_id;
      INSERT INTO lessons (chapter_id, position, duration_seconds, is_preview, video_asset_id)
      VALUES (v_chapter_id, li, (ls->>3)::int, (ls->>4)::boolean, v_video_id) RETURNING id INTO v_lesson_id;
      INSERT INTO lesson_translations (lesson_id, locale, title) VALUES
        (v_lesson_id, 'en', ls->>0), (v_lesson_id, 'zh-CN', ls->>1);
      li := li + 1;
    END LOOP;
    ci := ci + 1;
  END LOOP;
END $$;
