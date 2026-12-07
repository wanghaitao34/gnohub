-- Links the lessons of "AI 素养课" (ai-literacy) to their Cloudflare Stream videos and sets
-- each lesson's duration to the real video length. Rows: (chapter position, lesson position,
-- Stream video uid, seconds). Skips itself where the course does not exist (e.g. a fresh database
-- before seeding); safe to run more than once.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM courses WHERE slug = 'ai-literacy') THEN
    RETURN;
  END IF;

  CREATE TEMP TABLE ai_literacy_videos (chapter int, lesson int, uid text, seconds int) ON COMMIT DROP;
  INSERT INTO ai_literacy_videos VALUES
    (0, 0, '86f74dc4f2958e707f3df2c917e2a113', 109),
    (1, 0, '109a6a9094ed76eb14bbd8cd0cd1c5c9', 284),
    (1, 1, 'cf76ef585a8052438ed1135676446abf', 186),
    (1, 2, '7dae5a14bf7e9140fa48236da00849b4', 226),
    (1, 3, '411bcda063fb0d9656449a01e5dd026d', 249),
    (1, 4, '4f135ca17b7156e7fb91a86d2aa79b5c', 275),
    (2, 0, 'decbd398f2da6496552b554ee8d524f1', 249),
    (2, 1, '4316eaba5421ab4b88421fb2778ef576', 227),
    (2, 2, 'dab9dac28144d897f890e21f916a9565', 294),
    (2, 3, '3efbeade2a81c29fbf11d4bfb61866a5', 227),
    (2, 4, '0398b928d993b5dba8547d54c0413b69', 209),
    (3, 0, '9429847229d7a4ff2ad37b1c491102ac', 174),
    (3, 1, 'd1ca844ef49abe097d3c31d8e45cd829', 241),
    (3, 2, '9071f6df614466bdc85170a257a117d3', 235),
    (3, 3, '064c9d02f48be35366d1ef9a1bdac1b1', 222),
    (3, 4, '08a7485ab376cc86ef5008525dd2937d', 309),
    (4, 0, '352483e2a7deac6d9905d6972c5ab2a7', 53);

  INSERT INTO video_assets (provider, provider_asset_id, duration_seconds)
  SELECT 'cloudflare-stream', uid, seconds FROM ai_literacy_videos
  ON CONFLICT (provider, provider_asset_id) DO NOTHING;

  UPDATE lessons l
  SET video_asset_id = va.id, duration_seconds = v.seconds, updated_at = now()
  FROM ai_literacy_videos v
  JOIN video_assets va ON va.provider = 'cloudflare-stream' AND va.provider_asset_id = v.uid
  JOIN chapters ch ON ch.position = v.chapter
  JOIN courses c ON c.id = ch.course_id AND c.slug = 'ai-literacy'
  WHERE l.chapter_id = ch.id AND l.position = v.lesson;
END $$;
