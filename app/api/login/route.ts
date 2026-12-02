import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  createSessionToken,
  timingSafeEqual,
} from '@/lib/session';
import { getClientIP } from '@/utils/security';
import { verifyTotp } from '@/lib/totp';

// 簡易レート制限（インスタンス単位）: IPごとに15分で10回まで
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 10;
const attempts = new Map<string, { count: number; resetAt: number }>();

function sha256(s: string) {
  return createHash('sha256').update(s).digest('hex');
}

export async function POST(request: NextRequest) {
  const sitePassword = process.env.SITE_PASSWORD;
  const totpSecret = process.env.TOTP_SECRET;
  if (!sitePassword || !totpSecret) {
    return NextResponse.json({ success: false, error: 'サーバー設定エラー' }, { status: 500 });
  }

  const ip = getClientIP(request);
  const now = Date.now();
  const rec = attempts.get(ip);
  if (rec && rec.resetAt > now && rec.count >= MAX_ATTEMPTS) {
    return NextResponse.json(
      { success: false, error: '試行回数が多すぎます。しばらくしてから再度お試しください' },
      { status: 429 }
    );
  }

  let password = '';
  let code = '';
  try {
    ({ password, code } = await request.json());
  } catch {
    /* noop */
  }

  // 総当たり対策として失敗時は少し待たせる
  // パスワードと確認コード（Google Authenticator）の両方が正しい場合のみ通す
  const passwordOk =
    typeof password === 'string' && timingSafeEqual(sha256(password), sha256(sitePassword));
  const ok = passwordOk && verifyTotp(totpSecret, code);

  if (!ok) {
    const next = rec && rec.resetAt > now ? rec : { count: 0, resetAt: now + WINDOW_MS };
    next.count += 1;
    attempts.set(ip, next);
    await new Promise((r) => setTimeout(r, 800));
    return NextResponse.json({ success: false, error: 'パスワードまたは確認コードが違います' }, { status: 401 });
  }

  attempts.delete(ip);
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return res;
}

// ログアウト
export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
