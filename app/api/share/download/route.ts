import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { findProjectByCode } from '@/lib/share-auth';

// 共有コード＋ファイルIDから、60秒だけ有効なダウンロードURLを発行（公開API: ログイン不要）
export async function POST(request: NextRequest) {
  let code: unknown;
  let fileId: unknown;
  try {
    ({ code, fileId } = await request.json());
  } catch {
    /* noop */
  }

  const found = await findProjectByCode(code);
  if (!found.ok) {
    return NextResponse.json({ success: false, error: found.error }, { status: found.status });
  }
  if (typeof fileId !== 'string') {
    return NextResponse.json({ success: false, error: 'ファイルが見つかりません' }, { status: 404 });
  }

  const { data: file } = await supabaseAdmin
    .from('files')
    .select('name, storage_path')
    .eq('id', fileId)
    .eq('project_id', found.project.id)
    .maybeSingle();

  if (!file) {
    return NextResponse.json({ success: false, error: 'ファイルが見つかりません' }, { status: 404 });
  }

  const { data, error } = await supabaseAdmin.storage
    .from('project-files')
    .createSignedUrl(file.storage_path, 60, { download: file.name });

  if (error || !data) {
    return NextResponse.json({ success: false, error: 'ダウンロードURLの生成に失敗しました' }, { status: 500 });
  }

  return NextResponse.json({ success: true, data: { url: data.signedUrl } });
}
