import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { LazyMotion, domAnimation } from 'motion/react';
import NumberCounter from './NumberCounter';

describe('NumberCounter', () => {
  it('renders standalone default counter with Replay button inside LazyMotion strict', () => {
    render(
      <LazyMotion features={domAnimation} strict>
        <NumberCounter target={48294} />
      </LazyMotion>
    );

    const replayBtn = screen.getByRole('button', { name: 'Replay' });
    expect(replayBtn).toBeInTheDocument();
    fireEvent.click(replayBtn);
    expect(document.querySelector('[data-odometer="true"]')).toBeInTheDocument();
  });

  it('renders inline mode without Replay button and applies custom formatter & aria-label', () => {
    render(
      <LazyMotion features={domAnimation} strict>
        <NumberCounter
          target={50000}
          inline
          showReplay={false}
          format={(v) => `₹${Math.round(v).toLocaleString('en-IN')}`}
          ariaLabel="₹50,000"
        />
      </LazyMotion>
    );

    expect(screen.queryByRole('button', { name: 'Replay' })).not.toBeInTheDocument();
    const el = document.querySelector('[data-odometer="true"]');
    expect(el).toBeInTheDocument();
    expect(el?.getAttribute('aria-label')).toBe('₹50,000');
  });
});
