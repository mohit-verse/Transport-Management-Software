import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { FloatingUtilityCluster } from './FloatingUtilityCluster';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';

const renderCluster = () => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <div id="inside-main-wrapper">
          <FloatingUtilityCluster />
        </div>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('FloatingUtilityCluster popups', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { id: 'u-1', name: 'Rajesh Sharma', email: 'owner@example.com', role: 'OWNER' },
      token: null,
    });
    useUIStore.setState({
      sidebarHovered: false,
      profileDropdownOpen: false,
      activeOverlays: [],
      mobileMenuOpen: false,
    });
  });

  it('opens the top-right profile menu in a body portal above the scrim', () => {
    const { container } = renderCluster();
    const trigger = screen.getByRole('button', { name: /Rajesh Sharma/i });

    fireEvent.click(trigger);

    const menu = screen.getByRole('menu');
    expect(menu).toBeInTheDocument();
    expect(menu).toHaveClass('fixed', 'z-50');
    // Must be portaled directly into document.body, NOT trapped inside the wrapper
    expect(container.querySelector('#inside-main-wrapper')?.contains(menu)).toBe(false);
    expect(document.body.contains(menu)).toBe(true);
    expect(screen.getByRole('menuitem', { name: /Billing Settings/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Users & Roles/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Sign Out/i })).toBeInTheDocument();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('opens the Cloud Sync popover in a body portal above the scrim', () => {
    const { container } = renderCluster();
    const syncBtn = screen.getByRole('button', { name: /Local Only/i });

    fireEvent.click(syncBtn);

    const dialog = screen.getByRole('dialog', { name: /Local DB and Cloud Sync status/i });
    expect(dialog).toBeInTheDocument();
    expect(container.querySelector('#inside-main-wrapper')?.contains(dialog)).toBe(false);
    expect(document.body.contains(dialog)).toBe(true);
    expect(useUIStore.getState().activeOverlays).toContain('cloud-sync-popover');
  });
});
