'use client';

import { useState } from 'react';
import { Download, Key, Calendar, FileText } from 'lucide-react';
import { ErrorAlert, LoadingSpinner, FileIcon } from '@/components/common';
import { formatDate, formatFileSize } from '@/utils/format';

interface ShareData {
  name: string;
  expiresAt: string;
  totalSize: number;
  files: { id: string; name: string; size: number; type: string | null }[];
}

export default function ShareByCodePage() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [data, setData] = useState<ShareData | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      const res = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const result = await res.json();
      if (!result.success) {
        setError(result.error || '取得に失敗しました');
        return;
      }
      setData(result.data);
    } catch {
      setError('通信エラーが発生しました。もう一度お試しください。');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async (fileId: string) => {
    setError('');
    setDownloadingId(fileId);
    try {
      const res = await fetch('/api/share/download', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, fileId }),
      });
      const result = await res.json();
      if (!result.success) {
        setError(result.error || 'ダウンロードに失敗しました');
        return;
      }
      // 60秒だけ有効な署名付きURLへ遷移してダウンロード
      window.location.href = result.data.url;
    } catch {
      setError('ダウンロードに失敗しました。もう一度お試しください。');
    } finally {
      setDownloadingId(null);
    }
  };

  if (!data) {
    return (
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <form onSubmit={handleSubmit} className="w-full max-w-md bg-white rounded-2xl shadow-xl p-8 space-y-6">
          <div className="text-center">
            <div className="mx-auto w-14 h-14 bg-gradient-to-br from-blue-500 to-indigo-500 rounded-xl flex items-center justify-center mb-4 shadow-md">
              <Key className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-xl font-bold text-gray-900">ファイルの受け取り</h1>
            <p className="mt-2 text-sm text-gray-600">共有された16文字のコードを入力してください</p>
          </div>

          {error && <ErrorAlert message={error} onClose={() => setError('')} />}

          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="共有コード"
            autoComplete="off"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            autoFocus
            required
            disabled={isLoading}
            className="w-full px-4 py-3 border border-gray-300 rounded-lg font-mono text-center tracking-wider focus:ring-2 focus:ring-blue-600 focus:border-transparent"
          />

          <button
            type="submit"
            disabled={isLoading || code.replace(/[\s-]/g, '').length !== 16}
            className="w-full py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white font-semibold rounded-lg shadow-md disabled:opacity-50 inline-flex items-center justify-center"
          >
            {isLoading ? <><LoadingSpinner size="sm" className="mr-2" />確認中...</> : 'ファイルを表示'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <div className="bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-gray-900">{data.name}</h1>
            <p className="text-sm text-gray-500 mt-1">
              {data.files.length}件・{formatFileSize(data.totalSize)}
            </p>
          </div>
          <div className="flex items-center text-sm text-gray-600">
            <Calendar className="h-4 w-4 mr-1" />
            {formatDate(data.expiresAt)} まで
          </div>
        </div>

        {error && <ErrorAlert message={error} onClose={() => setError('')} className="m-6" />}

        <div className="divide-y divide-gray-100">
          {data.files.length === 0 && (
            <div className="p-10 text-center text-gray-500">
              <FileText className="h-8 w-8 mx-auto mb-2" />
              ファイルがありません
            </div>
          )}
          {data.files.map((file) => (
            <div key={file.id} className="flex items-center justify-between gap-4 px-6 py-4">
              <div className="flex items-center min-w-0">
                <FileIcon fileName={file.name} className="flex-shrink-0 mr-3" />
                <div className="min-w-0">
                  <p className="font-medium text-gray-900 truncate">{file.name}</p>
                  <p className="text-xs text-gray-500">{formatFileSize(file.size)}</p>
                </div>
              </div>
              <button
                onClick={() => handleDownload(file.id)}
                disabled={downloadingId !== null}
                className="flex-shrink-0 inline-flex items-center px-4 py-2 bg-gradient-to-r from-green-500 to-blue-500 text-white text-sm font-medium rounded-lg shadow disabled:opacity-50"
              >
                {downloadingId === file.id ? <LoadingSpinner size="sm" className="mr-2" /> : <Download className="h-4 w-4 mr-2" />}
                ダウンロード
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
