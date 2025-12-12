import { Entry } from '../types/har';
import { getStatusColor, formatBytes, formatTime, getMethodColor } from '../utils/harParser';

interface RequestListProps {
  entries: Entry[];
  selectedIndex: number | null;
  onSelect: (index: number) => void;
}

export function RequestList({ entries, selectedIndex, onSelect }: RequestListProps) {
  return (
    <div className="border rounded-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100 border-b">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-gray-700">メソッド</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-700">URL</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-700">ステータス</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-700">サイズ</th>
              <th className="px-4 py-3 text-left font-semibold text-gray-700">時間</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200">
            {entries.map((entry, index) => {
              const isSelected = selectedIndex === index;
              const url = new URL(entry.request.url);
              const pathname = url.pathname;
              
              return (
                <tr
                  key={index}
                  onClick={() => onSelect(index)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-50 hover:bg-blue-100'
                      : 'hover:bg-gray-50'
                  }`}
                >
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-1 rounded text-xs font-medium ${getMethodColor(
                        entry.request.method
                      )}`}
                    >
                      {entry.request.method}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="max-w-md truncate" title={entry.request.url}>
                      <span className="text-gray-500 text-xs">{url.hostname}</span>
                      <span className="text-gray-900">{pathname}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-block px-2 py-1 rounded text-xs font-medium ${getStatusColor(
                        entry.response.status
                      )}`}
                    >
                      {entry.response.status} {entry.response.statusText}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {formatBytes(entry.response.bodySize)}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {formatTime(entry.time)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {entries.length === 0 && (
        <div className="p-8 text-center text-gray-500">
          リクエストがありません
        </div>
      )}
    </div>
  );
}


