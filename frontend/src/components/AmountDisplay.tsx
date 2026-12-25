import React from 'react';
import { cn } from '../utils/utils';
import NumberCounter from './ui/NumberCounter';

const INR_INTEGER_FORMAT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const formatPositiveINR = (v: number) => INR_INTEGER_FORMAT.format(Math.round(v));
const formatNegativeINR = (v: number) => `-${INR_INTEGER_FORMAT.format(Math.round(v))}`;

interface AmountDisplayProps {
  amount: number | string;
  className?: string;
}

export const AmountDisplay: React.FC<AmountDisplayProps> = React.memo(({ amount, className }) => {
  const num = typeof amount === 'number' ? amount : Number(String(amount).replace(/,/g, '')) || 0;
  const rounded = Math.round(num);
  const isNegative = rounded < 0;
  const absValue = Math.abs(rounded);
  const formatter = isNegative ? formatNegativeINR : formatPositiveINR;

  return (
    <NumberCounter
      target={absValue}
      format={formatter}
      ariaLabel={formatter(absValue)}
      inline
      showReplay={false}
      className={cn(
        'inline-block font-mono font-semibold tabular-nums whitespace-nowrap',
        isNegative ? 'text-[#B8390F]' : 'text-[#0A0A0A]',
        className
      )}
    />
  );
});

AmountDisplay.displayName = 'AmountDisplay';
