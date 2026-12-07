-- Adds the course "Microsoft Copilot 办公实战" (slug m365-copilot-in-practice) with its 16 lessons,
-- each linked to its Cloudflare Stream video (Chinese captions are attached in Stream).
-- Skips itself when the course already exists. Price (USD 29), instructor and previews are
-- placeholders copied from "AI 素养课" until the instructor sets them.
DO $$
DECLARE
  v_course_id uuid;
  v_chapter_id uuid;
  v_lesson_id uuid;
  v_video_id uuid;
  v_product_id uuid;
  ch jsonb;
  ls jsonb;
  ci int := 0;
  li int;
BEGIN
  IF EXISTS (SELECT 1 FROM courses WHERE slug = 'm365-copilot-in-practice') THEN
    RETURN;
  END IF;

  INSERT INTO courses (slug, status, category, level, course_language, instructor_name, featured, published_at)
  VALUES ('m365-copilot-in-practice', 'published', 'ai', 'beginner', 'zh', '经本正一', true, now())
  RETURNING id INTO v_course_id;

  INSERT INTO course_translations (course_id, locale, title, subtitle, description, instructor_title, outcomes) VALUES
  (v_course_id, 'en', 'Microsoft Copilot at Work',
   'Put Microsoft 365 Copilot to work in Word, Excel, PowerPoint, Outlook and OneDrive.',
   'Start with where Copilot is heading and a tour of its interface. Then meet the built-in agents for images, research and analysis and build an agent of your own. Most of the course is hands-on: create and edit Word documents, analyse data with Copilot and the COPILOT function in Excel, build on-brand PowerPoint decks, and handle email and files in Outlook and OneDrive.',
   'Course instructor',
   ARRAY['Find your way around Microsoft 365 Copilot and its agents',
         'Write and revise Word documents and PowerPoint decks with Copilot',
         'Analyse spreadsheets with Copilot and the COPILOT function in Excel',
         'Save time on email and files with Copilot in Outlook and OneDrive']),
  (v_course_id, 'zh-CN', 'Microsoft Copilot 办公实战',
   '在 Word、Excel、PPT、Outlook 和 OneDrive 里用好 Microsoft 365 Copilot。',
   '先了解 Copilot 的未来布局和界面，再认识图片生成、研究助手、分析助手等智能体，并动手做一个自己的 Agent。课程的大部分时间是实操：用 Copilot 创建和修改 Word 文档，在 Excel 里用 Copilot 和 COPILOT 函数分析数据，用品牌套件做出统一风格的 PPT，再到 Outlook 和 OneDrive 里处理邮件和文件。',
   '课程讲师',
   ARRAY['熟悉 Microsoft 365 Copilot 的界面和各类智能体',
         '用 Copilot 写作和修改 Word 文档、制作 PPT',
         '在 Excel 中用 Copilot 和 COPILOT 函数分析数据',
         '在 Outlook 和 OneDrive 中用 Copilot 处理邮件和文件']);

  -- Chapters: [en, zh, lessons]; lessons: [en, zh, Stream video uid, seconds, isPreview]
  FOR ch IN SELECT * FROM jsonb_array_elements($json$[
 [
  "Introduction",
  "开场",
  [
   [
    "Course introduction",
    "课程介绍",
    "897e56157a0b2dfecd3759f4719af6cd",
    81,
    true
   ],
   [
    "Where Copilot is heading",
    "Copilot 未来布局",
    "5984f4a85e8bfd922b0ce230337a495e",
    201,
    true
   ],
   [
    "A tour of the Microsoft 365 Copilot interface",
    "M365 Copilot 界面概览",
    "3e3d17728311b4567a1ad25e9ab057e6",
    244,
    false
   ]
  ]
 ],
 [
  "Copilot agents",
  "Copilot 智能体",
  [
   [
    "Image generation",
    "图片生成",
    "bafb3fc1a1e4cbaf6b04b2c0c97f4575",
    262,
    false
   ],
   [
    "Researcher",
    "研究助手",
    "ea3bd42464457915c2966e7a9f9e33df",
    364,
    false
   ],
   [
    "Analyst",
    "分析助手",
    "66ac5c3d087d341b650fdec24f8ca0e4",
    150,
    false
   ],
   [
    "Custom agents",
    "自定义 Agent",
    "29e5283d25c37cbad3be1ee53d76cf1e",
    252,
    false
   ]
  ]
 ],
 [
  "Copilot in Microsoft 365 apps",
  "Office 中的 Copilot",
  [
   [
    "Create Word documents with Copilot",
    "用 Copilot 创建 Word 文档",
    "930f2cce847f0ecad6ab415fef26742e",
    249,
    false
   ],
   [
    "Edit Word documents with Copilot",
    "用 Copilot 修改 Word 文档",
    "aaac55e217724548a13e025845750ead",
    198,
    false
   ],
   [
    "Copilot and the COPILOT function in Excel",
    "Excel 中的 Copilot 与 COPILOT 函数",
    "725bfe6308a92282e03e5585268543c9",
    366,
    false
   ],
   [
    "Advanced Copilot in Excel",
    "Copilot 在 Excel 中的进阶用法",
    "af21d49a617709674d0440386d869806",
    264,
    false
   ],
   [
    "Create and edit PowerPoint decks with Copilot",
    "用 Copilot 创建和修改 PPT",
    "911dc82c3ad6eefd6f1c6379bdeb0101",
    258,
    false
   ],
   [
    "Build decks with a brand kit",
    "使用品牌套件制作 PPT",
    "a49fd543283308706006422509a22b75",
    298,
    false
   ],
   [
    "Copilot in Outlook",
    "Copilot 在 Outlook 中的使用",
    "9f4167e2049ee4de1196cbbb168b9cb4",
    356,
    false
   ],
   [
    "Copilot in OneDrive",
    "Copilot 在 OneDrive 中的使用",
    "cff375186250742d7c76f80e9e02b200",
    218,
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
    "5b0700585105249581bd48fabb761353",
    42,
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

  INSERT INTO products (type) VALUES ('course') RETURNING id INTO v_product_id;
  INSERT INTO product_items (product_id, course_id) VALUES (v_product_id, v_course_id);
  -- Same placeholder price as "AI 素养课".
  INSERT INTO prices (product_id, market, currency, amount_minor) VALUES
    (v_product_id, 'INTL', 'USD', 2900),
    (v_product_id, 'US', 'USD', 2900),
    (v_product_id, 'HK', 'HKD', 22600),
    (v_product_id, 'SG', 'SGD', 3900);
END $$;
