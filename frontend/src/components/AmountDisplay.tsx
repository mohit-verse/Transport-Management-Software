import React from 'react';
import { type Format } from '@number-flow/react';
import { cn } from '../utils/utils';
import { OdometerNumber } from './ui/OdometerNumber';

const INR_INTEGER_FORMAT: Format = {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
};

interface AmountDisplayProps {
  amount: number | string;
  className?: string;
}

export const AmountDisplay: React.FC<AmountDisplayProps> = ({ amount, className }) => {
  const num = typeof amount === 'number' ? amount : Number(String(amount).replace(/,/g, '')) || 0;
  const rounded = Math.round(num);
  const isNegative = rounded < 0;

  return (
    <OdometerNumber
      value={Math.abs(rounded)}
      format={INR_INTEGER_FORMAT}
      prefix={isNegative ? '-' : undefined}
      className={cn(
        'font-mono font-semibold tabular-nums',
        isNegative ? 'text-[#B8390F]' : 'text-[#0A0A0A]',
        className
      )}
    />
  );
};

