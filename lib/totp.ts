// 時間ベースのワンタイムパスワード（RFC 6238 / Google Authenticator 互換: SHA-1・6桁・30秒）
import { createHmac, timingSafeEqual } from 'crypto';

const STEP_SECONDS = 30;
const DIGITS = 6;
const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function base32Decode(input: string): Buffer {
  const clean = input.replace(/[\s=]/g, '').toUpperCase();
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const c of clean) {
    const idx = BASE32.indexOf(c);
    if (idx === -1) throw new Error('Invalid base32 secret');
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function codeAt(secret: Buffer, counter: number): string {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', secret).update(buf).digest();
  const offset = h[h.length - 1] & 0x0f;
  const bin = (h.readUInt32BE(offset) & 0x7fffffff) % 10 ** DIGITS;
  return bin.toString().padStart(DIGITS, '0');
}

// 同じコードの使い回し（盗み見たコードを30秒以内に再利用される）を防ぐ
let lastUsedCounter = -1;

/** 前後1ステップ（±30秒）のずれを許容して検証する */
export function verifyTotp(secretBase32: string, code: unknown): boolean {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return false;
  const secret = base32Decode(secretBase32);
  const now = Math.floor(Date.now() / 1000 / STEP_SECONDS);

  for (const counter of [now - 1, now, now + 1]) {
    const expected = codeAt(secret, counter);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(code))) {
      if (counter <= lastUsedCounter) return false;
      lastUsedCounter = counter;
      return true;
    }
  }
  return false;
}
