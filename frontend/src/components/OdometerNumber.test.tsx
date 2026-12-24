import { render } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { OdometerNumber } from './OdometerNumber';

describe('OdometerNumber', () => {
  it('renders accessible exact text and CSS keyframe strips for non-zero digits and trailing zeros', () => {
    const { container } = render(<OdometerNumber value="₹50,000" />);

    expect(container.querySelector('.sr-only')?.textContent).toBe('₹50,000');
    const strips = Array.from(container.querySelectorAll('.srl-odometer-strip')) as HTMLElement[];
    expect(strips).toHaveLength(5);

    expect(strips[0]).toHaveClass('srl-odometer-roll');
    expect(strips[0].getAttribute('data-target')).toBe('5');
    // Trailing zeros spin a full lap (0 -> 10) back to '0'
    expect(strips[1].getAttribute('data-target')).toBe('10');
    expect(strips[4].getAttribute('data-target')).toBe('10');
    expect(strips[0].style.getPropertyValue('--odo-to')).toBe(`-${(5 * (100 / 11)).toFixed(4)}%`);
  });

  it('keeps standalone zero calm at target 0 and supports numeric values', () => {
    const { container } = render(<OdometerNumber value={0} />);

    expect(container.querySelector('.sr-only')?.textContent).toBe('0');
    const strips = Array.from(container.querySelectorAll('.srl-odometer-strip')) as HTMLElement[];
    expect(strips).toHaveLength(1);
    expect(strips[0].getAttribute('data-target')).toBe('0');
    expect(strips[0].style.getPropertyValue('--odo-to')).toBe('-0.0000%');
  });
});
