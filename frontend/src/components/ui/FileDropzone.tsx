import React, { useRef, useState } from 'react';
import { UploadCloud, FileText, X } from 'lucide-react';
import { cn } from '../../utils/utils';

interface FileDropzoneProps {
  label?: string;
  accept?: string;
  maxSizeMb?: number;
  multiple?: boolean;
  files: File[];
  onFilesChange: (files: File[]) => void;
  helperText?: string;
  error?: string;
  className?: string;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${Math.round(bytes / (1024 * 1024))} MB`;
}

export const FileDropzone: React.FC<FileDropzoneProps> = ({
  label,
  accept = '.pdf,.jpg,.jpeg,.png,.webp',
  maxSizeMb = 10,
  multiple = false,
  files,
  onFilesChange,
  helperText = 'PDF, JPG, PNG, or WEBP up to 10 MB',
  error,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const handleIncoming = (incomingList: FileList | null) => {
    if (!incomingList || incomingList.length === 0) return;
    setLocalError(null);
    const maxBytes = maxSizeMb * 1024 * 1024;
    const valid: File[] = [];

    for (const file of Array.from(incomingList)) {
      if (file.size > maxBytes) {
        setLocalError(`${file.name} exceeds ${maxSizeMb} MB limit.`);
        continue;
      }
      valid.push(file);
    }

    if (valid.length === 0) return;
    onFilesChange(multiple ? [...files, ...valid] : [valid[0]]);
  };

  const removeFile = (index: number) => {
    onFilesChange(files.filter((_, i) => i !== index));
  };

  const displayError = error || localError;

  return (
    <div className={cn('w-full', className)}>
      {label && (
        <label className="mb-1.5 block text-xs font-medium text-[#374151]">{label}</label>
      )}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleIncoming(e.dataTransfer.files);
        }}
        className={cn(
          'flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-6 text-center transition-colors duration-150',
          dragging
            ? 'border-[#111111] bg-[#F7F7F7] scale-[1.01]'
            : displayError
            ? 'border-[#DC2626] bg-[#FEF2F2]/50'
            : 'border-gray-300 bg-[#F9FAFB] hover:border-[#CFCFCF] hover:bg-[#F7F7F7]/40'
        )}
      >
        <div
          className={cn(
            'mb-2.5 flex h-11 w-11 items-center justify-center rounded-full transition-colors',
            dragging ? 'bg-[#F0F0F0] text-[#111111]' : 'bg-white text-[#111111] shadow-sm border border-gray-200'
          )}
        >
          <UploadCloud className="h-5 w-5" />
        </div>
        <p className="text-sm font-medium text-[#111827]">
          {dragging ? 'Drop your file here' : 'Drag and drop your file here'}
        </p>
        <p className="mt-0.5 text-xs text-[#6B7280]">{helperText}</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="mt-3 inline-flex items-center rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] shadow-xs hover:border-[#111111] hover:text-[#111111] transition-colors"
        >
          Choose File
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          onChange={(e) => {
            handleIncoming(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />
      </div>

      {files.length > 0 && (
        <ul className="mt-2.5 space-y-1.5">
          {files.map((file, idx) => (
            <li
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
            >
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 flex-shrink-0 text-[#111111]" />
                <span className="truncate font-medium text-[#111827]">{file.name}</span>
                <span className="flex-shrink-0 font-mono text-[10px] text-[#6B7280]">
                  {formatSize(file.size)}
                </span>
              </div>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => removeFile(idx)}
                className="ml-2 rounded p-1 text-[#94A3B8] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {displayError && <p className="mt-1.5 text-xs text-[#DC2626]">{displayError}</p>}
    </div>
  );
};
