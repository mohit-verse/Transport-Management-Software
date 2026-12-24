import React from 'react';
import { cn } from '../utils/utils';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'gradient' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          'inline-flex items-center justify-center rounded-full font-semibold transition-[transform,background-color,color,border-color,box-shadow,opacity] duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E14F1F] focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none ring-offset-white',
          {
            'bg-[#111111] text-white hover:bg-[#1F1F1F] hover:shadow-sm': variant === 'primary',
            'srl-gradient text-[#0A0A0A] hover:opacity-92 hover:shadow-sm': variant === 'gradient',
            'bg-[#F0F0F0] text-[#0A0A0A] hover:bg-[#E4E4E4]': variant === 'secondary',
            'border border-[#CFCFCF] bg-white text-[#0A0A0A] hover:bg-[#F7F7F7]': variant === 'outline',
            'border border-[#E14F1F] bg-white text-[#B8390F] hover:bg-[#FDEEE8]': variant === 'danger',
            'bg-transparent hover:bg-[#F0F0F0] text-[#4A4A4A]': variant === 'ghost',
            'h-9 px-4 text-xs': size === 'sm',
            'h-10 px-5 py-2 text-[13px]': size === 'md',
            'h-11 px-7 text-sm': size === 'lg',
          },
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';
