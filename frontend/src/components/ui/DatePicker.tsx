import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { cn } from '../../utils/utils';

interface DatePickerProps {
  id?: string;
  name?: string;
  label?: string;
  value: string; // YYYY-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  error?: string;
  size?: 'sm' | 'md';
  className?: string;
  clearable?: boolean;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function parseIsoDate(str: string): Date | null {
  if (!str) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(d.getTime()) ? null : d;
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplay(str: string): string {
  const d = parseIsoDate(str);
  if (!d) return '';
  return `${String(d.getDate()).padStart(2, '0')} ${SHORT_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

export const DatePicker: React.FC<DatePickerProps> = ({
  id,
  name,
  label,
  value,
  onChange,
  placeholder = 'Select date',
  required = false,
  disabled = false,
  error,
  size = 'md',
  className,
  clearable = true,
}) => {
  const [open, setOpen] = useState(false);
  const initialDate = parseIsoDate(value) || new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const parsed = parseIsoDate(value);
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthDays = new Date(viewYear, viewMonth, 0).getDate();
    const cells: Array<{ date: Date; inMonth: boolean }> = [];

    for (let i = firstDay - 1; i >= 0; i--) {
      cells.push({ date: new Date(viewYear, viewMonth - 1, prevMonthDays - i), inMonth: false });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push({ date: new Date(viewYear, viewMonth, day), inMonth: true });
    }
    const rem = 42 - cells.length;
    for (let day = 1; day <= rem; day++) {
      cells.push({ date: new Date(viewYear, viewMonth + 1, day), inMonth: false });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const todayIso = toIsoDate(new Date());
  const selectedIso = value ? value.slice(0, 10) : '';

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-xs font-medium text-[#374151]">
          {label}
          {required && <span className="ml-0.5 text-[#DC2626]">*</span>}
        </label>
      )}
      {name && <input type="hidden" name={name} value={value} />}
      <div className="relative">
        <button
          id={id}
          type="button"
          disabled={disabled}
          onClick={() => !disabled && setOpen((v) => !v)}
          className={cn(
            'flex w-full items-center justify-between rounded-lg border bg-white text-left transition-all duration-150',
            size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm',
            open
              ? 'border-[#2563EB] ring-2 ring-[#2563EB]/15'
              : error
              ? 'border-[#DC2626]'
              : 'border-gray-300 hover:border-gray-400',
            disabled && 'cursor-not-allowed bg-gray-100 text-gray-500'
          )}
        >
          <span className={cn('flex items-center gap-2 truncate', value ? 'font-mono text-[#111827]' : 'text-[#94A3B8]')}>
            <Calendar className={cn('h-4 w-4 flex-shrink-0', open ? 'text-[#2563EB]' : 'text-[#6B7280]')} />
            <span>{value ? formatDisplay(value) : placeholder}</span>
          </span>
          {clearable && value && !disabled && !required && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded p-0.5 text-[#94A3B8] hover:bg-gray-100 hover:text-[#374151]"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      </div>

      {open && (
        <div className="animate-dropdown-in absolute left-0 z-50 mt-1.5 w-[280px] rounded-xl border border-gray-200 bg-white p-3 shadow-xl">
          {/* Header */}
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Previous month"
              className="rounded-lg p-1.5 text-[#374151] hover:bg-[#F3F4F6]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="text-sm font-semibold text-[#111827]">
              {MONTHS[viewMonth]} {viewYear}
            </div>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Next month"
              className="rounded-lg p-1.5 text-[#374151] hover:bg-[#F3F4F6]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday row */}
          <div className="mb-1 grid grid-cols-7 gap-0.5 text-center">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1 text-[10px] font-semibold uppercase text-[#94A3B8]">
                {wd}
              </div>
            ))}
          </div>

          {/* Days grid */}
          <div className="grid grid-cols-7 gap-0.5">
            {calendarDays.map((cell) => {
              const iso = toIsoDate(cell.date);
              const isSelected = iso === selectedIso;
              const isToday = iso === todayIso;
              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => {
                    onChange(iso);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex h-8 w-full items-center justify-center rounded-lg text-xs font-medium transition-colors',
                    isSelected
                      ? 'bg-[#2563EB] font-semibold text-white shadow-sm'
                      : isToday
                      ? 'bg-[#EFF6FF] font-semibold text-[#2563EB] ring-1 ring-[#BFDBFE]'
                      : cell.inMonth
                      ? 'text-[#111827] hover:bg-[#F3F4F6]'
                      : 'text-[#CBD5E1] hover:bg-[#F9FAFB]'
                  )}
                >
                  {cell.date.getDate()}
                </button>
              );
            })}
          </div>

          {/* Footer */}
          <div className="mt-3 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs">
            <button
              type="button"
              onClick={() => {
                onChange(todayIso);
                setOpen(false);
              }}
              className="font-semibold text-[#2563EB] hover:underline"
            >
              Today
            </button>
            {clearable && !required && (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setOpen(false);
                }}
                className="font-medium text-[#6B7280] hover:text-[#111827]"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      )}

      {error && <p className="mt-1 text-xs text-[#DC2626]">{error}</p>}
    </div>
  );
};
