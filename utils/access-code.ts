import { createHash, randomInt } from 'crypto';

// 紛らわしい文字（0/O/o, 1/l/I）を除いた英数字 57 種 × 16 文字 ≒ 1.2 × 10^28 通り
// → 総当たりは現実的に不可能なため、コード単体で受け取りの鍵にできる
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
export const ACCESS_CODE_LENGTH = 16;

export function generateAccessCode(): string {
  let code = '';
  for (let i = 0; i < ACCESS_CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
  return code;
}

/** コピペ時に紛れ込む空白・ハイフンを除去 */
export function normalizeAccessCode(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const code = input.replace(/[\s-]/g, '');
  if (code.length !== ACCESS_CODE_LENGTH) return null;
  for (const c of code) if (!ALPHABET.includes(c)) return null;
  return code;
}

/** DB にはコード自体を保存せず、ハッシュのみ保存する（高エントロピーのため SHA-256 で十分） */
export function hashAccessCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}
