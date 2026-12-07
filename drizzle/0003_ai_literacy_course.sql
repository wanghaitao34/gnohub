-- Adds the real course "AI 素养课" (slug ai-literacy) to databases that already exist.
-- The same course is in scripts/seed-data.mts for development; the seed replaces the whole
-- catalog, so this migration skips itself when the course is already there.
-- Price is a placeholder (USD 29) until the instructor sets it.
DO $$
DECLARE
  v_course_id uuid;
  v_chapter_id uuid;
  v_lesson_id uuid;
  v_product_id uuid;
  ch jsonb;
  ls jsonb;
  ci int := 0;
  li int;
BEGIN
  IF EXISTS (SELECT 1 FROM courses WHERE slug = 'ai-literacy') THEN
    RETURN;
  END IF;

  INSERT INTO courses (slug, status, category, level, course_language, instructor_name, featured, published_at)
  VALUES ('ai-literacy', 'published', 'ai', 'beginner', 'zh', '经本正一', true, now())
  RETURNING id INTO v_course_id;

  INSERT INTO course_translations (course_id, locale, title, subtitle, description, instructor_title, outcomes) VALUES
  (v_course_id, 'en', 'AI Literacy',
   'Understand AI, put AI agents to work, and find your place in the future of work.',
   'Start from AGI, generative AI and large language models to see how AI works and why intelligence keeps getting cheaper. Then learn how AI agents extend their abilities with connectors, skills and projects, try vibe coding yourself, and think through how AI will change work and what people should get good at.',
   'Course instructor',
   ARRAY['Explain AGI, generative AI and large language models in plain words',
         'Understand how AI agents use connectors (MCP), skills and projects',
         'Build small tools with AI through vibe coding',
         'Judge which parts of your work AI changes, and where human judgment matters']),
  (v_course_id, 'zh-CN', 'AI 素养课',
   '看懂 AI，用好 AI 智能体，想清楚 AI 时代人的位置。',
   '从 AGI、生成式 AI 和大语言模型这些基本概念出发，了解 AI 的工作原理，以及智能的成本为什么在不断下降。接着认识能完成复杂任务的 AI 智能体，学会用连接器、技能和项目来拓展它的能力，亲手尝试氛围编程，最后一起探讨 AI 将如何改变未来的工作，以及人应该擅长什么。',
   '课程讲师',
   ARRAY['用自己的话讲清 AGI、生成式 AI 和大语言模型',
         '理解 AI 智能体如何借助连接器（MCP）、技能和项目完成任务',
         '用氛围编程让 AI 帮你做出小工具',
         '判断 AI 会改变工作的哪些部分，以及人的判断力用在哪里']);

  -- Chapters: [en, zh, lessons]; lessons: [en, zh, seconds, isPreview]
  FOR ch IN SELECT * FROM jsonb_array_elements($json$[
    ["Introduction", "开场", [
      ["Course introduction", "课程介绍", 109, true]]],
    ["AI fundamentals", "AI 基本概念", [
      ["What is artificial general intelligence (AGI)", "什么是通用人工智能 AGI", 284, true],
      ["The five levels toward AGI", "AGI 五级阶梯", 186, false],
      ["Generative AI", "生成式人工智能", 226, false],
      ["What is a large language model", "什么是大语言模型", 251, false],
      ["Intelligence as cheap as electricity", "智能像电一样便宜", 275, false]]],
    ["AI agents", "AI 智能体", [
      ["From chat to agents", "从对话到智能体", 249, false],
      ["MCP and connectors", "MCP和连接器", 227, false],
      ["Skills", "Skill 技能", 294, false],
      ["Projects and the context window", "项目与上下文窗口", 227, false],
      ["Meet AGENTS.md", "认识 AGENTS.md", 209, false]]],
    ["Practice and the future of work", "实践与未来工作", [
      ["Markdown, HTML and Three.js", "Markdown、HTML和Three.js", 174, false],
      ["Vibe coding", "氛围编程", 241, false],
      ["Is my job still safe?", "我的工作还安全吗？", 235, false],
      ["People should be good at judgment", "人要擅长判断", 222, false],
      ["Common AI tools", "常用的 AI 工具", 310, false]]],
    ["Conclusion", "结语", [
      ["Next steps", "下一步", 53, false]]]
  ]$json$::jsonb)
  LOOP
    INSERT INTO chapters (course_id, position) VALUES (v_course_id, ci) RETURNING id INTO v_chapter_id;
    INSERT INTO chapter_translations (chapter_id, locale, title) VALUES
      (v_chapter_id, 'en', ch->>0), (v_chapter_id, 'zh-CN', ch->>1);
    li := 0;
    FOR ls IN SELECT * FROM jsonb_array_elements(ch->2) LOOP
      INSERT INTO lessons (chapter_id, position, duration_seconds, is_preview)
      VALUES (v_chapter_id, li, (ls->>2)::int, (ls->>3)::boolean) RETURNING id INTO v_lesson_id;
      INSERT INTO lesson_translations (lesson_id, locale, title) VALUES
        (v_lesson_id, 'en', ls->>0), (v_lesson_id, 'zh-CN', ls->>1);
      li := li + 1;
    END LOOP;
    ci := ci + 1;
  END LOOP;

  INSERT INTO products (type) VALUES ('course') RETURNING id INTO v_product_id;
  INSERT INTO product_items (product_id, course_id) VALUES (v_product_id, v_course_id);
  -- Same conversion as the seed: USD 29 at the seed's market rates, rounded to whole units.
  INSERT INTO prices (product_id, market, currency, amount_minor) VALUES
    (v_product_id, 'INTL', 'USD', 2900),
    (v_product_id, 'US', 'USD', 2900),
    (v_product_id, 'HK', 'HKD', 22600),
    (v_product_id, 'SG', 'SGD', 3900);
END $$;
