import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '../../utils/utils';

export const ODOMETER_DURATION_MS = 3000;

const DEFAULT_FORMAT: Intl.NumberFormatOptions = {
  maximumFractionDigits: 0,
};

const REEL_DIGITS_TO_NINE = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];
const REEL_DIGITS_FULL_CYCLE = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export interface OdometerNumberProps {
  value: number | string;
  format?: Intl.NumberFormatOptions;
  locales?: Intl.LocalesArgument;
  prefix?: string;
  suffix?: string;
  className?: string;
  durationMs?: number;
  animateOnMount?: boolean;
}

interface ParsedSlot {
  id: string;
  isDigit: boolean;
  char: string;
  targetDigit: number;
  /** 0 = ones place, 1 = tens place, 2 = hundreds place, ... */
  orderFromRight: number;
}

function parseNumericValue(value: number | string): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const cleaned = value.replace(/,/g, '').trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function canAnimate(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    typeof window.requestAnimationFrame === 'function'
  );
}

function buildSlots(formatted: string): { slots: ParsedSlot[]; totalDigits: number } {
  const chars = Array.from(formatted);
  let digitCount = 0;
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] >= '0' && chars[i] <= '9') digitCount++;
  }

  let orderFromRight = digitCount - 1;
  const slots: ParsedSlot[] = chars.map((char, idx) => {
    const isDigit = char >= '0' && char <= '9';
    if (isDigit) {
      const slot: ParsedSlot = {
        id: `d-${idx}-${orderFromRight}`,
        isDigit: true,
        char,
        targetDigit: Number(char),
        orderFromRight,
      };
      orderFromRight -= 1;
      return slot;
    }
    return {
      id: `s-${idx}-${char}`,
      isDigit: false,
      char,
      targetDigit: 0,
      orderFromRight: -1,
    };
  });

  return { slots, totalDigits: digitCount };
}

export function OdometerNumber({
  value,
  format = DEFAULT_FORMAT,
  locales = 'en-IN',
  prefix,
  suffix,
  className,
  durationMs = ODOMETER_DURATION_MS,
  animateOnMount = true,
}: OdometerNumberProps) {
  const numericValue = parseNumericValue(value);
  const formattedText = useMemo(() => {
    const numberText = new Intl.NumberFormat(locales, format).format(numericValue);
    return `${prefix ?? ''}${numberText}${suffix ?? ''}`;
  }, [numericValue, locales, format, prefix, suffix]);

  const { slots, totalDigits } = useMemo(() => buildSlots(formattedText), [formattedText]);
  const effectiveDuration = Math.max(durationMs, ODOMETER_DURATION_MS);

  const shouldAnimateCurrent = canAnimate() && numericValue !== 0 && totalDigits > 0;
  const [prevFormatted, setPrevFormatted] = useState(formattedText);
  const [animRunId, setAnimRunId] = useState(() => (animateOnMount && shouldAnimateCurrent ? 1 : 0));
  const [isAnimating, setIsAnimating] = useState(() => animateOnMount && shouldAnimateCurrent);
  const reelRefs = useRef<Map<number, HTMLSpanElement>>(new Map());

  // React's recommended pattern to restart animation when formatted value changes without setState in an effect
  if (prevFormatted !== formattedText) {
    setPrevFormatted(formattedText);
    if (shouldAnimateCurrent) {
      setIsAnimating(true);
      setAnimRunId((id) => id + 1);
    } else {
      setIsAnimating(false);
    }
  }

  // Pure GPU requestAnimationFrame loop: strictly ones -> tens -> hundreds -> thousands -> ...
  useEffect(() => {
    if (!isAnimating || animRunId === 0 || totalDigits === 0) return;

    const digitSlots = slots.filter((s) => s.isDigit);
    const slotDuration = effectiveDuration / totalDigits;

    // Reset all reels to 0 at start (fixed final layout positions — zero horizontal shift)
    for (const slot of digitSlots) {
      const el = reelRefs.current.get(slot.orderFromRight);
      if (el) {
        el.style.transform = 'translate3d(0, 0%, 0)';
      }
    }

    const startTime = performance.now();
    let rafId = 0;
    let cancelled = false;

    const tick = (now: number) => {
      if (cancelled) return;
      const elapsed = Math.max(0, now - startTime);

      for (const slot of digitSlots) {
        const el = reelRefs.current.get(slot.orderFromRight);
        if (!el) continue;

        const slotStart = slot.orderFromRight * slotDuration;
        const steps = slot.targetDigit === 0 ? 10 : slot.targetDigit;
        const reelLength = slot.targetDigit === 0 ? REEL_DIGITS_FULL_CYCLE.length : REEL_DIGITS_TO_NINE.length;

        let progress: number;
        if (elapsed <= slotStart) {
          progress = 0;
        } else if (elapsed >= slotStart + slotDuration) {
          progress = 1;
        } else {
          const linearT = (elapsed - slotStart) / slotDuration;
          // Cubic ease-out matching smooth mechanical counter deceleration
          progress = 1 - Math.pow(1 - linearT, 3);
        }

        const stepOffset = progress * steps;
        const pct = -(stepOffset / reelLength) * 100;
        el.style.transform = `translate3d(0, ${pct}%, 0)`;
      }

      if (elapsed < effectiveDuration) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        setIsAnimating(false);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [isAnimating, animRunId, slots, totalDigits, effectiveDuration]);

  return (
    <span
      className={cn('inline-flex items-baseline tabular-nums whitespace-nowrap', className)}
      data-odometer="true"
      data-odometer-duration={String(effectiveDuration)}
      data-odometer-animating={isAnimating ? 'true' : 'false'}
      aria-label={formattedText}
    >
      {!isAnimating ? (
        formattedText
      ) : (
        <span className="inline-flex items-baseline" aria-hidden="true">
          {slots.map((slot) => {
            if (!slot.isDigit) {
              return (
                <span key={slot.id} className="inline-block leading-none">
                  {slot.char}
                </span>
              );
            }
            const reelItems =
              slot.targetDigit === 0 ? REEL_DIGITS_FULL_CYCLE : REEL_DIGITS_TO_NINE;
            return (
              <span
                key={slot.id}
                data-digit-order={slot.orderFromRight}
                className="relative inline-block h-[1em] w-[1ch] overflow-hidden align-baseline leading-none"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                <span
                  ref={(node) => {
                    if (node) {
                      reelRefs.current.set(slot.orderFromRight, node);
                    } else {
                      reelRefs.current.delete(slot.orderFromRight);
                    }
                  }}
                  className="flex flex-col will-change-transform"
                  style={{ transform: 'translate3d(0, 0%, 0)' }}
                >
                  {reelItems.map((d, i) => (
                    <span
                      key={`${slot.id}-${i}`}
                      className="block h-[1em] leading-none text-center"
                    >
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            );
          })}
        </span>
      )}
    </span>
  );
}
