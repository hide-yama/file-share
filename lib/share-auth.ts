import { supabaseAdmin } from '@/lib/supabase';
import { hashAccessCode, normalizeAccessCode } from '@/utils/access-code';

export type ShareProject = {
  id: string;
  name: string;
  created_at: string;
  expires_at: string;
  total_size: number;
};

type Result = { ok: true; project: ShareProject } | { ok: false; status: number; error: string };

/** 共有コードからプロジェクトを特定する（存在しない・期限切れ・削除済みは区別せず同じ応答にする） */
export async function findProjectByCode(rawCode: unknown): Promise<Result> {
  const code = normalizeAccessCode(rawCode);
  const notFound: Result = { ok: false, status: 404, error: '共有コードが正しくないか、有効期限が切れています' };
  if (!code) return notFound;

  const { data: project } = await supabaseAdmin
    .from('projects')
    .select('id, name, created_at, expires_at, total_size, is_deleted')
    .eq('access_code_hash', hashAccessCode(code))
    .maybeSingle();

  if (!project || project.is_deleted || new Date(project.expires_at) < new Date()) return notFound;

  return { ok: true, project };
}
