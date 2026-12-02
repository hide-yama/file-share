import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase';
import { ROOM_ID_PATTERN, toView } from '@/lib/text-rooms';

const MAX_CONTENT_LENGTH = 100_000;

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

  let content: unknown;
  try {
    ({ content } = await request.json());
  } catch {
    /* noop */
  }
  if (typeof content !== 'string' || content.length > MAX_CONTENT_LENGTH) {
    return NextResponse.json({ success: false, error: '内容が不正です' }, { status: 400 });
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
