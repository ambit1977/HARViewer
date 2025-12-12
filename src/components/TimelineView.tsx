import { useState, useMemo, useEffect, useRef } from 'react';
import type { Entry } from '../types/har';
import { 
  convertToTimelineEntries, 
  getRequestTypeColor, 
  formatBytes, 
  formatTime
} from '../utils/harParser';

interface HARFileData {
  id: string;
  name: string;
  color: string;
  entries: Entry[];
  pages?: Array<{ id: string; title: string; color: string }>;
}

interface TimelineViewProps {
  harFiles: HARFileData[];
  onEntrySelect?: (harId: string, entry: Entry, forComparison?: boolean) => void;
  filteredEntries?: Array<{ harId: string; entry: Entry }>;
  comparisonEntries?: Array<{ harId: string; entry: Entry }>;
}

interface TooltipData {
  entry: Entry;
  harName: string;
  startTime: number;
  endTime: number;
  mouseX: number;
  mouseY: number;
}

export function TimelineView({ harFiles, onEntrySelect, filteredEntries, comparisonEntries = [] }: TimelineViewProps) {
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);
  const [hoveredEntry, setHoveredEntry] = useState<{ harId: string; entryIndex: number } | null>(null);
  const [zoom, setZoom] = useState(1); // ズームレベル（1 = 100%）
  const timelineRef = useRef<HTMLDivElement>(null);
  const tooltipTimeoutRef = useRef<number | null>(null);

  // グローバルなマウスイベントでツールチップを消す
  useEffect(() => {
    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (!timelineRef.current) return;
      
      const rect = timelineRef.current.getBoundingClientRect();
      const isInsideTimeline = 
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      
      if (!isInsideTimeline && tooltip) {
        setTooltip(null);
        setHoveredEntry(null);
      }
    };

    const handleGlobalClick = (e: MouseEvent) => {
      if (!timelineRef.current || !tooltip) return;
      
      const rect = timelineRef.current.getBoundingClientRect();
      const isInsideTimeline = 
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      
      // タイムライン外をクリックしたらツールチップを消す
      if (!isInsideTimeline) {
        setTooltip(null);
        setHoveredEntry(null);
      }
    };

    if (tooltip) {
      window.addEventListener('mousemove', handleGlobalMouseMove);
      window.addEventListener('click', handleGlobalClick);
      
      return () => {
        window.removeEventListener('mousemove', handleGlobalMouseMove);
        window.removeEventListener('click', handleGlobalClick);
      };
    }
  }, [tooltip]);

  // 各HARファイルのタイムラインエントリを計算（フィルタリング対応）
  const timelineData = useMemo(() => {
    return harFiles.map(harFile => {
      // フィルタリングされたエントリがある場合はそれを使用、なければ全エントリを使用
      const entriesToUse = filteredEntries
        ? filteredEntries
            .filter(item => item.harId === harFile.id)
            .map(item => item.entry)
        : harFile.entries;
      
      return {
        ...harFile,
        timelineEntries: convertToTimelineEntries(entriesToUse),
      };
    });
  }, [harFiles, filteredEntries]);

  // 全体の最大時間を計算
  const maxTime = useMemo(() => {
    let max = 0;
    timelineData.forEach(({ timelineEntries }) => {
      timelineEntries.forEach(({ endTime }) => {
        if (endTime > max) max = endTime;
      });
    });
    return max;
  }, [timelineData]);

  // タイムラインの高さ（各HARファイルごとに1行）
  const rowHeight = 50;
  const timelineHeight = timelineData.length * rowHeight;
  const basePixelsPerMs = 0.05; // ベースのピクセル/ミリ秒の比率
  const pixelsPerMs = basePixelsPerMs * zoom; // ズームに応じたピクセル/ミリ秒の比率

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (tooltip) {
      setTooltip({
        ...tooltip,
        mouseX: e.clientX,
        mouseY: e.clientY,
      });
    }
  };

  // マウスホイールでのズームは無効化（Macのトラックパッドでのスクロールと競合するため）
  // const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
  //   e.preventDefault();
  //   const delta = e.deltaY > 0 ? -0.1 : 0.1;
  //   setZoom(prev => Math.max(0.1, Math.min(20, prev + delta)));
  // };

  const handleEntryMouseEnter = (
    e: React.MouseEvent<SVGRectElement>,
    entry: Entry,
    harName: string,
    startTime: number,
    endTime: number
  ) => {
    // 既存のタイムアウトをクリア
    if (tooltipTimeoutRef.current) {
      clearTimeout(tooltipTimeoutRef.current);
      tooltipTimeoutRef.current = null;
    }
    
    setTooltip({
      entry,
      harName,
      startTime,
      endTime,
      mouseX: e.clientX,
      mouseY: e.clientY,
    });
  };

  const handleEntryMouseLeave = () => {
    // 少し遅延させて消す（ツールチップに移動する時間を与える）
    tooltipTimeoutRef.current = window.setTimeout(() => {
      setTooltip(null);
      setHoveredEntry(null);
      tooltipTimeoutRef.current = null;
    }, 100);
  };

  const handleEntryClick = (harId: string, entry: Entry) => {
    if (onEntrySelect) {
      onEntrySelect(harId, entry);
    }
  };

  // 時間軸の目盛りを生成（ズームに応じて調整）
  const timeMarkers = useMemo(() => {
    const markers = [];
    // ズームレベルに応じて適切な間隔を選択
    let interval = 1000; // デフォルト1秒
    if (maxTime > 60000) {
      interval = zoom < 0.5 ? 10000 : zoom < 1 ? 5000 : 2000;
    } else if (maxTime > 10000) {
      interval = zoom < 0.5 ? 5000 : zoom < 1 ? 2000 : 1000;
    } else {
      interval = zoom < 0.5 ? 2000 : zoom < 1 ? 1000 : 500;
    }
    
    for (let time = 0; time <= maxTime; time += interval) {
      markers.push(time);
    }
    return markers;
  }, [maxTime, zoom]);

  if (harFiles.length === 0) {
    return (
      <div className="border rounded-lg p-8 text-center text-gray-500">
        HARファイルを読み込んでください
      </div>
    );
  }

  return (
    <div className="border rounded-lg bg-white overflow-hidden">
      {/* コントロールバー */}
      <div className="bg-gray-50 border-b px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-4">
          <label className="text-sm font-medium text-gray-700">
            ズーム:
            <input
              type="range"
              min="0.1"
              max="20"
              step="0.1"
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="ml-2 w-32"
            />
            <span className="ml-2 text-gray-600">{(zoom * 100).toFixed(0)}%</span>
          </label>
          <button
            onClick={() => setZoom(1)}
            className="px-3 py-1 text-sm bg-white border rounded hover:bg-gray-50"
          >
            ズームリセット
          </button>
        </div>
        <div className="text-sm text-gray-600">
          最大時間: {formatTime(maxTime)}
        </div>
      </div>

      {/* タイムライン表示 */}
      <div 
        ref={timelineRef}
        className="overflow-x-auto overflow-y-auto" 
        style={{ maxHeight: '600px' }}
        onMouseLeave={() => {
          if (tooltipTimeoutRef.current) {
            clearTimeout(tooltipTimeoutRef.current);
            tooltipTimeoutRef.current = null;
          }
          setTooltip(null);
          setHoveredEntry(null);
        }}
      >
        <svg
          width={Math.max(1200, maxTime * pixelsPerMs + 200)}
          height={timelineHeight + 100}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => {
            if (tooltipTimeoutRef.current) {
              clearTimeout(tooltipTimeoutRef.current);
              tooltipTimeoutRef.current = null;
            }
            setTooltip(null);
            setHoveredEntry(null);
          }}
          className="cursor-crosshair"
        >
          {/* 時間軸 */}
          <g transform="translate(150, 0)">
            {timeMarkers.map((time) => {
              const x = time * pixelsPerMs;
              return (
                <g key={time}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={timelineHeight}
                    stroke="#e5e7eb"
                    strokeWidth={1}
                  />
                  <text
                    x={x}
                    y={timelineHeight + 20}
                    textAnchor="middle"
                    className="text-xs fill-gray-600"
                  >
                    {formatTime(time)}
                  </text>
                </g>
              );
            })}
          </g>

          {/* 各HARファイルの行 */}
          {timelineData.map((harData, harIndex) => {
            const y = harIndex * rowHeight + 20;
            
            return (
              <g key={harData.id}>
                {/* 行全体の背景（ページごとの色分け用、後で上書きされる） */}
                <rect
                  x={150}
                  y={y}
                  width={Math.max(1200, maxTime * pixelsPerMs + 200) - 150}
                  height={rowHeight - 4}
                  fill="#ffffff"
                  fillOpacity={0}
                  rx={0}
                />
                
                {/* HARファイル名ラベル */}
                <rect
                  x={0}
                  y={y}
                  width={150}
                  height={rowHeight - 4}
                  fill={harData.color}
                  fillOpacity={0.2}
                  stroke={harData.color}
                  strokeWidth={2}
                  rx={4}
                />
                <text
                  x={75}
                  y={y + rowHeight / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="text-sm font-medium fill-gray-900"
                >
                  {harData.name}
                </text>

                {/* リクエストバー */}
                {harData.timelineEntries.map((timelineEntry, entryIndex) => {
                  const { entry, startTime, endTime, duration } = timelineEntry;
                  const x = 150 + startTime * pixelsPerMs;
                  const width = Math.max(3, duration * pixelsPerMs);
                  
                  // サイズに応じて高さを調整（最大サイズを基準に正規化）
                  const maxSize = Math.max(...harData.timelineEntries.map(e => e.entry.response.bodySize), 1);
                  const sizeRatio = entry.response.bodySize / maxSize;
                  const baseHeight = rowHeight - 8;
                  const entryHeight = Math.max(8, baseHeight * (0.3 + sizeRatio * 0.7));
                  const entryY = y + (rowHeight - entryHeight) / 2;
                  
                  const mimeType = entry.response.content.mimeType || '';
                  // MIMEタイプの色のみを使用（HARファイルの色は使用しない）
                  const mimeColor = getRequestTypeColor(mimeType); // MIMEタイプの色（Tailwindクラス）
                  // MIMEタイプの色を実際の色値に変換して使用
                  const mimeColorMap: Record<string, string> = {
                    'bg-blue-500': '#3b82f6',
                    'bg-yellow-500': '#eab308',
                    'bg-purple-500': '#a855f7',
                    'bg-green-500': '#22c55e',
                    'bg-pink-500': '#ec4899',
                    'bg-orange-500': '#f97316',
                    'bg-red-500': '#ef4444',
                    'bg-indigo-500': '#6366f1',
                    'bg-gray-400': '#9ca3af',
                  };
                  const color = mimeColorMap[mimeColor] || '#9ca3af';
                  const isHovered = hoveredEntry?.harId === harData.id && 
                                   hoveredEntry?.entryIndex === entryIndex;
                  const isInComparison = comparisonEntries.some(
                    ce => ce.harId === harData.id && ce.entry === entry
                  );
                  
                  // ページ背景色を取得（タイムラインでは行全体の背景として表示）
                  const page = harData.pages?.find(p => p.id === entry.pageref);

                  // ページ背景色のマッピング（Tailwindクラスから色値へ）
                  const pageBgColorMap: Record<string, string> = {
                    'bg-blue-50': '#dbeafe',
                    'bg-green-50': '#dcfce7',
                    'bg-yellow-50': '#fef9c3',
                    'bg-red-50': '#fee2e2',
                    'bg-purple-50': '#f3e8ff',
                    'bg-pink-50': '#fce7f3',
                    'bg-cyan-50': '#cffafe',
                    'bg-orange-50': '#ffedd5',
                    'bg-indigo-50': '#e0e7ff',
                    'bg-teal-50': '#f0fdfa',
                    'bg-lime-50': '#f7fee7',
                    'bg-emerald-50': '#d1fae5',
                  };
                  const pageBgColor = page?.color ? pageBgColorMap[page.color] || '#ffffff' : undefined;
                  
                  return (
                    <g key={entryIndex}>
                      {/* ページ背景（リクエストバーの下に表示） */}
                      {pageBgColor && (
                        <rect
                          x={x}
                          y={y}
                          width={width}
                          height={rowHeight - 4}
                          fill={pageBgColor}
                          fillOpacity={0.3}
                          rx={2}
                        />
                      )}
                      
                      <rect
                        x={x}
                        y={entryY}
                        width={width}
                        height={entryHeight}
                        fill={color}
                        fillOpacity={isHovered ? 0.9 : isInComparison ? 0.85 : 0.7}
                        stroke={isInComparison ? '#ff6b6b' : isHovered ? '#000' : '#fff'}
                        strokeWidth={isInComparison ? 3 : isHovered ? 2 : 1}
                        rx={3}
                        onMouseEnter={(e) => {
                          if (tooltipTimeoutRef.current) {
                            clearTimeout(tooltipTimeoutRef.current);
                            tooltipTimeoutRef.current = null;
                          }
                          handleEntryMouseEnter(e, entry, harData.name, startTime, endTime);
                          setHoveredEntry({ harId: harData.id, entryIndex });
                        }}
                        onMouseLeave={() => {
                          handleEntryMouseLeave();
                          setHoveredEntry(null);
                        }}
                        onClick={(e) => {
                          const forComparison = e.shiftKey || e.ctrlKey || e.metaKey;
                          if (forComparison && onEntrySelect) {
                            onEntrySelect(harData.id, entry, true);
                          } else {
                            handleEntryClick(harData.id, entry);
                          }
                        }}
                        className="cursor-pointer transition-all"
                        style={{ filter: isHovered ? 'brightness(1.2) drop-shadow(0 2px 4px rgba(0,0,0,0.3))' : 'none' }}
                      />
                      {/* メソッドラベル（幅が十分な場合のみ表示） */}
                      {width > 50 && entryHeight > 15 && (
                        <text
                          x={x + width / 2}
                          y={entryY + entryHeight / 2}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="text-xs font-medium fill-white"
                          style={{ 
                            textShadow: '0 1px 3px rgba(0,0,0,0.8)',
                            pointerEvents: 'none'
                          }}
                        >
                          {entry.request.method}
                        </text>
                      )}
                      {/* ステータスコード表示（幅が十分な場合のみ表示） */}
                      {width > 80 && entryHeight > 20 && (
                        <text
                          x={x + width / 2}
                          y={entryY + entryHeight / 2 + 12}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          className="text-xs font-medium fill-white"
                          style={{ 
                            textShadow: '0 1px 3px rgba(0,0,0,0.8)',
                            pointerEvents: 'none'
                          }}
                        >
                          {entry.response.status}
                        </text>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>

        {/* ツールチップ */}
        {tooltip && (
          <div
            className="fixed bg-gray-900 text-white p-3 rounded-lg shadow-lg z-50 border border-gray-700"
            style={{
              left: `${tooltip.mouseX + 15}px`,
              top: `${tooltip.mouseY - 10}px`,
              transform: 'translateY(-100%)',
              maxWidth: '400px',
            }}
          >
            <div className="flex justify-between items-start mb-2">
              <div className="text-sm space-y-1 flex-1">
                <div className="font-semibold text-blue-300">{tooltip.harName}</div>
                <div className="text-xs text-gray-300">
                  {tooltip.entry.request.method} {tooltip.entry.request.url}
                </div>
                <div className="text-xs">
                  <span className="text-gray-400">ステータス: </span>
                  <span className={tooltip.entry.response.status >= 400 ? 'text-red-300' : 'text-green-300'}>
                    {tooltip.entry.response.status} {tooltip.entry.response.statusText}
                  </span>
                </div>
                <div className="text-xs">
                  <span className="text-gray-400">サイズ: </span>
                  {formatBytes(tooltip.entry.response.bodySize)}
                </div>
                <div className="text-xs">
                  <span className="text-gray-400">時間: </span>
                  {formatTime(tooltip.entry.time)} ({formatTime(tooltip.startTime)} - {formatTime(tooltip.endTime)})
                </div>
                <div className="text-xs">
                  <span className="text-gray-400">MIME: </span>
                  {tooltip.entry.response.content.mimeType || 'unknown'}
                </div>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (tooltipTimeoutRef.current) {
                    clearTimeout(tooltipTimeoutRef.current);
                    tooltipTimeoutRef.current = null;
                  }
                  setTooltip(null);
                  setHoveredEntry(null);
                }}
                className="ml-2 text-gray-400 hover:text-white transition-colors text-xl leading-none"
                title="閉じる"
                style={{ fontSize: '20px', lineHeight: '1' }}
              >
                ×
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 凡例 */}
      <div className="bg-gray-50 border-t px-4 py-3">
        <div className="flex items-center gap-6 flex-wrap">
          <span className="text-sm font-medium text-gray-700">凡例:</span>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-blue-500 rounded"></div>
            <span className="text-xs text-gray-600">HTML</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-yellow-500 rounded"></div>
            <span className="text-xs text-gray-600">JavaScript</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-purple-500 rounded"></div>
            <span className="text-xs text-gray-600">CSS</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-green-500 rounded"></div>
            <span className="text-xs text-gray-600">画像</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-orange-500 rounded"></div>
            <span className="text-xs text-gray-600">JSON/XML</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 bg-gray-400 rounded"></div>
            <span className="text-xs text-gray-600">その他</span>
          </div>
        </div>
      </div>
    </div>
  );
}
