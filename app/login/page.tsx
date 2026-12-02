'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';

function LoginForm() {
  const searchParams = useSearchParams();
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password, code }),
      });
      const result = await res.json();
      if (!result.success) {
        setError(result.error || 'ログインに失敗しました');
        setPassword('');
        setCode('');
        return;
      }
      // 外部URLへのリダイレクトを防ぐため、サイト内パスのみ許可
      const next = searchParams.get('next') || '/';
      window.location.replace(next.startsWith('/') && !next.startsWith('//') ? next : '/');
    } catch {
      setError('通信エラーが発生しました');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-8 space-y-6"
      >
        <div className="text-center">
          <div className="mx-auto w-14 h-14 bg-gradient-to-br from-orange-500 to-red-500 rounded-xl flex items-center justify-center mb-4 shadow-md">
            <Lock className="h-7 w-7 text-white" />
          </div>
          <h1 className="text-xl font-bold text-gray-900">会員ログイン</h1>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}

        {/* type="password" だと macOS のセキュア入力が有効になり Clipy などの
            クリップボードツールが使えなくなるため、通常の入力欄を CSS で伏せ字にしている。
            （ブラウザにパスワードを保存させない効果もある） */}
        <input
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="パスワード"
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          data-1p-ignore
          data-lpignore="true"
          autoFocus
          required
          disabled={isLoading}
          style={{ WebkitTextSecurity: 'disc' } as React.CSSProperties}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-transparent"
        />

        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          placeholder="確認コード（6桁）"
          required
          disabled={isLoading}
          className="w-full px-4 py-3 border border-gray-300 rounded-lg font-mono text-center tracking-[0.5em] focus:ring-2 focus:ring-orange-500 focus:border-transparent"
        />

        <button
          type="submit"
          disabled={isLoading || !password || code.length !== 6}
          className="w-full py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white font-semibold rounded-lg shadow-md disabled:opacity-50"
        >
          {isLoading ? '確認中...' : 'ログイン'}
        </button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
