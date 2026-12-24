import React, { useEffect, useState } from 'react';
import { cn } from '../utils/utils';

const DIGITS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

interface OdometerNumberProps {
  /** Formatted string to display with rolling digit columns (e.g. "₹50,000", "15", "42%"). */
  value: string;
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
  durationMs = 620,
  staggerMs = 26,
  animate = true,
}) => {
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

  return (
    <span className={cn('inline-flex items-baseline tabular-nums whitespace-nowrap', className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex items-baseline select-none">
        {Array.from(value).map((char, idx) => {
          const isDigit = char >= '0' && char <= '9';
          if (!isDigit) {
            return (
              <span key={`sep-${idx}-${char}`} className="inline-block leading-none">
                {char}
              </span>
            );
          }

          const currentDigitIndex = digitIndex++;
          const target = settled ? Number(char) : 0;
          const delay = Math.min(currentDigitIndex * staggerMs, 180);

          return (
            <span key={`d-${idx}`} className="srl-odometer-window">
              <span
                className="srl-odometer-strip"
                style={{
                  transform: `translate3d(0, -${target}em, 0)`,
                  transitionDuration: `${durationMs}ms`,
                  transitionDelay: `${delay}ms`,
                }}
              >
                {DIGITS.map((d) => (
                  <span key={d} className="srl-odometer-digit">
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
