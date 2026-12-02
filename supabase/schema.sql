-- データベース初期化スクリプト

-- プロジェクトテーブル
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  password TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  total_size BIGINT DEFAULT 0,
  is_deleted BOOLEAN DEFAULT FALSE
);

-- ファイルテーブル
CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  size BIGINT NOT NULL,
  type TEXT,
  storage_path TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- アクセスログテーブル
CREATE TABLE IF NOT EXISTS access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  accessed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  ip_address INET,
  user_agent TEXT
);

-- インデックス作成
CREATE INDEX IF NOT EXISTS idx_projects_expires_at ON projects(expires_at);
CREATE INDEX IF NOT EXISTS idx_projects_is_deleted ON projects(is_deleted);
CREATE INDEX IF NOT EXISTS idx_files_project_id ON files(project_id);
CREATE INDEX IF NOT EXISTS idx_access_logs_project_id ON access_logs(project_id);
CREATE INDEX IF NOT EXISTS idx_access_logs_accessed_at ON access_logs(accessed_at);

-- Row Level Security (RLS) 設定
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE files ENABLE ROW LEVEL SECURITY;
ALTER TABLE access_logs ENABLE ROW LEVEL SECURITY;

-- RLS ポリシーは作成しない。
-- これらのテーブルはサーバー側 API が Service Role Key (supabaseAdmin) からのみ操作する。
-- Service Role は RLS をバイパスするため、ポリシー無し＝anon / authenticated は全拒否となる。
-- ※ USING (true) のポリシーを作ると anon キーで全データ(パスワード含む)が読めてしまうので禁止。
REVOKE ALL ON projects, files, access_logs FROM anon, authenticated;

-- 自動削除用のファンクション
CREATE OR REPLACE FUNCTION delete_expired_projects()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  -- 期限切れプロジェクトを削除
  WITH deleted AS (
    DELETE FROM projects 
    WHERE expires_at < CURRENT_TIMESTAMP AND is_deleted = FALSE
    RETURNING id
  )
  SELECT COUNT(*) INTO deleted_count FROM deleted;
  
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql
SET search_path = public;

-- ストレージバケット作成（手動で実行）
-- Supabaseコンソールで以下を実行：
-- insert into storage.buckets (id, name, public) values ('project-files', 'project-files', false);

-- バケットポリシー設定（手動で実行）
-- Supabaseコンソールで以下を実行：
-- ブラウザからの直接アップロード(新規作成)のみ許可。
-- 閲覧は API の署名付きURL、削除は API (service role) で行うため、SELECT / DELETE ポリシーは作らない。
/*
CREATE POLICY "project-files anon upload only" ON storage.objects
  FOR INSERT TO anon, authenticated
  WITH CHECK (bucket_id = 'project-files');
*/
