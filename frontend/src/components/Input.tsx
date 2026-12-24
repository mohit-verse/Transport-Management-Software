import React from 'react';
import { cn } from '../utils/utils';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, ...props }, ref) => {
    return (
      <div className="flex flex-col gap-1.5 w-full">
        {label && (
          <label htmlFor={props.id || props.name} className="text-xs font-semibold text-[#0A0A0A]">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={props.id || props.name}
          className={cn(
            'flex h-10 w-full rounded-xl border border-[#E4E4E4] bg-[#F7F7F7] px-3.5 py-2 text-sm text-[#0A0A0A] placeholder:text-[#595959] transition-[border-color,background-color,box-shadow] duration-150 focus:outline-none focus:border-[#E14F1F] focus:bg-white focus:shadow-[0_0_0_3px_rgba(225,79,31,0.12)] disabled:cursor-not-allowed disabled:opacity-50',
            error && 'border-[#E14F1F] bg-[#FDEEE8]',
            className
          )}
          {...props}
        />
        {error && (
          <span className="text-xs font-medium text-[#B8390F]">{error}</span>
        )}
      </div>
    );
  }
);
Input.displayName = 'Input';
