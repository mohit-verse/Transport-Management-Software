import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../utils/utils';

interface PageContainerProps {
  title: string;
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
  children,
  actions,
  className,
  backTo,
  hideBack,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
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
    <div className={cn('flex flex-col h-full', className)}>
      <header className="flex flex-wrap items-center justify-between gap-3 pb-5 mb-5 border-b border-gray-200">
        <div className="flex items-center gap-3 min-w-0">
          {showBack && (
            <button
              type="button"
              onClick={handleBack}
              aria-label="Go back"
              title="Back (Esc)"
              className="inline-flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white text-[#374151] shadow-2xs transition-colors hover:border-gray-300 hover:bg-gray-50 hover:text-[#111827] focus-visible:border-[#2563EB]"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <h1 className="truncate text-2xl font-bold text-gray-900">{title}</h1>
        </div>
        {actions && <div className="flex gap-2">{actions}</div>}
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
};
