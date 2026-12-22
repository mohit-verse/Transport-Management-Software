import { useCallback, useMemo, useRef, useState } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Phone, Plus, Search, Truck, Building2 } from 'lucide-react';
import api from '../services/api';
import { PageContainer } from '../components/PageContainer';
import { StatusBadge } from '../components/StatusBadge';
import { AmountDisplay } from '../components/AmountDisplay';
import { CustomSelect } from '../components/ui/CustomSelect';
import { Breadcrumb, buildFromState } from '../components/ui/Breadcrumb';
import { TableSkeleton } from '../components/ui/Skeleton';
import { Button } from '../components/Button';
import { useDebounce } from '../hooks/useDebounce';
import { useAuthStore } from '../store/authStore';

export interface Trip {
  id: string;
  trip_number: string;
  vehicle_number: string;
  vehicle_type?: string | null;
  vehicle_relationship?: 'MARKET' | 'OWN_FLEET';
  party_name?: string | null;
  driver_name?: string | null;
  driver_mobile: string;
  route_from: string;
  route_to: string;
  trip_date?: string | null;
  loading_date: string;
  unloading_date: string | null;
  receivable_amount?: number | string | null;
  trip_status: 'CREATED' | 'LOADING' | 'IN_TRANSIT' | 'COMPLETED' | 'SETTLED' | 'CANCELLED';
  status?: string;
}

const formatShortDate = (d?: string | null) => {
  if (!d) return '—';
  const parsed = new Date(d);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export const TripsPage = () => {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [status, setStatus] = useState('');
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);

  const user = useAuthStore((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();

  const queryParams = useMemo(() => {
    const params: Record<string, string> = {};
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (status) params.status = status;
    return params;
  }, [debouncedSearch, status]);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['trips', debouncedSearch, status],
    queryFn: async () => {
      const res = await api.get('/api/trips', { params: queryParams });
      const raw = res.data?.data;
      return (Array.isArray(raw) ? raw : []) as Trip[];
    },
    placeholderData: keepPreviousData,
  });

  const trips = data || [];
  const canCreate = user?.role === 'OWNER' || user?.role === 'STAFF';
  const backState = useMemo(
    () => buildFromState(location.pathname, location.search, 'Trips'),
    [location.pathname, location.search]
  );

  const handleCardKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>, idx: number, tripId: string) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        navigate(`/trips/${tripId}`, { state: backState });
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        cardRefs.current[Math.min(trips.length - 1, idx + 1)]?.focus();
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        cardRefs.current[Math.max(0, idx - 1)]?.focus();
      }
    },
    [backState, navigate, trips.length]
  );

  return (
    <PageContainer
      title="Trips"
      actions={
        canCreate ? (
          <Button onClick={() => navigate('/trips/new', { state: backState })} className="inline-flex items-center gap-1.5">
            <Plus className="h-4 w-4" />
            Create Trip
          </Button>
        ) : undefined
      }
    >
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Trips' }]} />
      <div className="flex flex-col gap-5">
        {/* Filters */}
        <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#94A3B8]" />
              <input
                type="text"
                placeholder="Search trip no, vehicle, party, route, LR..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
            </div>
            <div className="w-full sm:w-48">
              <CustomSelect
                value={status}
                onChange={setStatus}
                placeholder="All Statuses"
                options={[
                  { value: '', label: 'All Statuses' },
                  { value: 'CREATED', label: 'Created' },
                  { value: 'LOADING', label: 'Loading' },
                  { value: 'IN_TRANSIT', label: 'In Transit' },
                  { value: 'COMPLETED', label: 'Completed' },
                  { value: 'SETTLED', label: 'Settled' },
                  { value: 'CANCELLED', label: 'Cancelled' },
                ]}
              />
            </div>
          </div>
          {!isLoading && !isError && (
            <div className="text-xs font-medium text-[#6B7280]">
              {trips.length} {trips.length === 1 ? 'trip' : 'trips'}
            </div>
          )}
        </div>

        {/* Content */}
        {isLoading && <TableSkeleton rows={6} cols={4} />}

        {isError && (
          <div className="rounded-xl border border-red-200 bg-[#FEE2E2] p-6 text-center text-sm text-[#991B1B]">
            Error loading trips. {error instanceof Error ? error.message : 'Unknown error'}
          </div>
        )}

        {!isLoading && !isError && trips.length === 0 && (
          <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center">
            <Truck className="mx-auto mb-3 h-8 w-8 text-[#94A3B8]" />
            <p className="text-sm font-medium text-[#374151]">No trips found.</p>
            <p className="mt-1 text-xs text-[#6B7280]">Try adjusting your search or create a new trip.</p>
          </div>
        )}

        {!isLoading && !isError && trips.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {trips.map((trip, idx) => {
              const displayStatus = trip.trip_status || trip.status || 'CREATED';
              const receivable = Number(trip.receivable_amount ?? 0);
              return (
                <div
                  key={trip.id}
                  ref={(el) => { cardRefs.current[idx] = el; }}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigate(`/trips/${trip.id}`, { state: backState })}
                  onKeyDown={(e) => handleCardKeyDown(e, idx, trip.id)}
                  className="group flex cursor-pointer flex-col justify-between rounded-xl border border-gray-200 bg-white p-4 shadow-xs transition-all duration-150 hover:border-[#93C5FD] hover:shadow-md focus-visible:border-[#2563EB] focus-visible:ring-2 focus-visible:ring-[#2563EB]/25"
                >
                  <div>
                    {/* Header: Trip No + Status */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-mono text-sm font-bold text-[#2563EB] group-hover:text-[#1D4ED8]">
                          {trip.trip_number}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-[#111827]">
                            {trip.vehicle_number || '—'}
                          </span>
                          {trip.vehicle_type && (
                            <span className="rounded-md bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-semibold text-[#334155]">
                              {trip.vehicle_type}
                            </span>
                          )}
                          {trip.vehicle_relationship === 'OWN_FLEET' && (
                            <span className="rounded-md bg-[#EDE9FE] px-1.5 py-0.5 text-[10px] font-semibold text-[#5B21B6]">
                              Own Fleet
                            </span>
                          )}
                        </div>
                      </div>
                      <StatusBadge status={displayStatus} />
                    </div>

                    {/* Route Strip */}
                    <div className="mt-3.5 flex items-center gap-2 rounded-lg bg-[#F8FAFC] px-3 py-2 text-xs">
                      <span className="truncate font-semibold text-[#111827]">{trip.route_from || '—'}</span>
                      <ArrowRight className="h-3.5 w-3.5 flex-shrink-0 text-[#2563EB]" />
                      <span className="truncate font-semibold text-[#111827]">{trip.route_to || '—'}</span>
                    </div>

                    {/* Key Details */}
                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs text-[#6B7280]">
                      <div className="flex items-center gap-1.5 truncate">
                        <Building2 className="h-3.5 w-3.5 flex-shrink-0 text-[#94A3B8]" />
                        <span className="truncate text-[#374151]">{trip.party_name || '—'}</span>
                      </div>
                      <div className="flex items-center gap-1.5 truncate">
                        <Phone className="h-3.5 w-3.5 flex-shrink-0 text-[#94A3B8]" />
                        <span className="truncate font-mono text-[#374151]">{trip.driver_mobile || '—'}</span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 flex-shrink-0 text-[#94A3B8]" />
                        <span>
                          Load: <span className="font-medium text-[#374151]">{formatShortDate(trip.loading_date || trip.trip_date)}</span>
                          {trip.unloading_date && (
                            <>
                              {' '}· Unload: <span className="font-medium text-[#374151]">{formatShortDate(trip.unloading_date)}</span>
                            </>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Footer: Receivable / View cue */}
                  <div className="mt-3.5 flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs">
                    {trip.receivable_amount !== undefined && trip.receivable_amount !== null ? (
                      <div className="flex items-center gap-1.5">
                        <span className="text-[#6B7280]">Receivable:</span>
                        <AmountDisplay amount={receivable} className="text-xs font-semibold text-[#111827]" />
                      </div>
                    ) : (
                      <span className="text-[#94A3B8]">Open trip details</span>
                    )}
                    <span className="font-medium text-[#2563EB] opacity-80 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100">
                      View →
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </PageContainer>
  );
};

export default TripsPage;
