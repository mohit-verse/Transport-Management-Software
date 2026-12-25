import { render, act } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { OdometerNumber, ODOMETER_DURATION_MS } from './OdometerNumber';

describe('OdometerNumber', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('safely parses string decimals, formats INR currency with tabular-nums, and enforces >= 3s duration', () => {
    const { container } = render(
      <OdometerNumber
        value="548000.45"
        format={{ style: 'currency', currency: 'INR', maximumFractionDigits: 0 }}
      />
    );

    const el = container.querySelector('[data-odometer="true"]');
    expect(el).toBeInTheDocument();
    expect(el?.textContent).toBe('₹5,48,000');
    expect(el?.getAttribute('data-odometer-duration')).toBe(String(ODOMETER_DURATION_MS));
    expect(ODOMETER_DURATION_MS).toBeGreaterThanOrEqual(3000);
    expect(el).toHaveClass('tabular-nums');
  });

  it('enforces minimum 3000ms duration even if a shorter durationMs prop is passed and handles invalid strings', () => {
    const { container, rerender } = render(<OdometerNumber value={5} prefix="₹" durationMs={400} />);
    const el = container.querySelector('[data-odometer="true"]');
    expect(el?.textContent).toBe('₹5');
    expect(el?.getAttribute('data-odometer-duration')).toBe('3000');

    rerender(<OdometerNumber value="not-a-number" prefix="-" suffix=" MB" />);
    expect(container.querySelector('[data-odometer="true"]')?.textContent).toBe('-0 MB');
  });

  it('scrolls strictly sequentially from ones place -> tens -> hundreds with zero horizontal shift and settles cleanly', () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockReturnValue({ matches: true }) as typeof window.matchMedia;
    let fakeNow = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => fakeNow);

    const rafCallbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      rafCallbacks.push(cb);
      return rafCallbacks.length;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});

    try {
      const { container } = render(
        <OdometerNumber
          value={245}
          format={{ style: 'currency', currency: 'INR', maximumFractionDigits: 0 }}
        />
      );

      const root = container.querySelector('[data-odometer="true"]');
      expect(root?.getAttribute('data-odometer-animating')).toBe('true');
      expect(root?.getAttribute('aria-label')).toBe('₹245');

      const onesReel = container.querySelector('[data-digit-order="0"] > span') as HTMLElement;
      const tensReel = container.querySelector('[data-digit-order="1"] > span') as HTMLElement;
      const hundredsReel = container.querySelector('[data-digit-order="2"] > span') as HTMLElement;
      expect(onesReel).toBeTruthy();
      expect(tensReel).toBeTruthy();
      expect(hundredsReel).toBeTruthy();

      // At t = 500ms (inside ones slot [0..1000ms]): ONLY ones place moves; tens & hundreds stay at 0%
      act(() => {
        fakeNow = 500;
        rafCallbacks.shift()?.(500);
      });
      expect(onesReel.style.transform).not.toBe('translate3d(0, 0%, 0)');
      expect(tensReel.style.transform).toBe('translate3d(0, 0%, 0)');
      expect(hundredsReel.style.transform).toBe('translate3d(0, 0%, 0)');

      // At t = 1500ms (inside tens slot [1000..2000ms]): ones finished at -50% (5/10), tens moving, hundreds still at 0%
      act(() => {
        fakeNow = 1500;
        rafCallbacks.shift()?.(1500);
      });
      expect(onesReel.style.transform).toBe('translate3d(0, -50%, 0)');
      expect(tensReel.style.transform).not.toBe('translate3d(0, 0%, 0)');
      expect(hundredsReel.style.transform).toBe('translate3d(0, 0%, 0)');

      // At t = 2500ms (inside hundreds slot [2000..3000ms]): tens finished at -40% (4/10), hundreds moving
      act(() => {
        fakeNow = 2500;
        rafCallbacks.shift()?.(2500);
      });
      expect(tensReel.style.transform).toBe('translate3d(0, -40%, 0)');
      expect(hundredsReel.style.transform).not.toBe('translate3d(0, 0%, 0)');

      // At t = 3000ms: settles to exact plain text ₹245
      act(() => {
        fakeNow = 3000;
        rafCallbacks.shift()?.(3000);
      });
      expect(root?.getAttribute('data-odometer-animating')).toBe('false');
      expect(root?.textContent).toBe('₹245');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
