// サイトログイン用のセッショントークン（Edge middleware / Node の両方で動く Web Crypto 実装）
// 形式: `<ログイン時刻(UNIX秒)>.<有効期限(UNIX秒)>.<HMAC-SHA256(hex)>`
// 最後の操作から1時間で失効。操作し続けてもログインから8時間で必ず失効。

export const SESSION_COOKIE = 'nf_session';
export const SESSION_IDLE_SECONDS = 60 * 60; // 最後の操作から1時間
export const SESSION_ABSOLUTE_SECONDS = 8 * 60 * 60; // ログインから最大8時間

const encoder = new TextEncoder();

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET is missing or too short (32+ chars required)');
  }
  return secret;
}

async function hmacHex(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(getSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(sig), (b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export type SessionPayload = { iat: number; exp: number };

const nowSec = () => Math.floor(Date.now() / 1000);

// 有効期限 = min(最後の操作 + 1時間, ログイン時刻 + 8時間)
function nextExpiry(iat: number): number {
  return Math.min(nowSec() + SESSION_IDLE_SECONDS, iat + SESSION_ABSOLUTE_SECONDS);
}

async function sign(iat: number, exp: number): Promise<string> {
  const body = `${iat}.${exp}`;
  return `${body}.${await hmacHex(body)}`;
}

// ログイン時に発行
export async function createSessionToken(): Promise<{ token: string; maxAge: number }> {
  const iat = nowSec();
  const exp = nextExpiry(iat);
  return { token: await sign(iat, exp), maxAge: exp - iat };
}

// 操作のたびに期限を延長したトークンを発行（ログインから8時間が上限）
export async function refreshSessionToken(
  payload: SessionPayload
): Promise<{ token: string; maxAge: number } | null> {
  const exp = nextExpiry(payload.iat);
  if (exp - payload.exp < 60) return null; // 1分未満の延長なら書き換え不要
  return { token: await sign(payload.iat, exp), maxAge: exp - nowSec() };
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [iatStr, expStr, sig] = parts;
  const iat = Number(iatStr);
  const exp = Number(expStr);
  if (!Number.isInteger(iat) || !Number.isInteger(exp)) return null;
  const now = nowSec();
  if (exp < now || now > iat + SESSION_ABSOLUTE_SECONDS) return null;
  try {
    return timingSafeEqual(sig, await hmacHex(`${iatStr}.${expStr}`)) ? { iat, exp } : null;
  } catch {
    return null;
  }
}
