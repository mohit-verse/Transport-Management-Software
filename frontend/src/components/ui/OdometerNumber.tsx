import NumberFlow, { type Format } from '@number-flow/react';
import { cn } from '../../utils/utils';

const NUMBER_FLOW_TIMING: EffectTiming = {
  duration: 450,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
};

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
}

function parseNumericValue(value: number | string): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  const cleaned = value.replace(/,/g, '').trim();
  const parsed = Number(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function OdometerNumber({
  value,
  format = DEFAULT_FORMAT,
  locales = 'en-IN',
  prefix,
  suffix,
  className,
}: OdometerNumberProps) {
  const numericValue = parseNumericValue(value);

  return (
    <span className={cn('inline-flex items-baseline tabular-nums whitespace-nowrap', className)}>
      <NumberFlow
        value={numericValue}
        locales={locales}
        format={format}
        prefix={prefix}
        suffix={suffix}
        transformTiming={NUMBER_FLOW_TIMING}
        spinTiming={NUMBER_FLOW_TIMING}
        style={{ fontVariantNumeric: 'tabular-nums' }}
      />
    </span>
  );
}
