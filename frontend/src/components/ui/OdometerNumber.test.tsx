import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { OdometerNumber, ODOMETER_DURATION_MS } from './OdometerNumber';

describe('OdometerNumber', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('safely parses string decimals, formats INR currency with tabular-nums, and enforces 3s duration', () => {
    const { container } = render(
      <OdometerNumber
        value="548000.45"
        format={{ style: 'currency', currency: 'INR', maximumFractionDigits: 0 }}
      />
    );

    const el = container.querySelector('number-flow-react');
    expect(el).toBeInTheDocument();
    expect(el?.textContent).toBe('₹5,48,000');
    expect(el?.getAttribute('data-spin-duration')).toBe(String(ODOMETER_DURATION_MS));
    expect(ODOMETER_DURATION_MS).toBeGreaterThanOrEqual(3000);
    expect(container.firstChild).toHaveClass('tabular-nums');
  });

  it('keeps at least 3s duration even for small values and safely handles invalid string values', () => {
    const { container, rerender } = render(<OdometerNumber value={5} prefix="₹" />);
    const el = container.querySelector('number-flow-react');
    expect(el?.textContent).toBe('₹5');
    expect(el?.getAttribute('data-spin-duration')).toBe('3000');

    rerender(<OdometerNumber value="not-a-number" prefix="-" suffix=" MB" />);
    expect(container.querySelector('number-flow-react')?.textContent).toBe('-0 MB');
  });

  it('starts from 0 and rolls to target value on mount even when OS reduced-motion is enabled', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as typeof window.matchMedia;
    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    try {
      const { container } = render(
        <OdometerNumber
          value={5}
          format={{ style: 'currency', currency: 'INR', maximumFractionDigits: 0 }}
        />
      );
      const el = container.querySelector('number-flow-react');
      expect(el?.textContent).toBe('₹0');
      expect(el?.getAttribute('data-respect-motion')).toBe('false');

      act(() => {
        rafCallbacks.shift()?.(16);
      });
      act(() => {
        rafCallbacks.shift()?.(32);
      });
      expect(container.querySelector('number-flow-react')?.textContent).toBe('₹5');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
