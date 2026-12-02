import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, refreshSessionToken, verifySessionToken } from '@/lib/session';

// ログイン不要（公開）のパス
//   /login, /api/login        … ログイン画面
//   /share, /api/share        … 共有コードでのファイル受け取り（他人に渡す用）
//   /share/<id>, /api/projects, /api/download … 旧方式の受け取り（既存の共有分が期限切れになるまで）
//   /api/admin                … 独自の ADMIN_API_KEY で保護
const PUBLIC_PREFIXES = [
  '/login',
  '/api/login',
  '/share',
  '/api/share',
  '/api/projects/',
  '/api/download/',
  '/api/admin/',
];

function isPublic(pathname: string): boolean {
  return PUBLIC_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(p.endsWith('/') ? p : `${p}/`)
  );
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublic(pathname)) return NextResponse.next();

  const session = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (session) {
    // 操作があったので期限を延長（最後の操作から1時間、ログインから最大8時間）
    const res = NextResponse.next();
    const refreshed = await refreshSessionToken(session);
    if (refreshed) {
      res.cookies.set(SESSION_COOKIE, refreshed.token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: refreshed.maxAge,
      });
    }
    return res;
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ success: false, error: 'ログインが必要です' }, { status: 401 });
  }

  const loginUrl = new URL('/login', request.url);
  loginUrl.searchParams.set('next', pathname + search);
  const res = NextResponse.redirect(loginUrl);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}

export const config = {
  // アイコン類はログイン画面でも表示する必要があるため対象外
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png|robots.txt).*)'],
};
