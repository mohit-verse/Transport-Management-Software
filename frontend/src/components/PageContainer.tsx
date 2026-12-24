import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Menu } from 'lucide-react';
import { cn } from '../utils/utils';
import { useUIStore } from '../store/uiStore';
import { FloatingUtilityCluster } from './FloatingUtilityCluster';

interface PageContainerProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  backTo?: string;
  hideBack?: boolean;
}

function getFallbackRoute(pathname: string): string {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length <= 1) return '/dashboard';
  if (segments[0] === 'settings' && segments.length === 2) return '/dashboard';
  if (segments[segments.length - 1] === 'edit') {
    return '/' + segments.slice(0, -1).join('/');
  }
  return '/' + segments.slice(0, -1).join('/');
}

export const PageContainer: React.FC<PageContainerProps> = ({
  title,
  subtitle,
  children,
  actions,
  className,
  backTo,
  hideBack,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const setMobileMenuOpen = useUIStore((s) => s.setMobileMenuOpen);
  const isDashboard = location.pathname === '/' || location.pathname === '/dashboard';
  const showBack = !hideBack && !isDashboard;

  const handleBack = () => {
    const state = location.state as { from?: { pathname?: string; search?: string } | string } | null;
    const from = state?.from;
    if (typeof from === 'string' && from.startsWith('/')) {
      navigate(from);
      return;
    }
    if (from && typeof from === 'object' && from.pathname) {
      navigate(`${from.pathname}${from.search || ''}`);
      return;
    }
    if (backTo) {
      navigate(backTo);
      return;
    }
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }
    navigate(getFallbackRoute(location.pathname));
  };

  return (
    <div className={cn('flex h-full flex-col', className)}>
      <header className="animate-header-enter mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open sidebar"
              className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-[#E4E4E4] bg-white text-[#0A0A0A] shadow-2xs transition-transform active:scale-95 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>

            {showBack && (
              <button
                type="button"
                onClick={handleBack}
                aria-label="Go back"
                title="Back (Esc)"
                className="inline-flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full border border-[#E4E4E4] bg-white text-[#4A4A4A] shadow-2xs transition-colors hover:border-[#CFCFCF] hover:text-[#0A0A0A] active:scale-95"
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              </button>
            )}

            <div className="min-w-0">
              <h1 className="truncate text-[26px] font-bold tracking-[-0.02em] text-[#0A0A0A] sm:text-[28px]">
                {title}
              </h1>
              {subtitle && <p className="mt-0.5 text-[13px] text-[#4A4A4A]">{subtitle}</p>}
            </div>
          </div>

          <FloatingUtilityCluster />
        </div>

        {actions && (
          <div className="flex flex-wrap items-center justify-end gap-2.5">{actions}</div>
        )}
      </header>
      <div className="animate-body-enter flex-1">{children}</div>
    </div>
  );
};
