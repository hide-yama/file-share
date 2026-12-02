-- 004: セキュリティ強化（Supabase Security Advisor 指摘対応 2026-12）
--   - rls_disabled_in_public
--   - sensitive_columns_exposed (projects.password など)
--
-- 方針:
--   projects / files / access_logs はサーバー側 API が Service Role Key
--   (supabaseAdmin) からのみ操作する。Service Role は RLS をバイパスするため、
--   anon / authenticated 向けのポリシーは一切作らない ＝ 匿名アクセスは全拒否。
--   text_rooms はブラウザから anon キーで使うため RLS を有効化した上で現行動作を維持。
--   Storage はブラウザからのアップロード(INSERT)のみ許可し、
--   ダウンロードは API の署名付きURL、削除は API (service role) に限定する。

BEGIN;

-- 1. 機密テーブル: RLS 有効化 + 既存ポリシー(USING (true) 等)をすべて削除
ALTER TABLE public.projects    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.access_logs ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname, tablename FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('projects', 'files', 'access_logs')
  LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', pol.policyname, pol.tablename);
  END LOOP;
END $$;

-- 念のため権限レベルでも anon / authenticated から剥奪（二重の防御）
REVOKE ALL ON public.projects, public.files, public.access_logs FROM anon, authenticated;

-- 2. text_rooms: RLS を確実に有効化（ポリシーは 002 の内容を維持）
ALTER TABLE public.text_rooms ENABLE ROW LEVEL SECURITY;

-- 3. Storage: バケットを非公開化し、公開の閲覧・削除を廃止
UPDATE storage.buckets SET public = false WHERE id = 'project-files';

DROP POLICY IF EXISTS "Public download access" ON storage.objects;
DROP POLICY IF EXISTS "Public delete access"   ON storage.objects;
DROP POLICY IF EXISTS "Allow public downloads" ON storage.objects;
DROP POLICY IF EXISTS "Allow public deletes"   ON storage.objects;
-- アップロード(INSERT)ポリシーはブラウザからの直接アップロードに必要なので残す

COMMIT;

-- 確認用: public スキーマで RLS が無効なテーブルが残っていないか
-- SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname = 'public';
