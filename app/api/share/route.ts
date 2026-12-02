import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { findProjectByCode } from '@/lib/share-auth';
import { getClientIP } from '@/utils/security';

// 共有コードでファイル一覧を取得（公開API: ログイン不要）
// コードは URL に載せず POST の本文で受け取る（ブラウザ履歴・アクセスログに残さないため）
export async function POST(request: NextRequest) {
  let code: unknown;
  try {
    ({ code } = await request.json());
  } catch {
    /* noop */
  }

  const found = await findProjectByCode(code);
  if (!found.ok) {
    await new Promise((r) => setTimeout(r, 500));
    return NextResponse.json({ success: false, error: found.error }, { status: found.status });
  }
  const { project } = found;

  const { data: files, error } = await supabaseAdmin
    .from('files')
    .select('id, name, size, type, created_at')
    .eq('project_id', project.id)
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ success: false, error: 'ファイル情報の取得に失敗しました' }, { status: 500 });
  }

  await supabaseAdmin.from('access_logs').insert({
    project_id: project.id,
    ip_address: getClientIP(request),
    user_agent: request.headers.get('user-agent') || '',
  });

  return NextResponse.json({
    success: true,
    data: {
      name: project.name,
      expiresAt: project.expires_at,
      totalSize: project.total_size,
      files: (files || []).map((f) => ({ id: f.id, name: f.name, size: f.size, type: f.type })),
    },
  });
}
