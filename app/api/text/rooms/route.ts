import { NextResponse } from 'next/server';
import { randomInt } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase';
import { toView } from '@/lib/text-rooms';

function generateRoomId(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  let id = '';
  for (let i = 0; i < 4; i++) id += chars[randomInt(chars.length)];
  return id;
}

// ルーム作成（ログイン必須: middleware で保護）
export async function POST() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const { data, error } = await supabaseAdmin
      .from('text_rooms')
      .insert({ room_id: generateRoomId(), content: '' })
      .select('room_id, content, updated_at')
      .single();

    if (!error && data) {
      return NextResponse.json({ success: true, data: await toView(data) });
    }
    if (error?.code !== '23505') break; // ID 重複以外のエラーは即終了
  }
  return NextResponse.json({ success: false, error: 'ルームの作成に失敗しました' }, { status: 500 });
}
