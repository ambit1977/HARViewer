import type { Entry } from '../types/har';
import { formatBytes, formatTime, getMethodColor, getStatusColor } from '../utils/harParser';

interface ComparisonEntry {
  harId: string;
  harName: string;
  entry: Entry;
}

interface RequestComparisonProps {
  entries: ComparisonEntry[];
  onClear: () => void;
}

export function RequestComparison({ entries, onClear }: RequestComparisonProps) {
  if (entries.length < 2) {
    return null;
  }

  const [entry1, entry2] = entries;
  const e1 = entry1.entry;
  const e2 = entry2.entry;

  // 時刻の計算
  const time1 = new Date(e1.startedDateTime).getTime();
  const time2 = new Date(e2.startedDateTime).getTime();
  const timeDiff = Math.abs(time2 - time1);
  const isE1First = time1 < time2;

  // 終了時刻の計算
  const endTime1 = time1 + e1.time;
  const endTime2 = time2 + e2.time;
  const endTimeDiff = Math.abs(endTime2 - endTime1);

  // 所要時間の差
  const durationDiff = Math.abs(e2.time - e1.time);

  // サイズの差
  const sizeDiff = Math.abs(e2.response.bodySize - e1.response.bodySize);

  // ステータスの比較
  const statusMatch = e1.response.status === e2.response.status;
  const statusDiff = e2.response.status - e1.response.status;

  // メソッドの比較
  const methodMatch = e1.request.method === e2.request.method;

  return (
    <div className="bg-white border rounded-lg p-6 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">リクエスト比較分析</h2>
        <button
          onClick={onClear}
          className="px-3 py-1.5 text-sm bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
        >
          比較をクリア
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* リクエスト1 */}
        <div className="border rounded-lg p-4 bg-blue-50">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-900">リクエスト 1</h3>
            <span className="text-xs text-gray-600 bg-blue-100 px-2 py-1 rounded">
              {entry1.harName}
            </span>
          </div>
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-gray-600">URL: </span>
              <span className="text-gray-900 break-all">{e1.request.url}</span>
            </div>
            <div>
              <span className="text-gray-600">メソッド: </span>
              <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${getMethodColor(e1.request.method)}`}>
                {e1.request.method}
              </span>
            </div>
            <div>
              <span className="text-gray-600">ステータス: </span>
              <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${getStatusColor(e1.response.status)}`}>
                {e1.response.status} {e1.response.statusText}
              </span>
            </div>
            <div>
              <span className="text-gray-600">サイズ: </span>
              <span className="text-gray-900">{formatBytes(e1.response.bodySize)}</span>
            </div>
            <div>
              <span className="text-gray-600">所要時間: </span>
              <span className="text-gray-900">{formatTime(e1.time)}</span>
            </div>
            <div>
              <span className="text-gray-600">開始時刻: </span>
              <span className="text-gray-900">{new Date(e1.startedDateTime).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-gray-600">終了時刻: </span>
              <span className="text-gray-900">{new Date(endTime1).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-gray-600">MIME: </span>
              <span className="text-gray-900">{e1.response.content.mimeType || 'unknown'}</span>
            </div>
          </div>
        </div>

        {/* リクエスト2 */}
        <div className="border rounded-lg p-4 bg-green-50">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-gray-900">リクエスト 2</h3>
            <span className="text-xs text-gray-600 bg-green-100 px-2 py-1 rounded">
              {entry2.harName}
            </span>
          </div>
          <div className="space-y-2 text-sm">
            <div>
              <span className="text-gray-600">URL: </span>
              <span className="text-gray-900 break-all">{e2.request.url}</span>
            </div>
            <div>
              <span className="text-gray-600">メソッド: </span>
              <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${getMethodColor(e2.request.method)}`}>
                {e2.request.method}
              </span>
            </div>
            <div>
              <span className="text-gray-600">ステータス: </span>
              <span className={`inline-block px-2 py-1 rounded text-xs font-medium ${getStatusColor(e2.response.status)}`}>
                {e2.response.status} {e2.response.statusText}
              </span>
            </div>
            <div>
              <span className="text-gray-600">サイズ: </span>
              <span className="text-gray-900">{formatBytes(e2.response.bodySize)}</span>
            </div>
            <div>
              <span className="text-gray-600">所要時間: </span>
              <span className="text-gray-900">{formatTime(e2.time)}</span>
            </div>
            <div>
              <span className="text-gray-600">開始時刻: </span>
              <span className="text-gray-900">{new Date(e2.startedDateTime).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-gray-600">終了時刻: </span>
              <span className="text-gray-900">{new Date(endTime2).toLocaleString()}</span>
            </div>
            <div>
              <span className="text-gray-600">MIME: </span>
              <span className="text-gray-900">{e2.response.content.mimeType || 'unknown'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 比較分析結果 */}
      <div className="border-t pt-6">
        <h3 className="text-md font-semibold text-gray-900 mb-4">比較分析結果</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* タイム差 */}
          <div className="bg-gray-50 border rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-2">開始時刻の差</div>
            <div className="text-2xl font-bold text-gray-900">{formatTime(timeDiff)}</div>
            <div className="text-xs text-gray-600 mt-1">
              {isE1First ? 'リクエスト1が先' : 'リクエスト2が先'}に開始
            </div>
          </div>

          {/* 終了時刻の差 */}
          <div className="bg-gray-50 border rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-2">終了時刻の差</div>
            <div className="text-2xl font-bold text-gray-900">{formatTime(endTimeDiff)}</div>
            <div className="text-xs text-gray-600 mt-1">
              {endTime1 < endTime2 ? 'リクエスト1が先' : 'リクエスト2が先'}に終了
            </div>
          </div>

          {/* 所要時間の差 */}
          <div className="bg-gray-50 border rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-2">所要時間の差</div>
            <div className="text-2xl font-bold text-gray-900">{formatTime(durationDiff)}</div>
            <div className="text-xs text-gray-600 mt-1">
              {e1.time > e2.time ? 'リクエスト1が' : 'リクエスト2が'}{Math.abs(e1.time - e2.time) / Math.max(e1.time, e2.time) * 100}%長い
            </div>
          </div>

          {/* サイズの差 */}
          <div className="bg-gray-50 border rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-2">サイズの差</div>
            <div className="text-2xl font-bold text-gray-900">{formatBytes(sizeDiff)}</div>
            <div className="text-xs text-gray-600 mt-1">
              {e1.response.bodySize > e2.response.bodySize ? 'リクエスト1が' : 'リクエスト2が'}大きい
            </div>
          </div>

          {/* ステータスの比較 */}
          <div className="bg-gray-50 border rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-2">ステータス</div>
            <div className={`text-2xl font-bold ${statusMatch ? 'text-green-600' : 'text-red-600'}`}>
              {statusMatch ? '一致' : '不一致'}
            </div>
            {!statusMatch && (
              <div className="text-xs text-gray-600 mt-1">
                差: {statusDiff > 0 ? '+' : ''}{statusDiff}
              </div>
            )}
          </div>

          {/* メソッドの比較 */}
          <div className="bg-gray-50 border rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-2">メソッド</div>
            <div className={`text-2xl font-bold ${methodMatch ? 'text-green-600' : 'text-red-600'}`}>
              {methodMatch ? '一致' : '不一致'}
            </div>
            {!methodMatch && (
              <div className="text-xs text-gray-600 mt-1">
                {e1.request.method} vs {e2.request.method}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
