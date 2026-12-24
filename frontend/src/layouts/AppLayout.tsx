import React, { useEffect } from 'react';
import { Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { cn } from '../utils/utils';

export const AppLayout: React.FC = () => {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  const navigate = useNavigate();

  const sidebarHovered = useUIStore((s) => s.sidebarHovered);
  const setSidebarHovered = useUIStore((s) => s.setSidebarHovered);
  const profileDropdownOpen = useUIStore((s) => s.profileDropdownOpen);
  const setProfileDropdownOpen = useUIStore((s) => s.setProfileDropdownOpen);
  const activeOverlays = useUIStore((s) => s.activeOverlays);
  const setOverlayOpen = useUIStore((s) => s.setOverlayOpen);
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);

  const isSearchOpen = activeOverlays.includes('global-search');
  const isBlurred = sidebarHovered || profileDropdownOpen || activeOverlays.length > 0;

  // Global Ctrl+K / Cmd+K shortcut for Global Search
  useEffect(() => {
    const onSearchKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOverlayOpen('global-search', true);
      }
    };
    window.addEventListener('keydown', onSearchKey);
    return () => window.removeEventListener('keydown', onSearchKey);
  }, [setOverlayOpen]);

  // Global keyboard Escape: close mobile menu first, else navigate back when not inside a dialog/input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (mobileMenuOpen) {
        e.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      if (profileDropdownOpen) {
        e.preventDefault();
        setProfileDropdownOpen(false);
        return;
      }
      const active = document.activeElement as HTMLElement | null;
      const isEditing =
        active &&
        (active.tagName === 'INPUT' ||
          active.tagName === 'TEXTAREA' ||
          active.tagName === 'SELECT' ||
          active.isContentEditable);
      if (isEditing) return;
      if (document.querySelector('[role="dialog"], [role="listbox"]')) return;

      if (location.pathname !== '/' && location.pathname !== '/dashboard') {
        const state = location.state as { from?: { pathname?: string; search?: string } | string } | null;
        const from = state?.from;
        if (typeof from === 'string' && from.startsWith('/')) {
          navigate(from);
        } else if (from && typeof from === 'object' && from.pathname) {
          navigate(`${from.pathname}${from.search || ''}`);
        } else if (window.history.length > 1) {
          navigate(-1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location.pathname, location.state, mobileMenuOpen, profileDropdownOpen, navigate, setMobileMenuOpen, setProfileDropdownOpen]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="relative flex min-h-screen overflow-x-hidden srl-canvas-gradient">
      {/* Detached Floating Auto-Collapsing Sidebar (z-40) */}
      <ErrorBoundary resetKey="sidebar">
        <Sidebar />
      </ErrorBoundary>

      {/* Apple-style frosted blur backdrop when Sidebar expands on hover (z-35, below Sidebar z-40) */}
      {sidebarHovered && !profileDropdownOpen && activeOverlays.length === 0 && (
        <div
          className="fixed inset-0 z-[35] hidden md:block srl-glass-backdrop pointer-events-none"
          aria-hidden="true"
        />
      )}

      {/* Apple-style frosted blur backdrop when Profile Dropdown or Popover is open (z-45, above Sidebar z-40) */}
      {(profileDropdownOpen || activeOverlays.includes('cloud-sync-popover')) && (
        <div
          className="fixed inset-0 z-[45] srl-glass-backdrop"
          onClick={() => {
            setProfileDropdownOpen(false);
            setOverlayOpen('cloud-sync-popover', false);
            setSidebarHovered(false);
          }}
          aria-hidden="true"
        />
      )}

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 srl-glass-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="animate-fade-in relative z-50 flex w-full max-w-xs flex-1 flex-col bg-white shadow-2xl">
            <Sidebar isMobile onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main Content Area — No Top Navbar; offset 124px for detached floating rail */}
      <main
        className={cn(
          'relative z-0 flex-1 min-w-0 overflow-y-auto focus:outline-none md:pl-[124px] transition-[filter] duration-[250ms] ease-[cubic-bezier(0.33,1,0.68,1)]',
          isBlurred && 'srl-content-blurred'
        )}
      >
        <div className="animate-page-enter mx-auto h-full max-w-[1320px] px-4 py-6 sm:px-6 md:px-5">
          <ErrorBoundary resetKey={location.pathname}>
            <Outlet />
          </ErrorBoundary>
        </div>
      </main>

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setOverlayOpen('global-search', false)}
      />
    </div>
  );
};
