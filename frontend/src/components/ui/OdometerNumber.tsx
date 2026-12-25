import { useEffect, useState } from 'react';
import NumberFlow, { continuous, type Format } from '@number-flow/react';
import { cn } from '../../utils/utils';

export const ODOMETER_DURATION_MS = 3000;

const NUMBER_FLOW_TIMING: EffectTiming = {
  duration: ODOMETER_DURATION_MS,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
};

const NUMBER_FLOW_OPACITY_TIMING: EffectTiming = {
  duration: 600,
  easing: 'ease-out',
};

const NUMBER_FLOW_PLUGINS = [continuous];

const DEFAULT_FORMAT: Format = {
  maximumFractionDigits: 0,
};

export interface OdometerNumberProps {
  value: number | string;
  format?: Format;
  locales?: Intl.LocalesArgument;
  prefix?: string;
  suffix?: string;
  className?: string;
  animateOnMount?: boolean;
}

function parseNumericValue(value: number | string): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const cleaned = value.replace(/,/g, '').trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

function canAnimateOnMount(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function OdometerNumber({
  value,
  format = DEFAULT_FORMAT,
  locales = 'en-IN',
  prefix,
  suffix,
  className,
  animateOnMount = true,
}: OdometerNumberProps) {
  const numericValue = parseNumericValue(value);
  const [hasMountedAnimated, setHasMountedAnimated] = useState(
    () => !(animateOnMount && canAnimateOnMount() && numericValue !== 0)
  );

  useEffect(() => {
    if (hasMountedAnimated) return;
    let raf1 = 0;
    let raf2 = 0;
    raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        setHasMountedAnimated(true);
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      window.cancelAnimationFrame(raf2);
    };
  }, [hasMountedAnimated]);

  const displayedValue = hasMountedAnimated ? numericValue : 0;

  return (
    <span className={cn('inline-flex items-baseline tabular-nums whitespace-nowrap', className)}>
      <NumberFlow
        value={displayedValue}
        locales={locales}
        format={format}
        prefix={prefix}
        suffix={suffix}
        transformTiming={NUMBER_FLOW_TIMING}
        spinTiming={NUMBER_FLOW_TIMING}
        opacityTiming={NUMBER_FLOW_OPACITY_TIMING}
        plugins={NUMBER_FLOW_PLUGINS}
        willChange
        style={{ fontVariantNumeric: 'tabular-nums' }}
      />
    </span>
  );
}
