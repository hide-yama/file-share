-- 006: 共有コード方式・テキストルームの非公開化と1時間自動消去・Storage の anon 書き込み廃止
-- ※ アプリの新バージョンをデプロイする「前」に実行すること（旧バージョンでも動作は継続する）

BEGIN;

-- 1. 共有コード（16文字）のハッシュを保存する列。新方式のプロジェクトは password を持たない
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS access_code_hash TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_access_code_hash
  ON public.projects(access_code_hash) WHERE access_code_hash IS NOT NULL;
ALTER TABLE public.projects ALTER COLUMN password DROP NOT NULL;

-- 2. text_rooms: ブラウザからの直接アクセスを禁止（サーバーAPI経由のみ）
DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'text_rooms'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.text_rooms', pol.policyname);
  END LOOP;
END $$;
ALTER TABLE public.text_rooms ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.text_rooms FROM anon, authenticated;

-- リアルタイム配信は未使用なので外す（中身が配信経由で漏れないように）
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'text_rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime DROP TABLE public.text_rooms;
  END IF;
END $$;

-- 今残っている古い内容をすぐ消去
UPDATE public.text_rooms SET content = ''
WHERE content <> '' AND updated_at < NOW() - INTERVAL '1 hour';

-- 3. Storage: ブラウザ(anon)からの直接アップロードも廃止（署名付きアップロードURLに移行）
--    → project-files に対する anon / authenticated のポリシーはゼロになる
DROP POLICY IF EXISTS "project-files anon upload only" ON storage.objects;

COMMIT;

-- 4. 10分ごとに「最後の更新から1時間を過ぎたテキスト」を消去、期限切れルームを削除
--    （アプリ側でも読み出し時に消去しているので二重の保証）
CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.schedule(
  'clear-expired-text-rooms',
  '*/10 * * * *',
  $$
    UPDATE public.text_rooms SET content = ''
      WHERE content <> '' AND updated_at < NOW() - INTERVAL '1 hour';
    DELETE FROM public.text_rooms WHERE expires_at < NOW();
  $$
);

-- 確認用
-- SELECT jobname, schedule, active FROM cron.job;
-- SELECT policyname, tablename FROM pg_policies WHERE schemaname IN ('public', 'storage');
