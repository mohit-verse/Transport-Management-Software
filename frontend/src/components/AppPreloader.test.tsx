import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AppPreloader } from './AppPreloader';

describe('AppPreloader GPU circular shrink animation', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 720, configurable: true });
    delete document.documentElement.dataset.srlPreloader;
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
    delete document.documentElement.dataset.srlPreloader;
  });

  it('shrinks the solid orange circle (opacity 1) in lockstep with the logo toward the Sidebar anchor and cleans up', () => {
    // Simulate desktop Sidebar logo anchor at top-left (center: 61, 61)
    const anchor = document.createElement('div');
    anchor.setAttribute('data-srl-logo-anchor', 'true');
    const anchorImg = document.createElement('img');
    anchorImg.getBoundingClientRect = () =>
      ({ left: 44, top: 44, width: 34, height: 34, right: 78, bottom: 78, x: 44, y: 44, toJSON: () => ({}) }) as DOMRect;
    anchor.appendChild(anchorImg);
    document.body.appendChild(anchor);

    render(<AppPreloader forceRun />);

    const backdrop = screen.getByTestId('app-preloader');
    const circle = screen.getByTestId('app-preloader-circle');
    const logo = screen.getByTestId('app-preloader-logo');

    expect(document.documentElement.dataset.srlPreloader).toBe('active');
    expect(backdrop.style.opacity).toBe('1');
    expect(circle.style.opacity).toBe('1');
    expect(circle.style.borderRadius).toBe('9999px');
    expect(circle.style.transform).toBe('translate3d(0px, 0px, 0) scale(1)');
    expect(logo.style.transform).toBe('translate3d(0px, 0px, 0) scale(1)');

    // Advance past HOLD_DURATION_MS (480ms) into fly/shrink phase
    act(() => {
      vi.advanceTimersByTime(500);
    });

    // startCx=640, startCy=338 -> targetCx=61, targetCy=61 => dx=-579, dy=-277
    expect(backdrop.style.opacity).toBe('1');
    expect(circle.style.opacity).toBe('1');
    expect(circle.style.transform).toBe('translate3d(-579px, -277px, 0) scale(0)');
    expect(logo.style.transform).toContain('translate3d(-579px, -277px, 0) scale(');

    // Advance past flight completion (480 + 900 + 60 = 1440ms)
    act(() => {
      vi.advanceTimersByTime(1000);
    });

    expect(screen.queryByTestId('app-preloader')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-preloader-circle')).not.toBeInTheDocument();
    expect(screen.queryByTestId('app-preloader-logo')).not.toBeInTheDocument();
    expect(document.documentElement.dataset.srlPreloader).toBeUndefined();
  });
});
