-- Adds the course "Codex 基础知识" (slug codex-basics) with its 24 lessons,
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
  IF EXISTS (SELECT 1 FROM courses WHERE slug = 'codex-basics') THEN
    RETURN;
  END IF;

  INSERT INTO courses (slug, status, category, level, course_language, instructor_name, featured, published_at)
  VALUES ('codex-basics', 'published', 'ai', 'beginner', 'zh', '经本正一', true, now())
  RETURNING id INTO v_course_id;

  INSERT INTO course_translations (course_id, locale, title, subtitle, description, instructor_title, outcomes) VALUES
  (v_course_id, 'en', 'Codex Fundamentals',
   'Hand tasks to Codex and let it turn ideas into websites, videos, slides and more.',
   'Where ChatGPT gives you answers, Codex takes on the task and produces the result: a website, an animation, an editable slide deck. Starting from sign-up and the three modes, the course covers folders, projects and sites; plugins, Skills and scheduled tasks; letting Codex operate the computer and browser you authorise, including remotely from your phone; and finally vibe-coding a personal workspace, publishing it as a site with a custom domain.',
   'Course instructor',
   ARRAY['Get to know Codex modes, models and the basics',
         'Organise work with folders, projects and sites',
         'Get office work done with plugins, Skills and scheduled tasks',
         'Let Codex operate your computer and browser, even from your phone',
         'Vibe-code and publish a personal workspace']),
  (v_course_id, 'zh-CN', 'Codex 基础知识',
   '把任务交给 Codex，让它直接动手，把想法做成网站、视频、PPT 等成果。',
   '过去问 ChatGPT 得到的是答案，现在把任务交给 Codex，它会直接动手把想法做成成果，比如网站、动画、可编辑的 PPT。课程从注册和三种模式讲起，依次介绍文件夹、项目与站点，插件、Skill 和定时任务，让 Codex 操控你授权的电脑和浏览器、用手机远程遥控，最后带你用 Vibe Coding 做一个个人工作台，发布到站点并配上自定义域名。',
   '课程讲师',
   ARRAY['熟悉 Codex 的模式、模型和基本用法',
         '用文件夹、项目和站点组织工作',
         '用插件、Skill 和定时任务完成办公任务',
         '让 Codex 操控电脑和浏览器，并用手机远程控制',
         '用 Vibe Coding 做出并发布自己的个人工作台']);

  -- Chapters: [en, zh, lessons]; lessons: [en, zh, Stream video uid, seconds, isPreview]
  FOR ch IN SELECT * FROM jsonb_array_elements($json$[
 [
  "Welcome",
  "欢迎",
  [
   [
    "Course introduction",
    "课程介绍",
    "f3ed673850d30291c14c6d2dca448d04",
    50,
    true
   ]
  ]
 ],
 [
  "Getting started",
  "快速上手",
  [
   [
    "Sign-up, plans and the three modes",
    "注册、订阅与三种模式",
    "c208384799109e0b175945362005c5c6",
    156,
    true
   ],
   [
    "Chat, models and voice input",
    "聊天、模型与语音输入",
    "bd825d3162e148bbe21e9a3a8e4d4162",
    328,
    false
   ]
  ]
 ],
 [
  "Folders, projects and sites",
  "文件夹、项目与站点",
  [
   [
    "Folders and permissions",
    "文件夹与权限",
    "04a009aeda308f1c99fcea19b520bd50",
    219,
    false
   ],
   [
    "Projects and sites",
    "项目与站点",
    "5e99e82ebf87da6396b28ebaa592793a",
    283,
    false
   ],
   [
    "Projects versus folders",
    "项目和文件夹的区别",
    "dd0a8524378dfaeebb9de0e7d54330f1",
    268,
    false
   ]
  ]
 ],
 [
  "Plugins, scheduled tasks and office work",
  "插件、定时任务与办公实战",
  [
   [
    "Make a video with the Remotion plugin",
    "用 Remotion 插件制作视频",
    "07139d42907fd020f6cc30ce614745c0",
    155,
    false
   ],
   [
    "Plugins, apps and Skills",
    "插件、应用与 Skill",
    "1eca697456d8b911cca1861eaaa397f6",
    207,
    false
   ],
   [
    "Scheduled tasks",
    "定时任务",
    "0fcc8ed06f9a6b7b8ceaf07d47dd3e03",
    209,
    false
   ],
   [
    "Video covers with ChatGPT and Canva",
    "ChatGPT x Canva 制作视频封面",
    "5e81144551b80c73c6e7039348cc657d",
    118,
    false
   ],
   [
    "Turn images into editable slides",
    "将图片转换为可编辑的 PPT",
    "a8d15f29ca120fb39f273464d3e017ac",
    167,
    false
   ]
  ]
 ],
 [
  "Computer, browser and remote control",
  "操控电脑、浏览器与远程",
  [
   [
    "Using the computer",
    "使用电脑",
    "02f177f54e20359a695d0ad6e0cc7264",
    159,
    false
   ],
   [
    "Using Chrome",
    "使用 Chrome 浏览器",
    "920b070119ad3ca611ee5648a29f965e",
    200,
    false
   ],
   [
    "Using the built-in browser",
    "使用内置浏览器",
    "adc47c5b277bb78d66445f4d189b3036",
    161,
    false
   ],
   [
    "Remote control from your phone",
    "手机远程控制",
    "5261ca0434d72be77d5724f993527a46",
    108,
    false
   ]
  ]
 ],
 [
  "More with Skills",
  "Skill 进阶",
  [
   [
    "Install Skills",
    "安装 Skill",
    "0bebc6ed9e1b88df68f159879aca1094",
    243,
    false
   ],
   [
    "Create, customise and record Skills",
    "创建、自定义、录制 Skill",
    "74d1410000ace98a3ebe5370ce7530a7",
    301,
    false
   ]
  ]
 ],
 [
  "Project: a vibe-coded personal workspace",
  "实战：Vibe Coding 个人工作台",
  [
   [
    "A vibe-coded personal workspace",
    "Vibe Coding 个人工作台",
    "deb31ce118792939c7dfab48ff5b4caf",
    282,
    false
   ],
   [
    "Publish to a site",
    "发布到站点",
    "13a7997c5157728749a7ab06fb2d8b21",
    240,
    false
   ],
   [
    "Change the project",
    "修改项目",
    "3ea69a925d83209091b41a8fb5a15114",
    167,
    false
   ],
   [
    "Version control with Git",
    "Git 版本控制",
    "1df391876584b29fb20cd5d540ae16b5",
    150,
    false
   ],
   [
    "AGENTS.md",
    "AGENTS.md",
    "8b6d6ed4f9f82e4fc4395c2a3a2d9fe9",
    144,
    false
   ],
   [
    "Custom domains",
    "自定义域名",
    "2eb78475cac688ed777dc7223154a5de",
    78,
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
    "9996689a39e2884718e59f4e9765064a",
    74,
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
