import { useState } from 'react';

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

interface FilterBarProps {
  filterGroups: FilterGroup[];
  onFilterGroupsChange: (groups: FilterGroup[]) => void;
  totalCount: number;
  filteredCount: number;
}

// フィルタグループをJSON形式でエクスポート
function exportFilterGroupsToJson(filterGroups: FilterGroup[]): string {
  return JSON.stringify(filterGroups, null, 2);
}

// JSON形式のフィルタグループをインポート
function importFilterGroupsFromJson(json: string): FilterGroup[] {
  try {
    const parsed = JSON.parse(json);
    if (!Array.isArray(parsed)) {
      throw new Error('フィルタグループは配列形式である必要があります');
    }
    
    // バリデーション
    for (const group of parsed) {
      if (!group.id || !group.hasOwnProperty('operator') || !Array.isArray(group.conditions)) {
        throw new Error('無効なフィルタグループの形式です');
      }
      if (!['or', 'and'].includes(group.operator)) {
        throw new Error(`無効な演算子: ${group.operator}`);
      }
      
      for (const condition of group.conditions) {
        if (!condition.id || !condition.type || !condition.hasOwnProperty('value')) {
          throw new Error('無効なフィルタ条件の形式です');
        }
        if (!['status', 'method', 'url', 'mime'].includes(condition.type)) {
          throw new Error(`無効なフィルタタイプ: ${condition.type}`);
        }
      }
    }
    
    return parsed;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('無効なJSON形式です');
    }
    throw error;
  }
}

export function FilterBar({
  filterGroups,
  onFilterGroupsChange,
  totalCount,
  filteredCount,
}: FilterBarProps) {
  const [showImportModal, setShowImportModal] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);

  // エクスポート機能
  const handleExport = () => {
    const json = exportFilterGroupsToJson(filterGroups);
    navigator.clipboard.writeText(json).then(() => {
      alert('フィルタ条件をクリップボードにコピーしました');
    }).catch(() => {
      alert('クリップボードへのコピーに失敗しました');
    });
  };

  // ローカルストレージに保存
  const handleSave = () => {
    try {
      const json = exportFilterGroupsToJson(filterGroups);
      localStorage.setItem('harviewer_filter_groups', json);
      alert('フィルタ条件を保存しました');
    } catch (error) {
      alert('保存に失敗しました');
    }
  };

  // ローカルストレージから読み込み
  const handleLoad = () => {
    try {
      const saved = localStorage.getItem('harviewer_filter_groups');
      if (!saved) {
        alert('保存されたフィルタ条件がありません');
        return;
      }
      const loadedGroups = importFilterGroupsFromJson(saved);
      onFilterGroupsChange(loadedGroups);
      alert('フィルタ条件を読み込みました');
    } catch (error) {
      alert(`読み込みに失敗しました: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  // インポートモーダルを開く
  const handleOpenImport = () => {
    setShowImportModal(true);
    setImportJson('');
    setImportError(null);
  };

  // JSONをインポート
  const handleImport = () => {
    try {
      setImportError(null);
      const importedGroups = importFilterGroupsFromJson(importJson);
      onFilterGroupsChange(importedGroups);
      setShowImportModal(false);
      setImportJson('');
      alert('フィルタ条件をインポートしました');
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Unknown error');
    }
  };

  const addGroup = () => {
    const newGroup: FilterGroup = {
      id: `group-${Date.now()}-${Math.random()}`,
      operator: 'and',
      conditions: [],
    };
    onFilterGroupsChange([...filterGroups, newGroup]);
  };

  const removeGroup = (groupId: string) => {
    onFilterGroupsChange(filterGroups.filter(g => g.id !== groupId));
  };

  const updateGroup = (groupId: string, updates: Partial<FilterGroup>) => {
    onFilterGroupsChange(
      filterGroups.map(g => g.id === groupId ? { ...g, ...updates } : g)
    );
  };

  const addCondition = (groupId: string) => {
    const newCondition: FilterCondition = {
      id: `condition-${Date.now()}-${Math.random()}`,
      type: 'status',
      value: '',
    };
    updateGroup(groupId, {
      conditions: [...filterGroups.find(g => g.id === groupId)!.conditions, newCondition],
    });
  };

  const removeCondition = (groupId: string, conditionId: string) => {
    const group = filterGroups.find(g => g.id === groupId);
    if (group) {
      updateGroup(groupId, {
        conditions: group.conditions.filter(c => c.id !== conditionId),
      });
    }
  };

  const updateCondition = (
    groupId: string,
    conditionId: string,
    updates: Partial<FilterCondition>
  ) => {
    const group = filterGroups.find(g => g.id === groupId);
    if (group) {
      updateGroup(groupId, {
        conditions: group.conditions.map(c =>
          c.id === conditionId ? { ...c, ...updates } : c
        ),
      });
    }
  };

  const getFilterTypeOptions = (type: FilterCondition['type']) => {
    switch (type) {
      case 'status':
        return (
          <>
            <option value="2xx">2xx (成功)</option>
            <option value="3xx">3xx (リダイレクト)</option>
            <option value="4xx">4xx (クライアントエラー)</option>
            <option value="5xx">5xx (サーバーエラー)</option>
          </>
        );
      case 'method':
        return (
          <>
            <option value="GET">GET</option>
            <option value="POST">POST</option>
            <option value="PUT">PUT</option>
            <option value="DELETE">DELETE</option>
            <option value="PATCH">PATCH</option>
            <option value="HEAD">HEAD</option>
            <option value="OPTIONS">OPTIONS</option>
          </>
        );
      case 'url':
      case 'mime':
        return null; // テキスト入力
      default:
        return null;
    }
  };

  return (
    <div className="bg-white border rounded-lg p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-gray-700">フィルタ条件</h3>
          <p className="text-xs text-gray-500 mt-1">
            グループ内の条件はAND、グループ間はOR/ANDで結合されます
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExport}
            className="px-3 py-1.5 text-sm bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
            title="フィルタ条件をJSON形式でクリップボードにコピー"
          >
            📋 コピー
          </button>
          <button
            onClick={handleOpenImport}
            className="px-3 py-1.5 text-sm bg-purple-600 text-white rounded-md hover:bg-purple-700 transition-colors"
            title="JSON形式のフィルタ条件をペーストしてインポート"
          >
            📥 ペースト
          </button>
          <button
            onClick={handleSave}
            className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
            title="フィルタ条件をローカルストレージに保存"
          >
            💾 保存
          </button>
          <button
            onClick={handleLoad}
            className="px-3 py-1.5 text-sm bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors"
            title="ローカルストレージからフィルタ条件を読み込み"
          >
            📂 読み込み
          </button>
          <button
            onClick={addGroup}
            className="px-3 py-1.5 text-sm bg-gray-600 text-white rounded-md hover:bg-gray-700 transition-colors"
          >
            + グループを追加
          </button>
        </div>
      </div>

      {filterGroups.length === 0 ? (
        <div className="text-sm text-gray-500 text-center py-4">
          フィルタグループがありません。グループを追加してフィルタリングしてください。
        </div>
      ) : (
        <div className="space-y-4">
          {filterGroups.map((group, groupIndex) => (
            <div
              key={group.id}
              className="border-2 border-gray-300 rounded-lg p-4 bg-gray-50"
            >
              {/* グループヘッダー */}
              <div className="flex items-center justify-between mb-3 pb-3 border-b border-gray-300">
                <div className="flex items-center gap-3">
                  {groupIndex > 0 && (
                    <select
                      value={group.operator}
                      onChange={(e) =>
                        updateGroup(group.id, {
                          operator: e.target.value as 'or' | 'and',
                        })
                      }
                      className="px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                      title="グループ間の演算子"
                    >
                      <option value="and">AND</option>
                      <option value="or">OR</option>
                    </select>
                  )}
                  <span className="text-sm font-semibold text-gray-700">
                    グループ {groupIndex + 1}
                    {groupIndex === 0 && <span className="text-xs text-gray-500 ml-2">(最初のグループ)</span>}
                  </span>
                  <span className="text-xs text-gray-500">
                    (グループ内の条件はすべてAND)
                  </span>
                </div>
                <button
                  onClick={() => removeGroup(group.id)}
                  className="px-2 py-1 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                  title="グループを削除"
                >
                  × グループを削除
                </button>
              </div>

              {/* グループ内の条件 */}
              {group.conditions.length === 0 ? (
                <div className="text-sm text-gray-500 text-center py-2">
                  条件がありません。条件を追加してください。
                </div>
              ) : (
                <div className="space-y-2">
                  {group.conditions.map((condition, conditionIndex) => (
                    <div
                      key={condition.id}
                      className="flex items-center gap-3 p-2 bg-white rounded border border-gray-200"
                    >
                      {conditionIndex > 0 && (
                        <span className="text-xs font-medium text-gray-400 px-2">
                          AND
                        </span>
                      )}

                      {/* フィルタタイプ選択 */}
                      <select
                        value={condition.type}
                        onChange={(e) =>
                          updateCondition(group.id, condition.id, {
                            type: e.target.value as FilterCondition['type'],
                            value: '', // タイプ変更時は値をリセット
                          })
                        }
                        className="px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white min-w-[120px]"
                        title="フィルタタイプ"
                      >
                        <option value="status">ステータス</option>
                        <option value="method">メソッド</option>
                        <option value="url">URL</option>
                        <option value="mime">MIMEタイプ</option>
                      </select>

                      {/* 値の入力 */}
                      {condition.type === 'url' || condition.type === 'mime' ? (
                        <input
                          type="text"
                          value={condition.value}
                          onChange={(e) =>
                            updateCondition(group.id, condition.id, {
                              value: e.target.value,
                            })
                          }
                          placeholder={
                            condition.type === 'url'
                              ? 'URLの一部を入力...'
                              : 'MIMEタイプを入力...'
                          }
                          className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                        />
                      ) : (
                        <select
                          value={condition.value}
                          onChange={(e) =>
                            updateCondition(group.id, condition.id, {
                              value: e.target.value,
                            })
                          }
                          className="flex-1 px-3 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                          title="フィルタ値"
                        >
                          <option value="">選択してください</option>
                          {getFilterTypeOptions(condition.type)}
                        </select>
                      )}

                      {/* 削除ボタン */}
                      <button
                        onClick={() => removeCondition(group.id, condition.id)}
                        className="px-2 py-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="条件を削除"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {/* 条件追加ボタン */}
              <button
                onClick={() => addCondition(group.id)}
                className="mt-3 px-3 py-1.5 text-sm bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors w-full"
              >
                + 条件を追加
              </button>
            </div>
          ))}
        </div>
      )}

      {/* カウント表示 */}
      <div className="text-sm text-gray-600 pt-2 border-t">
        表示中: <span className="font-medium">{filteredCount}</span> / 
        合計: <span className="font-medium">{totalCount}</span>
      </div>

      {/* インポートモーダル */}
      {showImportModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[80vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">フィルタ条件をインポート</h3>
            <p className="text-sm text-gray-600 mb-4">
              JSON形式のフィルタ条件を貼り付けてください
            </p>
            <textarea
              value={importJson}
              onChange={(e) => {
                setImportJson(e.target.value);
                setImportError(null);
              }}
              placeholder='[{"id":"...","operator":"and","conditions":[{"id":"...","type":"status","value":"2xx"}]},...]'
              className="w-full h-64 p-3 border border-gray-300 rounded-md font-mono text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {importError && (
              <div className="mt-2 p-2 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                エラー: {importError}
              </div>
            )}
            <div className="flex justify-end gap-2 mt-4">
              <button
                onClick={() => {
                  setShowImportModal(false);
                  setImportJson('');
                  setImportError(null);
                }}
                className="px-4 py-2 text-sm bg-gray-200 text-gray-700 rounded-md hover:bg-gray-300 transition-colors"
              >
                キャンセル
              </button>
              <button
                onClick={handleImport}
                className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
              >
                インポート
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
