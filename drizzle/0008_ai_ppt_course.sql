-- Adds the course "用 AI 高效制作 PPT" (slug ai-presentations) with its 14 lessons,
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
  IF EXISTS (SELECT 1 FROM courses WHERE slug = 'ai-presentations') THEN
    RETURN;
  END IF;

  INSERT INTO courses (slug, status, category, level, course_language, instructor_name, featured, published_at)
  VALUES ('ai-presentations', 'published', 'ai', 'beginner', 'zh', '经本正一', true, now())
  RETURNING id INTO v_course_id;

  INSERT INTO course_translations (course_id, locale, title, subtitle, description, instructor_title, outcomes) VALUES
  (v_course_id, 'en', 'Make Presentations Faster with AI',
   'Build the same deck in Gemini, Claude, ChatGPT, Microsoft 365 Copilot, Gamma and iFlytek Zhiwen.',
   'Taught by a Microsoft PowerPoint MVP. Using one set of source material, you build the same deck in Google Gemini (Notebook, Gemini, Google Slides), Claude (Cowork, Skills, Claude Design), ChatGPT, Microsoft 365 Copilot, Gamma and iFlytek Zhiwen, and compare layout stability, imagery, editable PPTX export and how well each follows brand guidelines. The thread throughout: one document plus one prompt gives you a deck, with the real-world problems you will hit along the way.',
   'Course instructor',
   ARRAY['Turn one document and one prompt into a deck',
         'Compare the strengths and limits of each AI tool for slides',
         'Produce editable, on-brand PowerPoint decks',
         'Choose the right tool for your own work']),
  (v_course_id, 'zh-CN', '用 AI 高效制作 PPT',
   '用同一份素材，在 Gemini、Claude、ChatGPT、M365 Copilot、Gamma 和讯飞智文里各做一遍 PPT。',
   '讲师经本正一是微软 PowerPoint MVP。课程用同一份素材，在 Google Gemini（Notebook、Gemini、Google Slides）、Claude（Cowork、Skill、Claude Design）、ChatGPT、M365 Copilot，以及 Gamma、讯飞智文里各做一遍 PPT，横向比较排版是否稳定、配图效果、能否导出可编辑的 PPTX、能否遵守公司品牌规范。主线是「一份文档 + 一段提示词」做出 PPT，也讲实战中会遇到的问题。',
   '课程讲师',
   ARRAY['用「一份文档 + 一段提示词」快速做出 PPT',
         '比较各家 AI 工具做 PPT 的长处和短板',
         '做出符合公司品牌规范、可编辑的 PPT',
         '根据自己的场景选对工具']);

  -- Chapters: [en, zh, lessons]; lessons: [en, zh, Stream video uid, seconds, isPreview]
  FOR ch IN SELECT * FROM jsonb_array_elements($json$[
 [
  "Introduction",
  "开场",
  [
   [
    "Course introduction",
    "课程介绍",
    "a70184ed6b3d59c8c4e2ca18356c4225",
    64,
    true
   ]
  ]
 ],
 [
  "Google Gemini",
  "Google Gemini",
  [
   [
    "Gemini Notebook",
    "Gemini Notebook",
    "b09cbe3d025743184b65167f2229a1e8",
    349,
    true
   ],
   [
    "Quick decks with Gemini",
    "Gemini 快速制作 PPT",
    "ad220face90833ab4df2b7598f371794",
    436,
    false
   ],
   [
    "Gemini in Google Slides",
    "在 Google Slides 使用 Gemini 制作 PPT",
    "06fe2fe6f4692dda92ea760105404ecd",
    274,
    false
   ]
  ]
 ],
 [
  "Claude",
  "Claude",
  [
   [
    "Decks with Claude Cowork",
    "Claude Cowork 制作 PPT",
    "571b0361c8f16c7c5c142e812226706f",
    260,
    false
   ],
   [
    "On-brand decks with a Skill",
    "用 Skill 制作品牌化 PPT",
    "78ff2c31e2952dadf88aa17c4b8b1bb7",
    294,
    false
   ],
   [
    "On-brand decks with Claude Design",
    "用 Claude Design 制作品牌化 PPT",
    "b3f21021fb3b76e6b56f0165c1982bc8",
    235,
    false
   ]
  ]
 ],
 [
  "ChatGPT",
  "ChatGPT",
  [
   [
    "A one-slide deck with ChatGPT",
    "用 ChatGPT 制作一页 PPT",
    "e634230ba7e1238b1755b066f4db6cd2",
    306,
    false
   ],
   [
    "A full deck with ChatGPT",
    "用 ChatGPT 制作一套 PPT",
    "170014c4c8baefda5c2fa2896de83dd2",
    589,
    false
   ]
  ]
 ],
 [
  "Microsoft 365 Copilot",
  "M365 Copilot",
  [
   [
    "Decks with Microsoft 365 Copilot",
    "M365 Copilot 制作 PPT",
    "193bdacab997740381104fbd38e35bd7",
    194,
    false
   ],
   [
    "On-brand decks with Microsoft 365 Copilot",
    "M365 Copilot 制作品牌化 PPT",
    "be5d9accd1e1ddd69d940a1ff257187e",
    366,
    false
   ]
  ]
 ],
 [
  "More AI tools",
  "更多 AI 工具",
  [
   [
    "Decks with Gamma",
    "Gamma AI 制作 PPT",
    "d0202e4d68a33b9f9ee6607271284af8",
    501,
    false
   ],
   [
    "Decks with iFlytek Zhiwen",
    "讯飞智文制作 PPT",
    "75aeca86b78e44a54de2c31a47fa8dcd",
    252,
    false
   ]
  ]
 ],
 [
  "Conclusion",
  "结语",
  [
   [
    "Next steps",
    "下一步",
    "5ce987cb4980543b4d8e9db325d58511",
    38,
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
