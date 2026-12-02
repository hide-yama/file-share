-- 005: Storage の残存ポリシー整理
-- 004 適用後も anon が project-files の一覧取得・ダウンロードを行えたため、
-- 名前に依存せず project-files に関わる storage.objects のポリシーを全削除し、
-- ブラウザ直接アップロードに必要な INSERT のみ再作成する。

-- (任意) 実行前に現状確認:
-- SELECT policyname, cmd, roles, qual, with_check FROM pg_policies
-- WHERE schemaname = 'storage' AND tablename = 'objects';

BEGIN;

DO $$
DECLARE pol record;
BEGIN
  FOR pol IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND (coalesce(qual, '') || coalesce(with_check, '')) LIKE '%project-files%'
  LOOP
    EXECUTE format('DROP POLICY %I ON storage.objects', pol.policyname);
  END LOOP;
END $$;

-- ブラウザからの直接アップロード用（新規作成のみ。閲覧・上書き・削除は不可）
CREATE POLICY "project-files anon upload only" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'project-files');

COMMIT;

-- 確認: 残っているポリシーが上記 INSERT のみであること
SELECT policyname, cmd, roles FROM pg_policies
WHERE schemaname = 'storage' AND tablename = 'objects';
