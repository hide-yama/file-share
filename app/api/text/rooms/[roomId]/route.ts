import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { ROOM_ID_PATTERN, toView } from '@/lib/text-rooms';

// Vercel の受信上限(4.5MB)に収まるよう、日本語(1文字3バイト)でも約3MBまで
const MAX_CONTENT_LENGTH = 1_000_000;

type Params = { params: Promise<{ roomId: string }> };

// ルームの最新内容を取得（ログイン必須: middleware で保護）
export async function GET(_request: NextRequest, { params }: Params) {
  const { roomId } = await params;
  if (!ROOM_ID_PATTERN.test(roomId)) {
    return NextResponse.json({ success: false, error: 'ルームが見つかりません' }, { status: 404 });
  }

  const { data, error } = await supabaseAdmin
    .from('text_rooms')
    .select('room_id, content, updated_at')
    .eq('room_id', roomId)
    .single();

  if (error || !data) {
    return NextResponse.json({ success: false, error: 'ルームが見つかりません' }, { status: 404 });
  }
  return NextResponse.json({ success: true, data: await toView(data) });
}

// ルームの内容を更新（ログイン必須: middleware で保護）
export async function PUT(request: NextRequest, { params }: Params) {
  const { roomId } = await params;
  if (!ROOM_ID_PATTERN.test(roomId)) {
    return NextResponse.json({ success: false, error: 'ルームが見つかりません' }, { status: 404 });
  }

  const raw = await request.text();
  let content: unknown;
  let parseError = '';
  try {
    ({ content } = JSON.parse(raw));
  } catch (e) {
    parseError = e instanceof Error ? e.message : String(e);
  }
  if (typeof content !== 'string' || content.length > MAX_CONTENT_LENGTH) {
    // 原因調査用（本文は記録しない）
    console.warn('[text PUT 400]', {
      contentType: request.headers.get('content-type'),
      contentLength: request.headers.get('content-length'),
      bodyBytes: raw.length,
      bodyHead: raw.slice(0, 12).replace(/[^\x20-\x7e]/g, '?'),
      parseError,
      contentType2: typeof content,
      contentLen: typeof content === 'string' ? content.length : null,
    });
    const error =
      typeof content === 'string'
        ? `文字数が多すぎます（${content.length.toLocaleString()}文字 / 上限${MAX_CONTENT_LENGTH.toLocaleString()}文字）`
        : '送信内容を読み取れませんでした（通信経路で内容が変更された可能性があります）';
    return NextResponse.json({ success: false, error }, { status: 400 });
  }

  const { data, error } = await supabaseAdmin
    .from('text_rooms')
    .update({ content, updated_at: new Date().toISOString() })
    .eq('room_id', roomId)
    .select('room_id, content, updated_at')
    .single();

  if (error || !data) {
    return NextResponse.json({ success: false, error: '保存に失敗しました' }, { status: 500 });
  }
  return NextResponse.json({ success: true, data: await toView(data) });
}
