import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, Plus, Check, X } from 'lucide-react';
import { cn } from '../../utils/utils';

export interface ComboboxOption {
  id: string;
  label: string;
  sublabel?: string;
}

interface SearchableComboboxProps {
  id?: string;
  label?: string;
  value: string; // selected option id
  displayText?: string; // free text when creating new
  options: ComboboxOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  allowCreate?: boolean;
  createBadgeLabel?: string;
  onSelect: (id: string, option: ComboboxOption) => void;
  onCreateNew?: (typedText: string) => void;
  onClear?: () => void;
  isCreating?: boolean;
  className?: string;
}

export const SearchableCombobox: React.FC<SearchableComboboxProps> = ({
  id,
  label,
  value,
  displayText,
  options,
  placeholder = 'Type to search...',
  required = false,
  disabled = false,
  error,
  allowCreate = true,
  createBadgeLabel = 'New',
  onSelect,
  onCreateNew,
  onClear,
  isCreating = false,
  className,
}) => {
  const selectedOpt = options.find((o) => o.id === value);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const visibleValue = open ? query : (selectedOpt?.label || displayText || '');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel && o.sublabel.toLowerCase().includes(q))
    );
  }, [options, query]);

  const exactMatch = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return options.some((o) => o.label.trim().toLowerCase() === q);
  }, [options, query]);

  const showCreateOption = allowCreate && onCreateNew && query.trim().length > 0 && !exactMatch;

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [open]);

  const highlightMatch = (text: string, q: string) => {
    const trimmed = q.trim();
    if (!trimmed) return text;
    const idx = text.toLowerCase().indexOf(trimmed.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="rounded bg-[#F0F0F0] px-0.5 text-[#0A0A0A]">
          {text.slice(idx, idx + trimmed.length)}
        </mark>
        {text.slice(idx + trimmed.length)}
      </>
    );
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const total = filtered.length + (showCreateOption ? 1 : 0);
    if (e.key === 'Escape') {
      setOpen(false);
      setQuery('');
      inputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) setOpen(true);
      else setActiveIdx((i) => Math.min(total - 1, i + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(0, i - 1));
    } else if (e.key === 'Enter' && open) {
      e.preventDefault();
      if (activeIdx < filtered.length) {
        const opt = filtered[activeIdx];
        onSelect(opt.id, opt);
        setOpen(false);
        setQuery('');
      } else if (showCreateOption && onCreateNew) {
        onCreateNew(query.trim());
        setOpen(false);
        setQuery('');
      }
    }
  };

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {label && (
        <div className="mb-1 flex items-center justify-between">
          <label htmlFor={id} className="text-xs font-medium text-[#374151]">
            {label}
            {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
          </label>
          {isCreating && (
            <span className="rounded-full bg-[#F0F0F0] px-2 py-0.5 text-[10px] font-semibold text-[#0A0A0A]">
              {createBadgeLabel}
            </span>
          )}
        </div>
      )}

      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
        <input
          ref={inputRef}
          id={id}
          type="text"
          disabled={disabled}
          value={visibleValue}
          placeholder={placeholder}
          autoComplete="off"
          onFocus={() => {
            if (!disabled) {
              setQuery('');
              setOpen(true);
              setActiveIdx(0);
            }
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActiveIdx(0);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'h-10 w-full rounded-lg border bg-white pl-9 pr-8 text-sm text-[#111827] placeholder:text-[#94A3B8] transition-all duration-150 focus:outline-none',
            open
              ? 'border-[#111111] ring-2 ring-[#111111]/15'
              : error
              ? 'border-[#DC2626]'
              : isCreating
              ? 'border-[#111111] bg-[#F7F7F7]/40'
              : 'border-gray-300 hover:border-gray-400',
            disabled && 'cursor-not-allowed bg-gray-100 text-gray-500'
          )}
        />
        {(value || isCreating) && !disabled && onClear && (
          <button
            type="button"
            aria-label="Clear selection"
            onClick={() => {
              onClear();
              setQuery('');
              inputRef.current?.focus();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#94A3B8] hover:bg-gray-100 hover:text-[#374151]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && (
        <div className="animate-dropdown-in absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl">
          <ul className="max-h-60 overflow-y-auto py-1">
            {filtered.map((opt, idx) => {
              const isSelected = opt.id === value;
              const isHighlighted = idx === activeIdx;
              return (
                <li
                  key={opt.id}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSelect(opt.id, opt);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={cn(
                    'flex cursor-pointer items-center justify-between px-3 py-2 text-sm transition-colors',
                    isSelected
                      ? 'bg-[#F7F7F7] font-semibold text-[#0A0A0A]'
                      : isHighlighted
                      ? 'bg-[#F8FAFC] text-[#111827]'
                      : 'text-[#374151]'
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate">{highlightMatch(opt.label, query)}</div>
                    {opt.sublabel && (
                      <div className="truncate font-mono text-[11px] font-normal text-[#6B7280]">
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check className="ml-2 h-4 w-4 flex-shrink-0 text-[#111111]" />}
                </li>
              );
            })}

            {filtered.length === 0 && !showCreateOption && (
              <li className="px-3 py-3 text-center text-xs text-[#6B7280]">
                No matches found. Start typing a name to add.
              </li>
            )}

            {showCreateOption && (
              <li
                onMouseEnter={() => setActiveIdx(filtered.length)}
                onMouseDown={(e) => {
                  e.preventDefault();
                  onCreateNew!(query.trim());
                  setOpen(false);
                  setQuery('');
                }}
                className={cn(
                  'mx-1 mt-1 flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#CFCFCF] px-3 py-2 text-sm font-medium text-[#111111] transition-colors',
                  activeIdx === filtered.length ? 'bg-[#F7F7F7]' : 'bg-[#F8FAFC] hover:bg-[#F7F7F7]'
                )}
              >
                <Plus className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">
                  Create new: <strong>&ldquo;{query.trim()}&rdquo;</strong>
                </span>
              </li>
            )}
          </ul>
        </div>
      )}

      {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
};
