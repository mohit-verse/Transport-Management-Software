import React, { useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { TopHeader } from './TopHeader';
import { useAuthStore } from '../store/authStore';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';

export const AppLayout: React.FC = () => {
  const token = useAuthStore((state) => state.token);
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <Sidebar />

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 srl-modal-backdrop"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="animate-fade-in relative z-50 flex w-full max-w-xs flex-1 flex-col bg-white shadow-2xl">
            <Sidebar isMobile onClose={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex w-0 flex-1 flex-col overflow-hidden">
        <TopHeader onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)} />
        <main className="relative z-0 flex-1 overflow-y-auto focus:outline-none">
          <div
            key={location.pathname}
            className="animate-page-enter h-full py-6 px-4 sm:px-6 md:px-8"
          >
            <ErrorBoundary>
              <Outlet />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
};
