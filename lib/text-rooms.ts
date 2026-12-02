import { supabaseAdmin } from '@/lib/supabase';

// 最後に書き込んでからこの時間を過ぎた内容は自動的に消去する
export const TEXT_TTL_MS = 60 * 60 * 1000; // 1時間

export const ROOM_ID_PATTERN = /^[a-z]{4}$/;

export interface RoomView {
  room_id: string;
  content: string;
  updated_at: string;
  clears_at: string | null; // 内容が消える予定時刻（空なら null）
}

type RoomRow = { room_id: string; content: string | null; updated_at: string };

/** 期限切れの内容はここで消去してから返す（DB側の定期ジョブと二重の保証） */
export async function toView(row: RoomRow): Promise<RoomView> {
  const updated = new Date(row.updated_at).getTime();
  let content = row.content || '';

  if (content && Date.now() - updated > TEXT_TTL_MS) {
    await supabaseAdmin.from('text_rooms').update({ content: '' }).eq('room_id', row.room_id);
    content = '';
  }

  return {
    room_id: row.room_id,
    content,
    updated_at: row.updated_at,
    clears_at: content ? new Date(updated + TEXT_TTL_MS).toISOString() : null,
  };
}
