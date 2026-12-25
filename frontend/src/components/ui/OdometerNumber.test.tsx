import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { OdometerNumber } from './OdometerNumber';

describe('OdometerNumber', () => {
  it('safely parses string decimals and formats INR currency with tabular-nums', () => {
    const { container } = render(
      <OdometerNumber
        value="548000.45"
        format={{ style: 'currency', currency: 'INR', maximumFractionDigits: 0 }}
      />
    );

    const el = container.querySelector('number-flow-react');
    expect(el).toBeInTheDocument();
    expect(el?.textContent).toBe('₹5,48,000');
    expect(container.firstChild).toHaveClass('tabular-nums');
  });

  it('supports prefix, suffix, and safely handles invalid string values', () => {
    const { container, rerender } = render(<OdometerNumber value={39} suffix="%" />);
    expect(container.querySelector('number-flow-react')?.textContent).toBe('39%');

    rerender(<OdometerNumber value="not-a-number" prefix="-" suffix=" MB" />);
    expect(container.querySelector('number-flow-react')?.textContent).toBe('-0 MB');
  });
});
