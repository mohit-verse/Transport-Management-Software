import React from 'react';
import { cn } from '../utils/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-white',
          {
            'bg-[#111111] text-white hover:bg-[#1F1F1F] focus-visible:ring-[#111111]': variant === 'primary',
            'bg-[#F0F0F0] text-[#0A0A0A] border border-[#E4E4E4] hover:bg-[#E4E4E4] focus-visible:ring-[#111111]': variant === 'secondary',
            'bg-[#DC2626] text-white hover:bg-[#B91C1C] focus-visible:ring-[#DC2626]': variant === 'danger',
            'bg-transparent hover:bg-[#F0F0F0] text-[#4A4A4A] hover:text-[#0A0A0A] focus-visible:ring-[#111111]': variant === 'ghost',
            'h-9 px-3 text-sm': size === 'sm',
            'h-10 px-4 py-2 text-sm': size === 'md',
            'h-11 px-8 text-base': size === 'lg',
          },
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
