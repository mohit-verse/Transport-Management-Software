import '@testing-library/jest-dom/vitest';
import React from 'react';
import { vi } from 'vitest';

vi.mock('@number-flow/react', () => {
  const NumberFlowMock = React.forwardRef<
    HTMLElement,
    {
      value: number;
      locales?: Intl.LocalesArgument;
      format?: Intl.NumberFormatOptions;
      prefix?: string;
      suffix?: string;
      className?: string;
      style?: React.CSSProperties;
      spinTiming?: EffectTiming;
      transformTiming?: EffectTiming;
      plugins?: unknown[];
      respectMotionPreference?: boolean;
    }
  >(function NumberFlowMock(
    { value, locales, format, prefix, suffix, className, style, spinTiming, respectMotionPreference },
    ref
  ) {
    const formatted = `${prefix ?? ''}${new Intl.NumberFormat(locales, format).format(value)}${suffix ?? ''}`;
    return React.createElement(
      'number-flow-react',
      {
        ref,
        className,
        style,
        'data-spin-duration': spinTiming?.duration != null ? String(spinTiming.duration) : undefined,
        'data-respect-motion': respectMotionPreference !== undefined ? String(respectMotionPreference) : undefined,
      },
      formatted
    );
  });

  return { default: NumberFlowMock, continuous: {} };
});
