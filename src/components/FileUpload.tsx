import { useRef, useState } from 'react';

interface FileUploadProps {
  onFilesLoad: (files: Array<{ name: string; content: string }>) => void;
}

export function FileUpload({ onFilesLoad }: FileUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = async (fileList: FileList) => {
    const harFiles: File[] = [];
    
    for (let i = 0; i < fileList.length; i++) {
      const file = fileList[i];
      if (file.name.endsWith('.har') || file.type.includes('json')) {
        harFiles.push(file);
      }
    }

    if (harFiles.length === 0) {
      alert('HARファイルを選択してください');
      return;
    }

    try {
      const fileContents = await Promise.all(
        harFiles.map((file) => {
          return new Promise<{ name: string; content: string }>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => {
              const content = e.target?.result as string;
              resolve({ name: file.name, content });
            };
            reader.onerror = () => {
              reject(new Error(`ファイル ${file.name} の読み込みに失敗しました`));
            };
            reader.readAsText(file);
          });
        })
      );
      
      onFilesLoad(fileContents);
    } catch (error) {
      alert(error instanceof Error ? error.message : 'ファイルの読み込みに失敗しました');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFiles(files);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFiles(files);
    }
  };

  return (
    <div
      className={`border-2 border-dashed rounded-lg p-12 text-center transition-colors ${
        isDragging
          ? 'border-blue-500 bg-blue-50'
          : 'border-gray-300 bg-gray-50 hover:border-gray-400'
      }`}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".har,application/json"
        onChange={handleFileSelect}
        multiple
        className="hidden"
      />
      <div className="space-y-4">
        <svg
          className="mx-auto h-12 w-12 text-gray-400"
          stroke="currentColor"
          fill="none"
          viewBox="0 0 48 48"
        >
          <path
            d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8m-12 4h.02"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <div>
          <p className="text-lg font-medium text-gray-700">
            HARファイルをドラッグ&ドロップ（複数選択可）
          </p>
          <p className="text-sm text-gray-500 mt-2">
            または
          </p>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
          >
            ファイルを選択（複数可）
          </button>
        </div>
      </div>
    </div>
  );
}


