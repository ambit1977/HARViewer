import type { HAR, Entry } from '../types/har';

export function parseHARFile(content: string): HAR {
  try {
    const har = JSON.parse(content) as HAR;
    
    // 基本的なバリデーション
    if (!har.log || !har.log.entries) {
      throw new Error('Invalid HAR file: missing log.entries');
    }
    
    return har;
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error('Invalid JSON format');
    }
    throw error;
  }
}

export function getStatusColor(status: number): string {
  if (status >= 200 && status < 300) return 'text-green-600 bg-green-50';
  if (status >= 300 && status < 400) return 'text-blue-600 bg-blue-50';
  if (status >= 400 && status < 500) return 'text-yellow-600 bg-yellow-50';
  if (status >= 500) return 'text-red-600 bg-red-50';
  return 'text-gray-600 bg-gray-50';
}

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

export function formatTime(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(2)}s`;
}

export function getMethodColor(method: string): string {
  const colors: Record<string, string> = {
    GET: 'text-blue-600 bg-blue-50',
    POST: 'text-green-600 bg-green-50',
    PUT: 'text-yellow-600 bg-yellow-50',
    DELETE: 'text-red-600 bg-red-50',
    PATCH: 'text-purple-600 bg-purple-50',
    HEAD: 'text-gray-600 bg-gray-50',
    OPTIONS: 'text-indigo-600 bg-indigo-50',
  };
  return colors[method] || 'text-gray-600 bg-gray-50';
}

export function filterEntries(entries: Entry[], searchTerm: string, statusFilter: string, methodFilter: string): Entry[] {
  return entries.filter(entry => {
    // 検索フィルタ
    if (searchTerm) {
      const searchLower = searchTerm.toLowerCase();
      const matchesUrl = entry.request.url.toLowerCase().includes(searchLower);
      const matchesMethod = entry.request.method.toLowerCase().includes(searchLower);
      const matchesStatus = entry.response.status.toString().includes(searchTerm);
      if (!matchesUrl && !matchesMethod && !matchesStatus) {
        return false;
      }
    }
    
    // ステータスフィルタ
    if (statusFilter && statusFilter !== 'all') {
      const status = entry.response.status;
      if (statusFilter === '2xx' && (status < 200 || status >= 300)) return false;
      if (statusFilter === '3xx' && (status < 300 || status >= 400)) return false;
      if (statusFilter === '4xx' && (status < 400 || status >= 500)) return false;
      if (statusFilter === '5xx' && status < 500) return false;
    }
    
    // メソッドフィルタ
    if (methodFilter && methodFilter !== 'all') {
      if (entry.request.method !== methodFilter) return false;
    }
    
    return true;
  });
}

// タイムライン用のエントリ情報を計算
export interface TimelineEntry {
  entry: Entry;
  startTime: number; // 0秒基点での開始時刻（ミリ秒）
  endTime: number; // 0秒基点での終了時刻（ミリ秒）
  duration: number; // リクエストの所要時間（ミリ秒）
}

// HARファイルの最初のエントリの開始時刻を取得
export function getFirstEntryTime(entries: Entry[]): number {
  if (entries.length === 0) return 0;
  return new Date(entries[0].startedDateTime).getTime();
}

// エントリをタイムライン用に変換（0秒基点）
export function convertToTimelineEntries(entries: Entry[]): TimelineEntry[] {
  if (entries.length === 0) return [];
  
  const firstTime = getFirstEntryTime(entries);
  
  return entries.map(entry => {
    const startTime = new Date(entry.startedDateTime).getTime() - firstTime;
    const duration = entry.time;
    const endTime = startTime + duration;
    
    return {
      entry,
      startTime,
      endTime,
      duration,
    };
  });
}

// リクエスト種別に基づく色を取得
export function getRequestTypeColor(mimeType: string): string {
  if (!mimeType) return 'bg-gray-400';
  
  const type = mimeType.toLowerCase();
  if (type.includes('html')) return 'bg-blue-500';
  if (type.includes('javascript') || type.includes('js')) return 'bg-yellow-500';
  if (type.includes('css')) return 'bg-purple-500';
  if (type.includes('image')) return 'bg-green-500';
  if (type.includes('font')) return 'bg-pink-500';
  if (type.includes('json') || type.includes('xml')) return 'bg-orange-500';
  if (type.includes('video')) return 'bg-red-500';
  if (type.includes('audio')) return 'bg-indigo-500';
  return 'bg-gray-400';
}


