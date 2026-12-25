import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  Truck,
  ArrowUpRight,
  Wallet,
  ShieldCheck,
  Clock,
  FileText,
  ArrowLeftRight,
  Receipt,
  Plus,
  FolderOpen,
} from 'lucide-react';
import api from '../services/api';
import { useAuthStore } from '../store/authStore';
import { PageContainer } from '../components/PageContainer';
import { AmountDisplay } from '../components/AmountDisplay';
import { OdometerNumber } from '../components/ui/OdometerNumber';
import { SubtleCardEntrance } from '../components/ui/MotionPrimitives';
import { StatusBadge, type StatusType } from '../components/StatusBadge';
import { DatePicker } from '../components/ui/DatePicker';
import { DetailSkeleton } from '../components/ui/Skeleton';

interface DashboardData {
  header: {
    user: { id: string; name: string; role: string };
  };
  businessSnapshot: {
    totalTrips: number;
    ownFleetTrips: number;
    financialSummary: {
      totalIncoming: number;
      totalOutgoing: number;
      netPnl: number;
    };
    partyCredits?: {
      creditGenerated: number;
      creditUtilized: number;
      remainingCredit: number;
    };
  };
  needsAttention: {
    pendingPodTrips: number;
    unpaidBills: number;
  };
  recentTrips: Array<{
    id: string;
    trip_number: string;
    trip_date: string;
    status: string;
  }>;
  recentPayments: Array<{
    id: string;
    payment_date: string;
    payment_type: string;
    amount: string | number;
    payment_status: string;
    payment_mode: string;
  }>;
}

const fetchDashboardData = async (fromDate: string, toDate: string): Promise<DashboardData> => {
  const params: Record<string, string> = {};
  if (fromDate) params.fromDate = fromDate;
  if (toDate) params.toDate = toDate;
  const { data } = await api.get('/api/dashboard', { params });
  return data.data;
};

const getTripStatusType = (status: string): StatusType => {
  switch (status) {
    case 'SETTLED':
      return 'SETTLED';
    case 'COMPLETED':
    case 'BILLED':
      return 'COMPLETED';
    case 'IN_TRANSIT':
      return 'IN_TRANSIT';
    case 'LOADING':
    case 'PENDING_POD':
      return 'LOADING';
    case 'CANCELLED':
      return 'CANCELLED';
    default:
      return 'CREATED';
  }
};

const getPaymentStatusType = (status: string): StatusType => {
  switch (status) {
    case 'ACTIVE':
    case 'COMPLETED':
      return 'ACTIVE';
    case 'REVERSED':
    case 'CANCELLED':
    case 'FAILED':
      return 'REVERSED';
    default:
      return 'ACTIVE';
  }
};

export const DashboardPage: React.FC = () => {
  const user = useAuthStore((s) => s.user);
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard', fromDate, toDate],
    queryFn: () => fetchDashboardData(fromDate, toDate),
  });

  const canMutate = user?.role === 'OWNER' || user?.role === 'STAFF';

  const actions = (
    <div className="flex flex-wrap items-center gap-2.5">
      <div className="w-36">
        <DatePicker value={fromDate} onChange={setFromDate} placeholder="From Date" size="sm" />
      </div>
      <div className="w-36">
        <DatePicker value={toDate} onChange={setToDate} placeholder="To Date" size="sm" />
      </div>
      {canMutate && (
        <>
          <Link
            to="/trips/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-[#CFCFCF] bg-white px-4 text-xs font-semibold text-[#0A0A0A] transition-colors hover:bg-[#F7F7F7]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>New Trip</span>
          </Link>
          <Link
            to="/payments/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#111111] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1F1F1F]"
          >
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Record Payment</span>
          </Link>
          <Link
            to="/bills/new"
            className="inline-flex h-10 items-center gap-1.5 rounded-full srl-gradient px-4 text-xs font-semibold text-[#0A0A0A] transition-opacity hover:opacity-90"
          >
            <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Generate Bill</span>
          </Link>
        </>
      )}
    </div>
  );

  const incoming = Math.round(Number(data?.businessSnapshot.financialSummary.totalIncoming || 0));
  const outgoing = Math.round(Number(data?.businessSnapshot.financialSummary.totalOutgoing || 0));
  const netPnl = Math.round(Number(data?.businessSnapshot.financialSummary.netPnl || 0));
  const credits = Math.round(Number(data?.businessSnapshot.partyCredits?.remainingCredit || 0));
  const maxFlow = Math.max(incoming, outgoing, 1);
  const incomingPct = Math.round((incoming / maxFlow) * 100);
  const outgoingPct = Math.round((outgoing / maxFlow) * 100);

  return (
    <PageContainer
      title={`Good morning, ${user?.name || data?.header?.user?.name || 'Rajesh Sharma'}`}
      subtitle="Operational & payment-based overview across trips, receivables, and fleet."
      actions={actions}
    >
      {isLoading ? (
        <DetailSkeleton />
      ) : isError ? (
        <div className="mb-4 rounded-2xl border border-[#E14F1F] bg-[#FDEEE8] p-4 text-sm font-medium text-[#B8390F]">
          Error loading dashboard data: {error instanceof Error ? error.message : 'Unknown error'}
        </div>
      ) : data ? (
        <div className="space-y-6">
          {/* Hero Bento Row */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left Hero Card: Total Receivables + Financial Position */}
            <SubtleCardEntrance delay={0} className="flex flex-col justify-between gap-4 rounded-3xl border border-[#E4E4E4] bg-white p-5 lg:col-span-4">
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[13px] font-semibold text-[#4A4A4A]">Total Receivables</span>
                  <span className="rounded-full bg-[#F0F0F0] border border-[#CFCFCF] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#0A0A0A]">
                    ACTIVE INCOMING
                  </span>
                </div>
                <div className="text-[28px] font-bold tracking-tight text-[#0A0A0A]">
                  <AmountDisplay amount={incoming} />
                </div>
                <div className="flex items-center gap-2 text-xs text-[#595959]">
                  <span className="rounded-full border border-[#E14F1F]/50 bg-[#FDEEE8] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#B8390F]">
                    Payment-Based
                  </span>
                  <span>From active incoming receipts</span>
                </div>
              </div>

              {canMutate && (
                <div className="grid grid-cols-2 gap-2.5">
                  <Link
                    to="/payments/new"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#111111] px-3 text-xs font-semibold text-white transition-colors hover:bg-[#1F1F1F]"
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Payment</span>
                  </Link>
                  <Link
                    to="/bills/new"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#F0F0F0] px-3 text-xs font-semibold text-[#0A0A0A] transition-colors hover:bg-[#E4E4E4]"
                  >
                    <Receipt className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>New Bill</span>
                  </Link>
                </div>
              )}

              <Link
                to="/parties"
                className="flex flex-col gap-2 rounded-2xl border border-[#E4E4E4] bg-[#F7F7F7] p-3.5 transition-colors hover:bg-[#F0F0F0]"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-[#0A0A0A]">
                  <span>Available Party Credits (FIFO)</span>
                  <span className="font-mono text-[11px] text-[#B8390F]">Parties &rarr;</span>
                </div>
                <div className="text-lg font-bold text-[#0A0A0A]">
                  <AmountDisplay amount={credits} />
                </div>
              </Link>
            </SubtleCardEntrance>

            {/* Middle 2x2 KPI Bento */}
            <SubtleCardEntrance delay={0.03} className="grid grid-cols-2 gap-3 rounded-3xl border border-[#E4E4E4] bg-white p-4 lg:col-span-4">
              {/* Top-left Hero Gradient Tile: Total Trips */}
              <div className="srl-card-hover flex flex-col justify-between rounded-[20px] srl-gradient p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#0A0A0A]">Total Trips</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#111111] text-white">
                    <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="font-mono text-2xl font-bold text-[#0A0A0A]">
                  <OdometerNumber value={Math.round(data.businessSnapshot.totalTrips)} />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="rounded-full bg-[#111111] px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                    OPS
                  </span>
                  <span className="text-[11px] font-medium text-[#0A0A0A]">All trips</span>
                </div>
              </div>

              {/* Top-right: Total Payables */}
              <div className="srl-card-hover flex flex-col justify-between rounded-[20px] border border-[#E4E4E4] bg-[#F7F7F7] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A4A4A]">Total Payables</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E4E4] bg-white text-[#0A0A0A]">
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="text-xl font-bold text-[#0A0A0A]">
                  <AmountDisplay amount={outgoing} />
                </div>
                <span className="text-[11px] text-[#595959]">Active outgoing</span>
              </div>

              {/* Bottom-left: Net P&L */}
              <div className="srl-card-hover flex flex-col justify-between rounded-[20px] border border-[#E4E4E4] bg-[#F7F7F7] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A4A4A]">Net P&amp;L (Pay)</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E4E4] bg-white text-[#0A0A0A]">
                    <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="text-xl font-bold text-[#0A0A0A]">
                  <AmountDisplay amount={netPnl} />
                </div>
                <span className="text-[11px] text-[#595959]">Not statutory</span>
              </div>

              {/* Bottom-right: Own Fleet Trips */}
              <Link
                to="/own-fleet"
                className="srl-card-hover flex flex-col justify-between rounded-[20px] border border-[#E4E4E4] bg-[#F7F7F7] p-4 hover:bg-[#F0F0F0]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A4A4A]">Own Fleet Trips</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#E4E4E4] bg-white text-[#0A0A0A]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </div>
                <div className="font-mono text-2xl font-bold text-[#0A0A0A]">
                  <OdometerNumber value={Math.round(data.businessSnapshot.ownFleetTrips)} />
                </div>
                <span className="text-[11px] text-[#595959]">SRL-owned trucks</span>
              </Link>
            </SubtleCardEntrance>

            {/* Right Card: Payment Flow Summary */}
            <SubtleCardEntrance delay={0.06} className="flex flex-col justify-between gap-4 rounded-3xl border border-[#E4E4E4] bg-white p-5 lg:col-span-4">
              <div>
                <h2 className="text-[17px] font-bold text-[#0A0A0A]">Cash Flow &amp; P&amp;L</h2>
                <p className="text-xs text-[#4A4A4A]">Active Incoming vs Active Outgoing</p>
              </div>

              <div className="space-y-4 rounded-2xl border border-[#E4E4E4] bg-[#F7F7F7] p-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0A0A0A]">
                      Incoming (<OdometerNumber value={incomingPct} suffix="%" />)
                    </span>
                    <AmountDisplay amount={incoming} className="text-xs" />
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#E4E4E4]">
                    <div
                      className="h-full w-full origin-left rounded-full srl-gradient transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                      style={{ transform: `scaleX(${Math.max(incomingPct, 6) / 100})` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0A0A0A]">
                      Outgoing (<OdometerNumber value={outgoingPct} suffix="%" />)
                    </span>
                    <AmountDisplay amount={outgoing} className="text-xs" />
                  </div>
                  <div className="h-3 w-full overflow-hidden rounded-full bg-[#E4E4E4]">
                    <div
                      className="h-full w-full origin-left rounded-full bg-[#111111] transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                      style={{ transform: `scaleX(${Math.max(outgoingPct, 6) / 100})` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[#595959]">Active Payments Only</span>
                <Link to="/reports" className="font-semibold text-[#B8390F] hover:underline">
                  View P&amp;L Report &rarr;
                </Link>
              </div>
            </SubtleCardEntrance>
          </section>

          {/* Needs Attention Strip */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#0A0A0A]">Needs Attention</h2>
              <span className="text-xs text-[#595959]">Operational alerts &amp; pending settlements</span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Link
                to="/trips"
                className="srl-card-hover flex flex-col justify-between gap-2 rounded-[20px] bg-[#111111] p-4 hover:opacity-95"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">Pending PODs</span>
                  <Clock className="h-4 w-4 text-[#F8A888]" aria-hidden="true" />
                </div>
                <div className="flex items-end justify-between">
                  <span className="font-mono text-[26px] font-bold text-white">
                    <OdometerNumber value={String(Math.round(data.needsAttention.pendingPodTrips))} />
                  </span>
                  <span className="text-[11px] text-[#F8A888]">Awaiting POD</span>
                </div>
              </Link>

              <Link
                to="/bills"
                className="srl-card-hover flex flex-col justify-between gap-2 rounded-[20px] border border-[#E4E4E4] bg-white p-4 hover:bg-[#F7F7F7]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A4A4A]">Unpaid Bills</span>
                  <FileText className="h-4 w-4 text-[#0A0A0A]" aria-hidden="true" />
                </div>
                <div className="flex items-end justify-between">
                  <span className="font-mono text-[26px] font-bold text-[#0A0A0A]">
                    <OdometerNumber value={String(Math.round(data.needsAttention.unpaidBills))} />
                  </span>
                  <span className="text-[11px] text-[#595959]">Generated / Submitted</span>
                </div>
              </Link>

              <Link
                to="/own-fleet"
                className="srl-card-hover flex flex-col justify-between gap-2 rounded-[20px] border border-[#E4E4E4] bg-white p-4 hover:bg-[#F7F7F7]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A4A4A]">Own Fleet</span>
                  <ShieldCheck className="h-4 w-4 text-[#0A0A0A]" aria-hidden="true" />
                </div>
                <div className="flex items-end justify-between">
                  <span className="font-mono text-[26px] font-bold text-[#0A0A0A]">
                    <OdometerNumber value={String(Math.round(data.businessSnapshot.ownFleetTrips))} />
                  </span>
                  <span className="text-[11px] text-[#595959]">Fleet trips</span>
                </div>
              </Link>

              <Link
                to="/documents"
                className="srl-card-hover flex flex-col justify-between gap-2 rounded-[20px] border border-[#E4E4E4] bg-white p-4 hover:bg-[#F7F7F7]"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#4A4A4A]">Documents Index</span>
                  <FolderOpen className="h-4 w-4 text-[#0A0A0A]" aria-hidden="true" />
                </div>
                <div className="flex items-end justify-between">
                  <span className="text-sm font-bold text-[#0A0A0A]">POD / RC / Ins</span>
                  <span className="font-mono text-[11px] font-semibold text-[#B8390F]">Open &rarr;</span>
                </div>
              </Link>
            </div>
          </section>

          {/* Recent Trips & Recent Payments Tables */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="overflow-hidden rounded-3xl border border-[#E4E4E4] bg-white">
              <div className="flex items-center justify-between border-b border-[#E4E4E4] px-5 py-4">
                <h2 className="text-base font-bold text-[#0A0A0A]">Recent Trips</h2>
                <Link to="/trips" className="text-xs font-semibold text-[#B8390F] hover:underline">
                  View all trips &rarr;
                </Link>
              </div>
              {data.recentTrips.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#595959]">No recent trips.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#E4E4E4] text-sm">
                    <thead className="bg-[#F7F7F7]">
                      <tr>
                        <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Trip No
                        </th>
                        <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Date
                        </th>
                        <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E4] bg-white">
                      {data.recentTrips.map((trip) => (
                        <tr key={trip.id} className="hover:bg-[#F7F7F7]">
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0A0A0A]">
                            <Link to={`/trips/${trip.id}`} className="hover:text-[#B8390F] hover:underline">
                              {trip.trip_number}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#4A4A4A]">
                            {trip.trip_date ? new Date(trip.trip_date).toLocaleDateString() : 'N/A'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <StatusBadge status={getTripStatusType(trip.status)} label={trip.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="overflow-hidden rounded-3xl border border-[#E4E4E4] bg-white">
              <div className="flex items-center justify-between border-b border-[#E4E4E4] px-5 py-4">
                <h2 className="text-base font-bold text-[#0A0A0A]">Recent Payments</h2>
                <Link to="/payments" className="text-xs font-semibold text-[#B8390F] hover:underline">
                  Payment Ledger &rarr;
                </Link>
              </div>
              {data.recentPayments.length === 0 ? (
                <div className="p-6 text-center text-sm text-[#595959]">No recent payments.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#E4E4E4] text-sm">
                    <thead className="bg-[#F7F7F7]">
                      <tr>
                        <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Date
                        </th>
                        <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Type
                        </th>
                        <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Amount
                        </th>
                        <th className="px-4 py-3 text-right text-[11px] font-semibold uppercase tracking-wider text-[#595959]">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E4] bg-white">
                      {data.recentPayments.map((payment) => (
                        <tr key={payment.id} className="hover:bg-[#F7F7F7]">
                          <td className="px-4 py-3 text-xs text-[#4A4A4A]">
                            {payment.payment_date ? new Date(payment.payment_date).toLocaleDateString() : 'N/A'}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs font-semibold text-[#0A0A0A]">
                            <Link to={`/payments/${payment.id}`} className="hover:text-[#B8390F] hover:underline">
                              {payment.payment_type}
                            </Link>
                          </td>
                          <td className="px-4 py-3 text-right text-xs">
                            <AmountDisplay amount={Number(payment.amount)} />
                          </td>
                          <td className="px-4 py-3 text-right">
                            <StatusBadge
                              status={getPaymentStatusType(payment.payment_status)}
                              label={payment.payment_status}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="rounded-2xl border border-[#CFCFCF] bg-[#F0F0F0] px-4 py-3 text-xs text-[#4A4A4A]">
            Payment-based P&amp;L is derived exclusively from active Payment Module records (Net P&amp;L = Active Incoming &minus; Active Outgoing). Not a statutory accounting statement.
          </div>
        </div>
      ) : null}
    </PageContainer>
  );
};

export default DashboardPage;
