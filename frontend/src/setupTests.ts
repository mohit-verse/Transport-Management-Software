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
    }
  >(function NumberFlowMock(
    { value, locales, format, prefix, suffix, className, style },
    ref
  ) {
    const formatted = `${prefix ?? ''}${new Intl.NumberFormat(locales, format).format(value)}${suffix ?? ''}`;
    return React.createElement(
      'number-flow-react',
      { ref, className, style },
      formatted
    );
  });

  return { default: NumberFlowMock };
});
