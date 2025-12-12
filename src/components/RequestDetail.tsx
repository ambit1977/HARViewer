import { Entry } from '../types/har';
import { formatBytes, formatTime, getStatusColor, getMethodColor } from '../utils/harParser';

interface RequestDetailProps {
  entry: Entry | null;
}

export function RequestDetail({ entry }: RequestDetailProps) {
  if (!entry) {
    return (
      <div className="border rounded-lg p-8 text-center text-gray-500">
        リクエストを選択してください
      </div>
    );
  }

  const formatHeaders = (headers: Array<{ name: string; value: string }>) => {
    return headers.map((h, i) => (
      <div key={i} className="flex gap-2 py-1 border-b border-gray-100">
        <span className="font-medium text-gray-700 min-w-[200px]">{h.name}:</span>
        <span className="text-gray-900 break-all">{h.value}</span>
      </div>
    ));
  };

  const formatCookies = (cookies: Array<{ name: string; value: string }>) => {
    if (cookies.length === 0) return <div className="text-gray-500">なし</div>;
    return cookies.map((c, i) => (
      <div key={i} className="flex gap-2 py-1 border-b border-gray-100">
        <span className="font-medium text-gray-700 min-w-[150px]">{c.name}:</span>
        <span className="text-gray-900 break-all">{c.value}</span>
      </div>
    ));
  };

  const formatBody = (text?: string, mimeType?: string) => {
    if (!text) return <div className="text-gray-500">なし</div>;
    
    try {
      if (mimeType?.includes('json')) {
        const json = JSON.parse(text);
        return (
          <pre className="bg-gray-50 p-4 rounded overflow-x-auto text-sm">
            {JSON.stringify(json, null, 2)}
          </pre>
        );
      }
      if (mimeType?.includes('html')) {
        return (
          <pre className="bg-gray-50 p-4 rounded overflow-x-auto text-sm">
            {text}
          </pre>
        );
      }
      return (
        <pre className="bg-gray-50 p-4 rounded overflow-x-auto text-sm whitespace-pre-wrap">
          {text}
        </pre>
      );
    } catch {
      return (
        <pre className="bg-gray-50 p-4 rounded overflow-x-auto text-sm whitespace-pre-wrap">
          {text}
        </pre>
      );
    }
  };

  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="bg-gray-50 px-6 py-4 border-b">
        <div className="flex items-center gap-4">
          <span
            className={`inline-block px-3 py-1 rounded text-sm font-medium ${getMethodColor(
              entry.request.method
            )}`}
          >
            {entry.request.method}
          </span>
          <span className="text-lg font-semibold text-gray-900 break-all">
            {entry.request.url}
          </span>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* 基本情報 */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">基本情報</h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <span className="text-sm font-medium text-gray-600">ステータス:</span>
              <span
                className={`ml-2 inline-block px-2 py-1 rounded text-sm ${getStatusColor(
                  entry.response.status
                )}`}
              >
                {entry.response.status} {entry.response.statusText}
              </span>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600">HTTPバージョン:</span>
              <span className="ml-2 text-gray-900">{entry.request.httpVersion}</span>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600">レスポンスサイズ:</span>
              <span className="ml-2 text-gray-900">{formatBytes(entry.response.bodySize)}</span>
            </div>
            <div>
              <span className="text-sm font-medium text-gray-600">合計時間:</span>
              <span className="ml-2 text-gray-900">{formatTime(entry.time)}</span>
            </div>
          </div>
        </section>

        {/* リクエストヘッダー */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">リクエストヘッダー</h3>
          <div className="bg-white border rounded p-4">
            {formatHeaders(entry.request.headers)}
          </div>
        </section>

        {/* リクエストボディ */}
        {entry.request.postData && (
          <section>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">リクエストボディ</h3>
            <div className="bg-white border rounded p-4">
              <div className="mb-2 text-sm text-gray-600">
                MIME Type: {entry.request.postData.mimeType}
              </div>
              {formatBody(entry.request.postData.text, entry.request.postData.mimeType)}
            </div>
          </section>
        )}

        {/* クエリパラメータ */}
        {entry.request.queryString.length > 0 && (
          <section>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">クエリパラメータ</h3>
            <div className="bg-white border rounded p-4">
              {entry.request.queryString.map((q, i) => (
                <div key={i} className="flex gap-2 py-1 border-b border-gray-100">
                  <span className="font-medium text-gray-700 min-w-[150px]">{q.name}:</span>
                  <span className="text-gray-900 break-all">{q.value}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* クッキー */}
        {entry.request.cookies.length > 0 && (
          <section>
            <h3 className="text-lg font-semibold text-gray-900 mb-4">リクエストクッキー</h3>
            <div className="bg-white border rounded p-4">
              {formatCookies(entry.request.cookies)}
            </div>
          </section>
        )}

        {/* レスポンスヘッダー */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">レスポンスヘッダー</h3>
          <div className="bg-white border rounded p-4">
            {formatHeaders(entry.response.headers)}
          </div>
        </section>

        {/* レスポンスボディ */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">レスポンスボディ</h3>
          <div className="bg-white border rounded p-4">
            <div className="mb-2 text-sm text-gray-600">
              MIME Type: {entry.response.content.mimeType} | 
              サイズ: {formatBytes(entry.response.content.size)}
            </div>
            {formatBody(entry.response.content.text, entry.response.content.mimeType)}
          </div>
        </section>

        {/* タイミング情報 */}
        <section>
          <h3 className="text-lg font-semibold text-gray-900 mb-4">タイミング情報</h3>
          <div className="bg-white border rounded p-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm font-medium text-gray-600">DNS:</span>
                <span className="ml-2 text-gray-900">
                  {entry.timings.dns ? formatTime(entry.timings.dns) : '-'}
                </span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">接続:</span>
                <span className="ml-2 text-gray-900">
                  {entry.timings.connect ? formatTime(entry.timings.connect) : '-'}
                </span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">送信:</span>
                <span className="ml-2 text-gray-900">{formatTime(entry.timings.send)}</span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">待機:</span>
                <span className="ml-2 text-gray-900">{formatTime(entry.timings.wait)}</span>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">受信:</span>
                <span className="ml-2 text-gray-900">{formatTime(entry.timings.receive)}</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}


