import { useEffect, useRef } from "react";
import { m, useSpring, useTransform } from "motion/react";

export interface NumberCounterProps {
  target?: number;
  format?: (value: number) => string;
  className?: string;
  showReplay?: boolean;
  inline?: boolean;
  ariaLabel?: string;
}

const defaultFormat = (v: number) => "$" + Math.round(v).toLocaleString();

function NumberCounter({
  target = 48294,
  format = defaultFormat,
  className,
  showReplay = true,
  inline = false,
  ariaLabel,
}: NumberCounterProps) {
  const canAnimate = typeof window !== "undefined" && typeof window.matchMedia === "function";
  const spring = useSpring(canAnimate ? 0 : target, { stiffness: 50, damping: 20 });
  const display = useTransform(spring, format);
  const replayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (canAnimate) {
      spring.set(target);
    }
  }, [target, spring, canAnimate]);

  useEffect(() => {
    return () => {
      if (replayTimerRef.current) {
        clearTimeout(replayTimerRef.current);
      }
    };
  }, []);

  if (inline) {
    return (
      <m.span
        data-odometer="true"
        aria-label={ariaLabel}
        className={className}
        style={{ fontVariantNumeric: "tabular-nums" }}
      >
        {canAnimate ? display : format(target)}
      </m.span>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
      <m.div
        data-odometer="true"
        aria-label={ariaLabel}
        className={className}
        style={{ fontSize: 32, fontWeight: 700, color: "#fff", fontVariantNumeric: "tabular-nums" }}
      >
        {canAnimate ? display : format(target)}
      </m.div>
      {showReplay && (
        <button
          type="button"
          onClick={() => {
            if (replayTimerRef.current) {
              clearTimeout(replayTimerRef.current);
            }
            spring.set(0);
            replayTimerRef.current = setTimeout(() => spring.set(target), 50);
          }}
          style={{
            padding: "6px 14px",
            background: "#2A2A2A",
            border: "1px solid #444",
            borderRadius: 6,
            color: "#ccc",
            fontSize: 12,
            cursor: "pointer",
          }}
        >
          Replay
        </button>
      )}
    </div>
  );
}

export default NumberCounter;
