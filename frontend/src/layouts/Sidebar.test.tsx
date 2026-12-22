import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useAuthStore } from '../store/authStore';

describe('Sidebar hover and click collapse behavior', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: { id: 'u-1', name: 'Owner', email: 'owner@example.com', role: 'OWNER' },
    });
  });

  it('starts collapsed, expands on mouse enter, and collapses immediately when clicking a link', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar />
      </MemoryRouter>
    );

    const aside = document.querySelector('aside') as HTMLElement;
    expect(aside).toHaveClass('w-16');

    fireEvent.mouseEnter(aside);
    expect(aside).toHaveClass('w-64');

    const tripsLink = screen.getByRole('link', { name: 'Trips' });
    fireEvent.focus(tripsLink);
    fireEvent.click(tripsLink);
    fireEvent.mouseLeave(aside);

    expect(aside).toHaveClass('w-16');
    expect(aside).not.toHaveClass('w-64');
  });

  it('collapses on mouse leave even when a nav link received non-keyboard focus', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Sidebar />
      </MemoryRouter>
    );

    const aside = document.querySelector('aside') as HTMLElement;
    fireEvent.mouseEnter(aside);
    expect(aside).toHaveClass('w-64');

    fireEvent.mouseLeave(aside);
    expect(aside).toHaveClass('w-16');
  });
});
