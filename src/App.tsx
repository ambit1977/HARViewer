import { useState, useMemo } from 'react';
import { FileUpload } from './components/FileUpload';
import { FilterBar } from './components/FilterBar';
import { RequestDetail } from './components/RequestDetail';
import { RequestComparison } from './components/RequestComparison';
import { TimelineView } from './components/TimelineView';
import { formatBytes, formatTime, getMethodColor, getStatusColor, parseHARFile } from './utils/harParser';
import type { Entry } from './types/har';

interface HARFileData {
  id: string;
  name: string;
  color: string;
  entries: Entry[];
  pages?: Array<{ id: string; title: string; color: string }>;
}

// HARファイルに色を割り当てる
const HAR_COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
];

// ページごとの背景色（薄い色）
const PAGE_BG_COLORS = [
  'bg-blue-50', // blue
  'bg-green-50', // green
  'bg-yellow-50', // amber
  'bg-red-50', // red
  'bg-purple-50', // purple
  'bg-pink-50', // pink
  'bg-cyan-50', // cyan
  'bg-orange-50', // orange
  'bg-indigo-50', // indigo
  'bg-teal-50', // teal
  'bg-lime-50', // lime
  'bg-emerald-50', // emerald
];

// フィルタ条件の型定義
interface FilterCondition {
  id: string;
  type: 'status' | 'method' | 'url' | 'mime';
  value: string;
}

// フィルタグループの型定義（グループ内の条件はANDで結合、グループ間はOR/ANDで結合）
interface FilterGroup {
  id: string;
  operator: 'or' | 'and'; // 前のグループとの結合方法（最初のグループは無視）
  conditions: FilterCondition[];
}

function App() {
  const [harFiles, setHarFiles] = useState<HARFileData[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<{ harId: string; entry: Entry } | null>(null);
  const [comparisonEntries, setComparisonEntries] = useState<Array<{ harId: string; harName: string; entry: Entry }>>([]);
  const [filterGroups, setFilterGroups] = useState<FilterGroup[]>([]);
  const [viewMode, setViewMode] = useState<'timeline' | 'list'>('timeline');

  const handleFilesLoad = (files: Array<{ name: string; content: string }>) => {
    try {
      const newHarFiles: HARFileData[] = files.map((file, index) => {
        const har = parseHARFile(file.content);
        
        // ページ情報を取得して色を割り当て
        const pages = har.log.pages?.map((page, pageIndex) => ({
          id: page.id,
          title: page.title || `Page ${pageIndex + 1}`,
          color: PAGE_BG_COLORS[pageIndex % PAGE_BG_COLORS.length],
        })) || [];
        
        return {
          id: `har-${Date.now()}-${index}`,
          name: file.name.replace('.har', '').replace('.json', ''),
          color: HAR_COLORS[index % HAR_COLORS.length],
          entries: har.log.entries,
          pages,
        };
      });
      
      setHarFiles(prev => [...prev, ...newHarFiles]);
      setSelectedEntry(null);
      setComparisonEntries([]);
      setFilterGroups([]);
    } catch (error) {
      alert(`HARファイルの読み込みに失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // すべてのエントリを結合（リスト表示用）
  const allEntries = useMemo(() => {
    const entries: Array<{ harId: string; harName: string; entry: Entry; pageBgColor?: string }> = [];
    harFiles.forEach(harFile => {
      harFile.entries.forEach(entry => {
        // エントリのpagerefに基づいてページの背景色を取得
        const page = harFile.pages?.find(p => p.id === entry.pageref);
        entries.push({ 
          harId: harFile.id, 
          harName: harFile.name, 
          entry,
          pageBgColor: page?.color,
        });
      });
    });
    return entries;
  }, [harFiles]);

  // フィルタリング（グループと条件の2階層構造）
  const filteredEntries = useMemo(() => {
    if (filterGroups.length === 0) {
      return allEntries;
    }

    return allEntries.filter(({ entry }) => {
      let groupResult: boolean | null = null; // null = まだ評価されていない

      // 各グループを評価
      for (let i = 0; i < filterGroups.length; i++) {
        const group = filterGroups[i];
        
        // グループ内の条件はすべてANDで結合
        let groupMatches = true;
        if (group.conditions.length === 0) {
          groupMatches = false; // 条件がないグループは除外
        } else {
          for (const condition of group.conditions) {
            let conditionMatches = false;

            // フィルタ条件の評価
            switch (condition.type) {
              case 'status':
                const status = entry.response.status;
                if (condition.value === '2xx') conditionMatches = status >= 200 && status < 300;
                else if (condition.value === '3xx') conditionMatches = status >= 300 && status < 400;
                else if (condition.value === '4xx') conditionMatches = status >= 400 && status < 500;
                else if (condition.value === '5xx') conditionMatches = status >= 500;
                else conditionMatches = status.toString() === condition.value;
                break;
              
              case 'method':
                conditionMatches = entry.request.method === condition.value;
                break;
              
              case 'url':
                conditionMatches = entry.request.url.toLowerCase().includes(condition.value.toLowerCase());
                break;
              
              case 'mime':
                const mimeType = entry.response.content.mimeType || '';
                conditionMatches = mimeType.toLowerCase().includes(condition.value.toLowerCase());
                break;
            }

            // グループ内の条件はANDで結合
            groupMatches = groupMatches && conditionMatches;
            if (!groupMatches) break; // 1つでも一致しなければ即座にfalse
          }
        }

        // グループ間の結合
        if (groupResult === null) {
          // 最初のグループ
          groupResult = groupMatches;
        } else {
          if (group.operator === 'and') {
            groupResult = groupResult && groupMatches;
          } else {
            groupResult = groupResult || groupMatches;
          }
        }
      }

      return groupResult === true;
    });
  }, [allEntries, filterGroups]);

  const handleEntrySelect = (harId: string, entry: Entry, forComparison: boolean = false) => {
    if (forComparison) {
      const harName = harFiles.find(f => f.id === harId)?.name || '';
      const comparisonEntry = { harId, harName, entry };
      
      // 既に選択されている場合は削除、されていない場合は追加（最大2つ）
      const existingIndex = comparisonEntries.findIndex(
        e => e.harId === harId && e.entry === entry
      );
      
      if (existingIndex >= 0) {
        // 既に選択されている場合は削除
        setComparisonEntries(prev => prev.filter((_, i) => i !== existingIndex));
      } else {
        // 新規追加（最大2つまで）
        if (comparisonEntries.length < 2) {
          setComparisonEntries(prev => [...prev, comparisonEntry]);
        } else {
          // 2つ選択済みの場合は最初のものを置き換え
          setComparisonEntries(prev => [prev[1], comparisonEntry]);
        }
      }
    } else {
      setSelectedEntry({ harId, entry });
    }
  };

  const handleListSelect = (index: number, forComparison: boolean = false) => {
    const selected = filteredEntries[index];
    if (selected) {
      if (forComparison) {
        const comparisonEntry = { harId: selected.harId, harName: selected.harName, entry: selected.entry };
        
        // 既に選択されている場合は削除、されていない場合は追加（最大2つ）
        const existingIndex = comparisonEntries.findIndex(
          e => e.harId === selected.harId && e.entry === selected.entry
        );
        
        if (existingIndex >= 0) {
          setComparisonEntries(prev => prev.filter((_, i) => i !== existingIndex));
        } else {
          if (comparisonEntries.length < 2) {
            setComparisonEntries(prev => [...prev, comparisonEntry]);
          } else {
            setComparisonEntries(prev => [prev[1], comparisonEntry]);
          }
        }
      } else {
        setSelectedEntry({ harId: selected.harId, entry: selected.entry });
      }
    }
  };

  const handleRemoveHarFile = (harId: string) => {
    setHarFiles(prev => prev.filter(f => f.id !== harId));
    if (selectedEntry?.harId === harId) {
      setSelectedEntry(null);
    }
    setComparisonEntries(prev => prev.filter(e => e.harId !== harId));
  };

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white border-b shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold text-gray-900">HAR Viewer</h1>
          <p className="text-sm text-gray-600 mt-1">複数HARファイル比較分析ツール</p>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6">
        {harFiles.length === 0 ? (
          <FileUpload onFilesLoad={handleFilesLoad} />
        ) : (
          <div className="space-y-6">
            {/* コントロールバー */}
            <div className="bg-white border rounded-lg p-4">
              <div className="flex justify-between items-center flex-wrap gap-4">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => {
                      setHarFiles([]);
                      setSelectedEntry(null);
                      setComparisonEntries([]);
                      setFilterGroups([]);
                    }}
                    className="px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
                  >
                    新しいファイルを読み込む
                  </button>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setViewMode('timeline')}
                      className={`px-4 py-2 rounded-md transition-colors ${
                        viewMode === 'timeline'
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      タイムライン表示
                    </button>
                    <button
                      onClick={() => setViewMode('list')}
                      className={`px-4 py-2 rounded-md transition-colors ${
                        viewMode === 'list'
                          ? 'bg-blue-600 text-white'
                          : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                      }`}
                    >
                      リスト表示
                    </button>
                  </div>
                </div>
                <div className="text-sm text-gray-600">
                  読み込み済み: {harFiles.length} ファイル
                </div>
              </div>

              {/* 読み込み済みファイル一覧 */}
              <div className="mt-4 pt-4 border-t">
                <div className="text-sm font-medium text-gray-700 mb-2">読み込み済みファイル:</div>
                <div className="flex flex-wrap gap-2">
                  {harFiles.map(harFile => (
                    <div
                      key={harFile.id}
                      className="flex items-center gap-2 px-3 py-1 rounded"
                      style={{ backgroundColor: `${harFile.color}20`, border: `2px solid ${harFile.color}` }}
                    >
                      <span className="text-sm font-medium text-gray-900">{harFile.name}</span>
                      <span className="text-xs text-gray-600">({harFile.entries.length}件)</span>
                      <button
                        onClick={() => handleRemoveHarFile(harFile.id)}
                        className="ml-1 text-gray-500 hover:text-red-600 text-sm"
                        title="削除"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* フィルタバー */}
            <FilterBar
              filterGroups={filterGroups}
              onFilterGroupsChange={setFilterGroups}
              totalCount={allEntries.length}
              filteredCount={filteredEntries.length}
            />

            {/* 比較分析 */}
            {comparisonEntries.length >= 2 && (
              <RequestComparison
                entries={comparisonEntries}
                onClear={() => setComparisonEntries([])}
              />
            )}

            {/* 比較モードの説明 */}
            {comparisonEntries.length > 0 && comparisonEntries.length < 2 && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <div className="flex items-center gap-2">
                  <span className="text-blue-600 font-medium">
                    比較モード: {comparisonEntries.length}/2 リクエスト選択済み
                  </span>
                  <span className="text-sm text-blue-600">
                    (Shift/Ctrl/Cmd + クリックで追加選択、もう1つ選択すると比較分析が表示されます)
                  </span>
                  <button
                    onClick={() => setComparisonEntries([])}
                    className="ml-auto px-2 py-1 text-xs bg-blue-200 text-blue-700 rounded hover:bg-blue-300"
                  >
                    キャンセル
                  </button>
                </div>
              </div>
            )}

            {/* メインコンテンツ */}
            {viewMode === 'timeline' ? (
              <div className="space-y-6">
                {/* タイムライン表示 */}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">タイムライン比較</h2>
                  <TimelineView
                    harFiles={harFiles.map(f => ({
                      id: f.id,
                      name: f.name,
                      color: f.color,
                      entries: f.entries,
                      pages: f.pages,
                    }))}
                    onEntrySelect={handleEntrySelect}
                    filteredEntries={filteredEntries}
                    comparisonEntries={comparisonEntries.map(e => ({ harId: e.harId, entry: e.entry }))}
                  />
                </div>

                {/* 選択されたリクエスト詳細 */}
                {selectedEntry && (
                  <div>
                    <h2 className="text-lg font-semibold text-gray-900 mb-4">
                      リクエスト詳細 ({harFiles.find(f => f.id === selectedEntry.harId)?.name})
                    </h2>
                    <RequestDetail entry={selectedEntry.entry} />
                  </div>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* リクエスト一覧 */}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">リクエスト一覧</h2>
                  <div className="border rounded-lg overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-gray-100 border-b">
                          <tr>
                            <th className="px-4 py-3 text-left font-semibold text-gray-700">ファイル</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-700">メソッド</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-700">URL</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-700">ステータス</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-700">サイズ</th>
                            <th className="px-4 py-3 text-left font-semibold text-gray-700">時間</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {filteredEntries.map((item, index) => {
                            const { harId, harName, entry, pageBgColor } = item;
                            const harFile = harFiles.find(f => f.id === harId);
                            const isSelected = selectedEntry?.harId === harId && 
                                            selectedEntry?.entry === entry;
                            const isInComparison = comparisonEntries.some(
                              ce => ce.harId === harId && ce.entry === entry
                            );
                            const url = new URL(entry.request.url);
                            const pathname = url.pathname;
                            
                            // ページ背景色を適用（選択状態や比較状態の場合は優先）
                            let bgClass = 'hover:bg-gray-50';
                            if (isInComparison) {
                              bgClass = 'bg-red-50 hover:bg-red-100 border-l-4 border-red-500';
                            } else if (isSelected) {
                              bgClass = 'bg-blue-50 hover:bg-blue-100';
                            } else if (pageBgColor) {
                              bgClass = `${pageBgColor} hover:opacity-80`;
                            }
                            
                            return (
                              <tr
                                key={`${harId}-${index}`}
                                onClick={(e) => {
                                  const forComparison = e.shiftKey || e.ctrlKey || e.metaKey;
                                  handleListSelect(index, forComparison);
                                }}
                                className={`cursor-pointer transition-colors ${bgClass}`}
                              >
                                <td className="px-4 py-3">
                                  <span
                                    className="inline-block px-2 py-1 rounded text-xs font-medium text-white"
                                    style={{ backgroundColor: harFile?.color || '#gray' }}
                                  >
                                    {harName}
                                  </span>
                                </td>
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
                    {filteredEntries.length === 0 && (
                      <div className="p-8 text-center text-gray-500">
                        リクエストがありません
                      </div>
                    )}
                  </div>
                </div>

                {/* リクエスト詳細 */}
                <div>
                  <h2 className="text-lg font-semibold text-gray-900 mb-4">リクエスト詳細</h2>
                  <RequestDetail entry={selectedEntry?.entry || null} />
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

