import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, X, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { AmountDisplay } from './AmountDisplay';
import { StatusBadge, type StatusType } from './StatusBadge';
import { MacModal } from './ui/MacModal';

interface RawSearchItem {
  id: string;
  title?: string;
  subtitle?: string;
  amount?: number | string;
  total_amount?: number | string;
  status?: string;
  trip_number?: string;
  origin?: string;
  destination?: string;
  trip_date?: string;
  name?: string;
  primary_mobile?: string;
  mobile_number?: string;
  party_type?: string;
  vehicle_number?: string;
  type?: 'OWN' | 'MARKET';
  bill_number?: string;
  bill_status?: string;
  payment_id?: string;
  payment_type?: string;
  payment_mode?: string;
  payment_status?: string;
}

interface SearchResultItem {
  id: string;
  title: string;
  subtitle?: string;
  amount?: number | string;
  status?: string;
  targetPath?: string;
}

interface SearchResponse {
  trips?: SearchResultItem[];
  parties?: SearchResultItem[];
  vehicles?: SearchResultItem[];
  owners?: SearchResultItem[];
  bills?: SearchResultItem[];
  payments?: SearchResultItem[];
}

interface ApiSearchPayload {
  success?: boolean;
  data?: {
    trips?: RawSearchItem[];
    parties?: RawSearchItem[];
    vehicles?: RawSearchItem[];
    owners?: RawSearchItem[];
    bills?: RawSearchItem[];
    payments?: RawSearchItem[];
  };
  trips?: RawSearchItem[];
  parties?: RawSearchItem[];
  vehicles?: RawSearchItem[];
  owners?: RawSearchItem[];
  bills?: RawSearchItem[];
  payments?: RawSearchItem[];
}

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const mapStatusToType = (status: string): StatusType => {
  const s = status.toLowerCase();
  if (['completed', 'paid', 'success', 'active', 'settled'].includes(s)) return 'success';
  if (['pending', 'processing', 'warning', 'loading', 'in_transit', 'generated', 'submitted'].includes(s)) return 'warning';
  if (['error', 'failed', 'cancelled', 'overdue', 'reversed'].includes(s)) return 'error';
  return 'default';
};

function normalizeSearchResponse(payload: ApiSearchPayload): SearchResponse {
  const source = payload.data ?? payload;
  return {
    trips: (source.trips || []).map((t) => ({
      id: t.id,
      title: t.title || t.trip_number || 'Trip',
      subtitle: t.subtitle || [t.origin, t.destination].filter(Boolean).join(' → ') || undefined,
      amount: t.amount,
      status: t.status,
      targetPath: `/trips/${t.id}`,
    })),
    parties: (source.parties || []).map((p) => ({
      id: p.id,
      title: p.title || p.name || 'Party',
      subtitle: p.subtitle || [p.party_type?.replace(/_/g, ' '), p.primary_mobile].filter(Boolean).join(' • ') || undefined,
      amount: p.amount,
      status: p.status,
      targetPath: `/parties/${p.id}`,
    })),
    vehicles: (source.vehicles || []).map((v) => ({
      id: v.id,
      title: v.title || v.vehicle_number || 'Vehicle',
      subtitle: v.subtitle || (v.type === 'OWN' ? 'Own Fleet' : v.type === 'MARKET' ? 'Market Vehicle' : undefined),
      status: v.status,
      targetPath: v.type === 'OWN' ? `/own-fleet/${v.id}` : `/market-vehicles/${v.id}`,
    })),
    owners: (source.owners || []).map((o) => ({
      id: o.id,
      title: o.title || o.name || 'Vehicle Owner',
      subtitle: o.subtitle || o.mobile_number,
      status: o.status,
      targetPath: `/vehicle-owners/${o.id}`,
    })),
    bills: (source.bills || []).map((b) => ({
      id: b.id,
      title: b.title || b.bill_number || 'Bill',
      subtitle: b.subtitle,
      amount: b.amount ?? b.total_amount,
      status: b.status || b.bill_status,
      targetPath: `/bills/${b.id}`,
    })),
    payments: (source.payments || []).map((p) => ({
      id: p.id,
      title: p.title || p.payment_id || 'Payment',
      subtitle: p.subtitle || [p.payment_type, p.payment_mode?.replace(/_/g, ' ')].filter(Boolean).join(' • ') || undefined,
      amount: p.amount,
      status: p.status || p.payment_status,
      targetPath: `/payments/${p.id}`,
    })),
  };
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({ isOpen, onClose }) => {
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounce(query, 300);
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const handleClose = () => {
    setQuery('');
    onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['search', debouncedQuery],
    queryFn: async () => {
      if (!debouncedQuery) return null;
      const response = await api.get<ApiSearchPayload>('/api/search', { params: { q: debouncedQuery } });
      return normalizeSearchResponse(response.data);
    },
    enabled: debouncedQuery.length > 0,
  });

  const handleResultClick = (item: SearchResultItem, fallbackPath: string) => {
    handleClose();
    navigate(item.targetPath || `/${fallbackPath}/${item.id}`);
  };

  const categories = [
    { key: 'trips', label: 'Trips', path: 'trips' },
    { key: 'parties', label: 'Parties', path: 'parties' },
    { key: 'vehicles', label: 'Vehicles', path: 'market-vehicles' },
    { key: 'owners', label: 'Owners', path: 'vehicle-owners' },
    { key: 'bills', label: 'Bills', path: 'bills' },
    { key: 'payments', label: 'Payments', path: 'payments' },
  ] as const;

  const hasResults = data && categories.some((c) => data[c.key] && data[c.key]!.length > 0);
  const isInitial = !debouncedQuery;
  const isSearchEmpty = !isInitial && !isLoading && !isError && !hasResults;

  return (
    <MacModal
      isOpen={isOpen}
      onClose={handleClose}
      align="top"
      ariaLabel="Global search"
      className="mx-4 flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E4E4E4] bg-white/95"
    >
        {/* Search Input Header */}
        <div className="flex items-center border-b border-[#E4E4E4] bg-[#F7F7F7] px-5 py-3.5">
          <Search className="h-5 w-5 text-[#0A0A0A]" />
          <input
            ref={inputRef}
            type="text"
            className="flex-1 border-0 bg-transparent px-3 py-1.5 text-base text-[#0A0A0A] placeholder:text-[#595959] focus:outline-none focus:ring-0"
            placeholder="Search trips, parties, vehicles..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="global-search-input"
          />
          <button
            onClick={handleClose}
            className="rounded-full bg-white border border-[#E4E4E4] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#4A4A4A] hover:bg-[#F0F0F0] focus:outline-none"
            aria-label="Close search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto min-h-[300px]">
          {isInitial && (
            <div className="flex flex-col items-center justify-center h-full pt-16 text-gray-500">
              <Search className="w-12 h-12 text-gray-300 mb-4" />
              <p>Type to start searching...</p>
            </div>
          )}

          {isLoading && (
            <div className="flex flex-col items-center justify-center h-full pt-16 text-gray-500">
              <Loader2 className="w-8 h-8 text-blue-500 animate-spin mb-4" data-testid="search-loading" />
              <p>Searching...</p>
            </div>
          )}

          {isError && (
            <div className="flex flex-col items-center justify-center h-full pt-16 text-red-500" data-testid="search-error">
              <p>Error loading search results. Please try again.</p>
            </div>
          )}

          {isSearchEmpty && (
            <div className="flex flex-col items-center justify-center h-full pt-16 text-gray-500" data-testid="search-empty">
              <p>No results found for "{debouncedQuery}"</p>
            </div>
          )}

          {!isLoading && !isError && hasResults && (
            <div className="py-2" data-testid="search-results">
              {categories.map((category) => {
                const items = data[category.key];
                if (!items || items.length === 0) return null;

                return (
                  <div key={category.key} className="mb-4">
                    <div className="px-4 py-1 text-xs font-semibold tracking-wider text-gray-500 uppercase bg-gray-50">
                      {category.label}
                    </div>
                    <ul className="divide-y divide-gray-100">
                      {items.map((item) => (
                        <li key={item.id}>
                          <button
                            className="w-full text-left px-4 py-3 hover:bg-gray-50 flex items-center justify-between transition-colors focus:outline-none focus:bg-gray-50"
                            onClick={() => handleResultClick(item, category.path)}
                            data-testid={`result-item-${category.key}-${item.id}`}
                          >
                            <div className="flex-1 min-w-0 pr-4">
                              <p className="text-sm font-medium text-gray-900 truncate">
                                {item.title}
                              </p>
                              {item.subtitle && (
                                <p className="text-sm text-gray-500 truncate">
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-3 flex-shrink-0">
                              {item.amount !== undefined && (
                                <AmountDisplay amount={item.amount} className="text-sm" />
                              )}
                              {item.status && (
                                <StatusBadge
                                  status={mapStatusToType(item.status)}
                                  label={item.status}
                                />
                              )}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
    </MacModal>
  );
};
