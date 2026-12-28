import React, { useState, useRef, useEffect, useLayoutEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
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
  minYear?: number;
  maxYear?: number;
}

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const POPOVER_WIDTH = 296;
const POPOVER_EST_HEIGHT = 336;
const VIEWPORT_PADDING = 10;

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
  minYear = 1970,
  maxYear,
}) => {
  const [open, setOpen] = useState(false);
  const initialDate = parseIsoDate(value) || new Date();
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [popoverCoords, setPopoverCoords] = useState<{ top: number; left: number; placeAbove: boolean }>({
    top: 0,
    left: 0,
    placeAbove: false,
  });

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const currentYear = new Date().getFullYear();
  const resolvedMaxYear = maxYear ?? currentYear + 25;

  const yearOptions = useMemo(() => {
    const start = Math.min(minYear, viewYear);
    const end = Math.max(resolvedMaxYear, viewYear);
    const years: number[] = [];
    for (let y = end; y >= start; y--) {
      years.push(y);
    }
    return years;
  }, [minYear, resolvedMaxYear, viewYear]);

  useEffect(() => {
    const parsed = parseIsoDate(value);
    if (parsed) {
      setViewYear(parsed.getFullYear());
      setViewMonth(parsed.getMonth());
    }
  }, [value]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const popupHeight = popoverRef.current?.offsetHeight || POPOVER_EST_HEIGHT;
    const popupWidth = Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_PADDING * 2);

    const spaceBelow = window.innerHeight - rect.bottom - VIEWPORT_PADDING;
    const spaceAbove = rect.top - VIEWPORT_PADDING;
    const placeAbove = spaceBelow < popupHeight && spaceAbove > spaceBelow;

    let top = placeAbove ? rect.top - popupHeight - 6 : rect.bottom + 6;
    if (top < VIEWPORT_PADDING) {
      top = VIEWPORT_PADDING;
    } else if (top + popupHeight > window.innerHeight - VIEWPORT_PADDING) {
      top = Math.max(VIEWPORT_PADDING, window.innerHeight - popupHeight - VIEWPORT_PADDING);
    }

    let left = rect.left;
    if (left + popupWidth > window.innerWidth - VIEWPORT_PADDING) {
      left = window.innerWidth - popupWidth - VIEWPORT_PADDING;
    }
    if (left < VIEWPORT_PADDING) {
      left = VIEWPORT_PADDING;
    }

    setPopoverCoords({ top, left, placeAbove });
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    const raf = requestAnimationFrame(updatePosition);
    return () => cancelAnimationFrame(raf);
  }, [open, viewMonth, viewYear, updatePosition]);

  useEffect(() => {
    if (!open) return;
    let rafId = 0;
    const scheduleReposition = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(updatePosition);
    };

    const onOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        (!popoverRef.current || !popoverRef.current.contains(target))
      ) {
        setOpen(false);
      }
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', scheduleReposition);
    window.addEventListener('scroll', scheduleReposition, true);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', scheduleReposition);
      window.removeEventListener('scroll', scheduleReposition, true);
    };
  }, [open, updatePosition]);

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

  const handleToggle = () => {
    if (disabled) return;
    setOpen((prev) => {
      if (!prev) {
        const target = parseIsoDate(value) || new Date();
        setViewYear(target.getFullYear());
        setViewMonth(target.getMonth());
      }
      return !prev;
    });
  };

  const popover = open ? (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Date picker"
      style={{
        position: 'fixed',
        top: `${popoverCoords.top}px`,
        left: `${popoverCoords.left}px`,
        width: `${Math.min(POPOVER_WIDTH, typeof window !== 'undefined' ? window.innerWidth - VIEWPORT_PADDING * 2 : POPOVER_WIDTH)}px`,
        zIndex: 9999,
        transformOrigin: popoverCoords.placeAbove ? 'bottom center' : 'top center',
      }}
      className="animate-dropdown-in rounded-2xl border border-[#E4E4E4] bg-white p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.18)]"
      onMouseDown={(e) => e.stopPropagation()}
    >
      {/* Header with direct Month & Year selection + Prev/Next */}
      <div className="mb-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Previous month"
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[#E4E4E4] text-[#111111] transition-colors hover:bg-[#F0F0F0]"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <div className="flex flex-1 items-center gap-1.5 min-w-0">
          <select
            aria-label="Select month"
            value={viewMonth}
            onChange={(e) => setViewMonth(Number(e.target.value))}
            className="h-8 flex-1 min-w-0 cursor-pointer rounded-lg border border-[#E4E4E4] bg-[#F7F7F7] px-2 text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-[#CFCFCF] focus:border-[#111111] focus:bg-white focus:outline-none"
          >
            {MONTHS.map((m, idx) => (
              <option key={m} value={idx}>
                {m}
              </option>
            ))}
          </select>

          <select
            aria-label="Select year"
            value={viewYear}
            onChange={(e) => setViewYear(Number(e.target.value))}
            className="h-8 w-[74px] flex-shrink-0 cursor-pointer rounded-lg border border-[#E4E4E4] bg-[#F7F7F7] px-1.5 font-mono text-xs font-semibold text-[#0A0A0A] transition-colors hover:border-[#CFCFCF] focus:border-[#111111] focus:bg-white focus:outline-none"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={nextMonth}
          aria-label="Next month"
          className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg border border-[#E4E4E4] text-[#111111] transition-colors hover:bg-[#F0F0F0]"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>

      {/* Weekday row */}
      <div className="mb-1 grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAYS.map((wd) => (
          <div key={wd} className="py-1 text-[10px] font-semibold uppercase tracking-wide text-[#595959]">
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
                'flex h-8 w-full items-center justify-center rounded-lg font-mono text-xs font-medium transition-colors',
                isSelected
                  ? 'bg-[#111111] font-semibold text-white shadow-sm'
                  : isToday
                  ? 'bg-[#F0F0F0] font-semibold text-[#0A0A0A] ring-1 ring-[#111111]/30'
                  : cell.inMonth
                  ? 'text-[#0A0A0A] hover:bg-[#F0F0F0]'
                  : 'text-[#BDBDBD] hover:bg-[#F7F7F7] hover:text-[#595959]'
              )}
            >
              {cell.date.getDate()}
            </button>
          );
        })}
      </div>

      {/* Footer */}
      <div className="mt-3 flex items-center justify-between border-t border-[#E4E4E4] pt-2.5 text-xs">
        <button
          type="button"
          onClick={() => {
            onChange(todayIso);
            setOpen(false);
          }}
          className="rounded-md px-2 py-1 font-semibold text-[#111111] transition-colors hover:bg-[#F0F0F0]"
        >
          Today
        </button>
        <div className="flex items-center gap-2">
          {clearable && !required && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="rounded-md px-2 py-1 font-medium text-[#595959] transition-colors hover:bg-[#F0F0F0] hover:text-[#0A0A0A]"
            >
              Clear
            </button>
          )}
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-md px-2 py-1 font-medium text-[#595959] transition-colors hover:bg-[#F0F0F0] hover:text-[#0A0A0A]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      {label && (
        <label htmlFor={id} className="mb-1 block text-xs font-medium text-[#4A4A4A]">
          {label}
          {required && <span className="ml-0.5 text-[#B8390F]">*</span>}
        </label>
      )}
      {name && <input type="hidden" name={name} value={value} />}
      <div className="relative">
        <button
          ref={triggerRef}
          id={id}
          type="button"
          disabled={disabled}
          aria-expanded={open}
          aria-haspopup="dialog"
          onClick={handleToggle}
          className={cn(
            'flex w-full items-center justify-between rounded-lg border bg-white text-left transition-all duration-150',
            size === 'sm' ? 'h-9 px-2.5 text-xs' : 'h-10 px-3 text-sm',
            open
              ? 'border-[#111111] ring-2 ring-[#111111]/12'
              : error
              ? 'border-[#B8390F]'
              : 'border-[#CFCFCF] hover:border-[#111111]/60',
            disabled && 'cursor-not-allowed bg-[#F0F0F0] text-[#595959]'
          )}
        >
          <span className={cn('flex items-center gap-2 truncate', value ? 'font-mono text-[#0A0A0A]' : 'text-[#595959]')}>
            <Calendar className={cn('h-4 w-4 flex-shrink-0', open ? 'text-[#111111]' : 'text-[#595959]')} />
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
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded p-0.5 text-[#595959] hover:bg-[#F0F0F0] hover:text-[#0A0A0A]"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
        </button>
      </div>

      {typeof document !== 'undefined' && popover ? createPortal(popover, document.body) : null}

      {error && <p className="mt-1 text-xs text-[#B8390F]">{error}</p>}
    </div>
  );
};
