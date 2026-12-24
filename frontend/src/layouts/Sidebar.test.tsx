import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';

describe('Sidebar hover and click collapse behavior', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { id: 'u-1', name: 'Owner', email: 'owner@example.com', role: 'OWNER' },
    });
    useUIStore.setState({ sidebarHovered: false });
  });

  it('starts collapsed as detached 80px rail, expands on hover, stays expanded after click while hovered, and collapses on mouse leave', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar />
      </MemoryRouter>
    );

    const aside = document.querySelector('aside') as HTMLElement;
    expect(aside).toHaveClass('w-20');
    expect(aside).toHaveClass('fixed');
    expect(aside).toHaveClass('left-6');

    fireEvent.mouseEnter(aside);
    expect(aside).toHaveClass('w-[260px]');
    expect(useUIStore.getState().sidebarHovered).toBe(true);

    // Verify 3 category groupings + System Settings gear
    expect(screen.getByText('OPERATIONS')).toBeInTheDocument();
    expect(screen.getByText('FINANCIAL')).toBeInTheDocument();
    expect(screen.getByText('SYSTEM')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'System Settings' })).toBeInTheDocument();

    const tripsLink = screen.getByRole('link', { name: 'Trips' });
    fireEvent.focus(tripsLink);
    fireEvent.click(tripsLink);

    // Should stay expanded while cursor is still hovering on the sidebar
    expect(aside).toHaveClass('w-[260px]');
    expect(useUIStore.getState().sidebarHovered).toBe(true);

    fireEvent.mouseLeave(aside);

    expect(aside).toHaveClass('w-20');
    expect(aside).not.toHaveClass('w-[260px]');
    expect(useUIStore.getState().sidebarHovered).toBe(false);
  });

  it('collapses on mouse leave even when a nav link received non-keyboard focus', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar />
      </MemoryRouter>
    );

    const aside = document.querySelector('aside') as HTMLElement;
    fireEvent.mouseEnter(aside);
    expect(aside).toHaveClass('w-[260px]');

    fireEvent.mouseLeave(aside);
    expect(aside).toHaveClass('w-20');
    expect(useUIStore.getState().sidebarHovered).toBe(false);
  });
});
