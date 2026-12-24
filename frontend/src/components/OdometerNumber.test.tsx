import { render, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { OdometerNumber } from './OdometerNumber';

describe('OdometerNumber', () => {
  it('renders accessible exact text and rolls non-zero digits and trailing zeros on mount', async () => {
    const { container } = render(<OdometerNumber value="₹50,000" />);

    expect(container.querySelector('.sr-only')?.textContent).toBe('₹50,000');
    const strips = Array.from(container.querySelectorAll('.srl-odometer-strip')) as HTMLElement[];
    expect(strips).toHaveLength(5);

    await waitFor(() => {
      expect(strips[0].style.transform).toBe('translate3d(0, -5em, 0)');
      // Trailing zeros spin a full lap (0 -> 10em) back to '0'
      expect(strips[1].style.transform).toBe('translate3d(0, -10em, 0)');
      expect(strips[4].style.transform).toBe('translate3d(0, -10em, 0)');
    });
  });

  it('keeps standalone zero calm at 0em and supports numeric values', async () => {
    const { container } = render(<OdometerNumber value={0} />);

    expect(container.querySelector('.sr-only')?.textContent).toBe('0');
    const strips = Array.from(container.querySelectorAll('.srl-odometer-strip')) as HTMLElement[];
    expect(strips).toHaveLength(1);

    await waitFor(() => {
      expect(strips[0].style.transform).toBe('translate3d(0, -0em, 0)');
    });
  });
});
