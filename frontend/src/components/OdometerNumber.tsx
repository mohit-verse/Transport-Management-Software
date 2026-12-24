import React, { useEffect, useState } from 'react';
import { cn } from '../utils/utils';

// Extra '0' at index 10 lets trailing zeros spin a crisp full lap on load/navigation
const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

interface OdometerNumberProps {
  /** Formatted string or number to display with rolling digit columns (e.g. "₹50,000", 15, "42%"). */
  value: string | number;
  className?: string;
  /** Transition duration in milliseconds for each rolling digit column. */
  durationMs?: number;
  /** Stagger delay in milliseconds between consecutive digit columns. */
  staggerMs?: number;
  /** Disable rolling animation when set to false. */
  animate?: boolean;
}

/**
 * GPU-composited 60 FPS odometer rolling number display.
 * Uses translate3d transforms on digit strips so layout never thrashes on load or route change.
 */
export const OdometerNumber: React.FC<OdometerNumberProps> = ({
  value,
  className,
  durationMs = 720,
  staggerMs = 34,
  animate = true,
}) => {
  const text = typeof value === 'number' ? String(Math.round(value)) : value;
  const [settled, setSettled] = useState(!animate);

  useEffect(() => {
    if (!animate) {
      setSettled(true);
      return;
    }
    let innerFrame = 0;
    const outerFrame = requestAnimationFrame(() => {
      innerFrame = requestAnimationFrame(() => {
        setSettled(true);
      });
    });
    return () => {
      cancelAnimationFrame(outerFrame);
      if (innerFrame) cancelAnimationFrame(innerFrame);
    };
  }, [animate]);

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
          const target = settled ? (numDigit === 0 && seenNonZero ? 10 : numDigit) : 0;
          const delay = Math.min(currentDigitIndex * staggerMs, 240);

          return (
            <span key={`d-${text.length - idx}`} className="srl-odometer-window">
              <span
                className="srl-odometer-strip"
                style={{
                  transform: `translate3d(0, -${target}em, 0)`,
                  transitionDuration: `${durationMs}ms`,
                  transitionDelay: `${delay}ms`,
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
