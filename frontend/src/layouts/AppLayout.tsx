import React, { useEffect, useRef } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import { Sidebar } from './Sidebar';
import { useAuthStore } from '../store/authStore';
import { useUIStore } from '../store/uiStore';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { AnimatedOutlet } from '../components/layout/AnimatedOutlet';
import { GlobalSearchModal } from '../components/GlobalSearchModal';
import { APPLE_EASE, backdropVariants } from '../lib/motion';

export const AppLayout: React.FC = () => {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  const navigate = useNavigate();
  const mainRef = useRef<HTMLElement>(null);

  const sidebarHovered = useUIStore((s) => s.sidebarHovered);
  const setSidebarHovered = useUIStore((s) => s.setSidebarHovered);
  const profileDropdownOpen = useUIStore((s) => s.profileDropdownOpen);
  const setProfileDropdownOpen = useUIStore((s) => s.setProfileDropdownOpen);
  const activeOverlays = useUIStore((s) => s.activeOverlays);
  const setOverlayOpen = useUIStore((s) => s.setOverlayOpen);
  const mobileMenuOpen = useUIStore((s) => s.mobileMenuOpen);
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);

  const isSearchOpen = activeOverlays.includes('global-search');

  useEffect(() => {
    if (mainRef.current) {
      mainRef.current.scrollTop = 0;
    } else {
      window.scrollTo?.({ top: 0 });
    }
  }, [location.pathname]);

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

      {/* Minimal darkened scrim when Sidebar expands on hover (z-35, below Sidebar z-40) */}
      <AnimatePresence>
        {sidebarHovered && !profileDropdownOpen && activeOverlays.length === 0 && (
          <m.div
            key="sidebar-scrim"
            variants={backdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ willChange: 'opacity' }}
            className="fixed inset-0 z-[35] hidden md:block bg-black/15 srl-blur-backdrop pointer-events-none"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Frosted blur scrim when Profile Dropdown or Popover is open (z-45, above Sidebar z-40) */}
      <AnimatePresence>
        {(profileDropdownOpen || activeOverlays.includes('cloud-sync-popover')) && (
          <m.div
            key="popover-scrim"
            variants={backdropVariants}
            initial="initial"
            animate="animate"
            exit="exit"
            style={{ willChange: 'opacity' }}
            className="fixed inset-0 z-[45] bg-black/25 srl-blur-backdrop"
            onClick={() => {
              setProfileDropdownOpen(false);
              setOverlayOpen('cloud-sync-popover', false);
              setSidebarHovered(false);
            }}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div key="mobile-drawer" className="fixed inset-0 z-50 flex md:hidden" role="dialog" aria-modal="true">
            <m.div
              variants={backdropVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              style={{ willChange: 'opacity' }}
              className="fixed inset-0 bg-black/25 srl-blur-backdrop"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <m.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: APPLE_EASE }}
              style={{ willChange: 'transform' }}
              className="relative z-50 flex w-full max-w-xs flex-1 flex-col bg-white/95 border-r border-[#E4E4E4]"
            >
              <Sidebar isMobile onClose={() => setMobileMenuOpen(false)} />
            </m.div>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area — No Top Navbar; offset 124px for detached floating rail */}
      <main
        ref={mainRef}
        className="relative flex-1 min-w-0 overflow-y-auto overscroll-contain focus:outline-none md:pl-[124px]"
      >
        <div className="mx-auto h-full max-w-[1320px] px-4 py-6 sm:px-6 md:px-5">
          <ErrorBoundary resetKey={location.pathname}>
            <AnimatedOutlet />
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
