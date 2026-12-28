import React, { useEffect, useState } from 'react';
import { Outlet, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { useAuthStore } from '../store/authStore';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';

export const AppLayout: React.FC = () => {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Global keyboard Escape: close mobile menu first, else navigate back when not inside a dialog/input
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (mobileMenuOpen) {
        e.preventDefault();
        setMobileMenuOpen(false);
        return;
      }
      // Do not hijack Escape if a modal/dialog/listbox is open or an input is focused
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
  }, [location.pathname, location.state, mobileMenuOpen, navigate]);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Desktop Hover-Expand Sidebar */}
      <ErrorBoundary resetKey="sidebar">
        <Sidebar />
      </ErrorBoundary>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex overscroll-contain md:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 srl-modal-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="animate-fade-in relative z-50 flex h-full w-full max-w-xs flex-1 flex-col overflow-hidden bg-white shadow-2xl">
            <Sidebar isMobile onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex h-full min-h-0 w-0 flex-1 flex-col overflow-hidden">
        <ErrorBoundary resetKey={location.pathname}>
          <TopHeader onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)} />
        </ErrorBoundary>
        <main className="srl-scroll-region relative z-0 min-h-0 flex-1 overflow-y-auto overscroll-contain focus:outline-none">
          <div className="animate-page-enter min-h-full py-6 px-4 sm:px-6 md:px-8">
            <ErrorBoundary resetKey={location.pathname}>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
};
