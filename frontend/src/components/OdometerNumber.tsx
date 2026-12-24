import React from 'react';
import { cn } from '../utils/utils';

// Extra '0' at index 10 lets trailing zeros spin a crisp full lap on load/navigation
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const STEP_PCT = 100 / DIGITS.length;

interface OdometerNumberProps {
  /** Formatted string or number to display with rolling digit columns (e.g. "₹50,000", 15, "42%"). */
  value: string | number;
  className?: string;
  /** Animation duration in milliseconds for each rolling digit column. */
  durationMs?: number;
  /** Stagger delay in milliseconds between consecutive digit columns. */
  staggerMs?: number;
  /** Base delay in milliseconds before digits begin rolling (syncs cleanly with page entrance). */
  baseDelayMs?: number;
  /** Disable rolling animation when set to false. */
  animate?: boolean;
}

/**
 * Pure-CSS static-keyframe 60 FPS odometer rolling number display.
 * Uses dedicated static @keyframes srl-odo-0..srl-odo-10 (no CSS var() interpolation)
 * so every browser and Tauri WebView2 rolls cleanly from 0 on frame 0.
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = ({
  value,
  className,
  durationMs = 1100,
  staggerMs = 55,
  baseDelayMs = 60,
  animate = true,
}) => {
  const text = typeof value === 'number' ? String(Math.round(value)) : value;

  let digitIndex = 0;
  let seenNonZero = false;

  return (
    <span className={cn('inline-flex items-baseline tabular-nums whitespace-nowrap', className)}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="inline-flex items-baseline select-none">
        {Array.from(text).map((char, idx) => {
          const isDigit = char >= '0' && char <= '9';
          if (!isDigit) {
            return (
              <span key={`sep-${text.length - idx}-${char}`} className="inline-block leading-none">
                {char}
              </span>
            );
          }

          if (char !== '0') seenNonZero = true;
          const currentDigitIndex = digitIndex++;
          const numDigit = Number(char);
          // Roll trailing zeros in non-zero numbers a full lap (0 -> 10) for authentic odometer feel
          const target = numDigit === 0 && seenNonZero ? 10 : numDigit;
          const toPct = `-${(target * STEP_PCT).toFixed(4)}%`;
          const delay = baseDelayMs + Math.min(currentDigitIndex * staggerMs, 320);

          return (
            <span key={`d-${text.length - idx}-${target}`} className="srl-odometer-window">
              <span
                className={cn('srl-odometer-strip', animate && 'srl-odometer-roll')}
                data-target={target}
                style={{
                  transform: `translateY(${toPct})`,
                  animationName: animate && target > 0 ? `srl-odo-${target}` : 'none',
                  animationDuration: animate && target > 0 ? `${durationMs}ms` : undefined,
                  animationDelay: animate && target > 0 ? `${delay}ms` : undefined,
                }}
              >
                {DIGITS.map((d, dIdx) => (
                  <span key={dIdx} className="srl-odometer-digit">
                    {d}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
};
