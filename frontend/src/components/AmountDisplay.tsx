import React from 'react';
import { cn } from '../utils/utils';

interface AmountDisplayProps {
  amount: number | string;
  className?: string;
}

export const AmountDisplay: React.FC<AmountDisplayProps> = ({ amount, className }) => {
  const num = typeof amount === 'number' ? amount : (parseFloat(String(amount)) || 0);
  const rounded = Math.round(num);
  const isNegative = rounded < 0;
  const formattedAmount = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.abs(rounded));

  return (
    <span
      className={cn(
        'font-mono font-semibold tabular-nums',
        isNegative ? 'text-[#B8390F]' : 'text-[#0A0A0A]',
        className
      )}
    >
      {isNegative ? '-' : ''}{formattedAmount}
    </span>
  );
};
