import { useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getParty,
  getPartyFinancials,
  getPartyAvailableCredits,
  getPartyTrips,
  getPartyBills,
  getPartyPayments,
  updatePartyBillingConfig,
} from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Breadcrumb, buildFromState } from '../components/ui/Breadcrumb';
import { DetailSkeleton } from '../components/ui/Skeleton';
import { AmountDisplay } from '../components/AmountDisplay';
import { StatusBadge } from '../components/StatusBadge';

export default function PartyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const { data: partyData, isLoading: partyLoading } = useQuery({
    queryKey: ['party', id],
    queryFn: () => getParty(id!),
    enabled: !!id,
  });

  const { data: financialsData, isLoading: finLoading } = useQuery({
    queryKey: ['party-financials', id],
    queryFn: () => getPartyFinancials(id!),
    enabled: !!id,
  });

  const { data: creditsData } = useQuery({
    queryKey: ['party-credits', id],
    queryFn: () => getPartyAvailableCredits(id!),
    enabled: !!id,
  });

  const { data: tripsData, isLoading: tripsLoading } = useQuery({
    queryKey: ['party-trips', id],
    queryFn: () => getPartyTrips(id!),
    enabled: !!id,
  });

  const { data: billsData, isLoading: billsLoading } = useQuery({
    queryKey: ['party-bills', id],
    queryFn: () => getPartyBills(id!),
    enabled: !!id,
  });

  const { data: paymentsData, isLoading: payLoading } = useQuery({
    queryKey: ['party-payments', id],
    queryFn: () => getPartyPayments(id!),
    enabled: !!id,
  });

  const [billingConfigJson, setBillingConfigJson] = useState('');
  const [isEditingBilling, setIsEditingBilling] = useState(false);

  const updateBillingMutation = useMutation({
    mutationFn: (config: any) => updatePartyBillingConfig(id!, config),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['party', id] });
      setIsEditingBilling(false);
    },
  });

  if (partyLoading || finLoading || tripsLoading || billsLoading || payLoading) {
    return (
      <div className="mx-auto max-w-7xl p-6">
        <DetailSkeleton />
      </div>
    );
  }

  const party = partyData?.data;
  if (!party) {
    return <div className="p-6 text-[#DC2626]">Party not found</div>;
  }

  // Support both canonical nested response and flat fallback shape
  const rawFin = financialsData?.data || {};
  const fp = rawFin.financialPosition || {};
  const cp = rawFin.creditPosition || {};
  const ti = rawFin.tdsInformation || {};

  const totalReceivable = Number(fp.totalReceivable ?? rawFin.total_billed ?? 0);
  const amountReceived = Number(fp.amountReceived ?? rawFin.total_paid ?? 0);
  const outstanding = Number(fp.outstanding ?? rawFin.outstanding ?? 0);
  const deductions = Number(fp.deductions ?? 0);
  const totalTds = Number(ti.totalTdsDeducted ?? fp.tds ?? rawFin.total_tds ?? 0);

  const creditGenerated = Number(cp.creditGenerated ?? rawFin.credit ?? 0);
  const creditUtilized = Number(cp.creditUtilized ?? 0);
  const creditAvailable = Number(
    cp.creditRemaining ?? cp.currentCredit ?? rawFin.credit ?? 0
  );
  // Positive = net credit in party's favor, Negative = net due owed by party
  const netBalance =
    rawFin.current_balance !== undefined && !rawFin.financialPosition
      ? Number(rawFin.current_balance)
      : creditAvailable - outstanding;

  const isTdsApplicable = Boolean(party.tds_applicable ?? party.is_tds_applicable);
  const addressText = [party.full_address ?? party.address, party.city, party.state]
    .filter(Boolean)
    .join(', ');

  const trips = tripsData?.data || [];
  const bills = billsData?.data || [];
  const payments = paymentsData?.data || [];
  const availableCreditSources = creditsData?.data || [];

  const handleEditBilling = () => {
    setBillingConfigJson(JSON.stringify(party.billing_configuration || {}, null, 2));
    setIsEditingBilling(true);
  };

  const handleSaveBilling = () => {
    try {
      const config = JSON.parse(billingConfigJson);
      updateBillingMutation.mutate(config);
    } catch {
      alert('Invalid JSON format');
    }
  };

  const backState = buildFromState(location.pathname, location.search, party.name);

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-6">
      <Breadcrumb
        showBack
        fallbackBackTo="/parties"
        items={[{ label: 'Parties / Companies', to: '/parties' }, { label: party.name }]}
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-[#111827]">{party.name}</h1>
          <StatusBadge status={party.party_type === 'COMPANY' ? 'info' : 'default'} label={party.party_type} />
        </div>
        <div className="flex items-center gap-2">
          {user?.role !== 'CA' && (
            <>
              <button
                onClick={() => navigate(`/payments/new`)}
                className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-[#111827] hover:bg-gray-50 transition-colors"
              >
                Record Payment
              </button>
              <button
                onClick={() => navigate(`/parties/${id}/edit`, { state: backState })}
                className="rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
              >
                Edit Master Info
              </button>
            </>
          )}
        </div>
      </div>

      {/* Synchronized KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-[#6B7280]">Total Receivable</div>
          <div className="mt-1 text-xl font-bold">
            <AmountDisplay amount={totalReceivable} />
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-[#6B7280]">Amount Received (Payments)</div>
          <div className="mt-1 text-xl font-bold">
            <AmountDisplay amount={amountReceived} className="text-[#166534]" />
          </div>
        </div>
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-xs">
          <div className="text-xs font-medium text-[#6B7280]">Outstanding Due</div>
          <div className="mt-1 text-xl font-bold">
            <AmountDisplay amount={outstanding} className={outstanding > 0 ? 'text-[#DC2626]' : 'text-[#111827]'} />
          </div>
        </div>
        <div
          className={`rounded-xl border p-4 shadow-xs ${
            creditAvailable > 0
              ? 'border-[#BBF7D0] bg-[#DCFCE7]/50'
              : 'border-gray-200 bg-white'
          }`}
        >
          <div className="text-xs font-medium text-[#166534]">Credit Available</div>
          <div className="mt-1 text-xl font-bold">
            <AmountDisplay amount={creditAvailable} className="text-[#166534]" />
          </div>
          {creditGenerated > 0 && (
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#166534]/80">
              <span>Gen: <AmountDisplay amount={creditGenerated} className="text-[11px] text-[#166534]" /></span>
              <span>&bull;</span>
              <span>Used: <AmountDisplay amount={creditUtilized} className="text-[11px] text-[#166534]" /></span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {/* Master Information */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-[#111827]">
            Master Information
          </h2>
          <div className="space-y-2.5 text-sm">
            <p><span className="font-medium text-[#6B7280]">Type:</span> {party.party_type}</p>
            <p><span className="font-medium text-[#6B7280]">Mobile:</span> <span className="font-mono">{party.primary_mobile}</span></p>
            <p>
              <span className="font-medium text-[#6B7280]">Address:</span>{' '}
              {addressText || '—'}{party.pin_code ? ` - ${party.pin_code}` : ''}
            </p>
            <p><span className="font-medium text-[#6B7280]">GSTIN:</span> <span className="font-mono">{party.gstin || 'N/A'}</span></p>
            <p><span className="font-medium text-[#6B7280]">PAN:</span> <span className="font-mono">{party.pan_number || 'N/A'}</span></p>
            <p><span className="font-medium text-[#6B7280]">TDS Applicable:</span> {isTdsApplicable ? 'Yes' : 'No'}</p>
          </div>
        </div>

        {/* Financial Position */}
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-[#111827]">
            Financial Position
          </h2>
          <div className="space-y-2.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">Current Balance (Net):</span>
              <span className="font-semibold">
                <AmountDisplay
                  amount={netBalance}
                  className={netBalance >= 0 ? 'text-[#166534]' : 'text-[#DC2626]'}
                />
                <span className="ml-1.5 text-[11px] font-normal text-[#6B7280]">
                  {netBalance > 0 ? '(Cr)' : netBalance < 0 ? '(Dr)' : ''}
                </span>
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">Total Receivable / Billed:</span>
              <AmountDisplay amount={totalReceivable} />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">Total Received (Active Payments):</span>
              <AmountDisplay amount={amountReceived} className="text-[#166534]" />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">Deductions:</span>
              <AmountDisplay amount={deductions} />
            </div>
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">Outstanding:</span>
              <AmountDisplay amount={outstanding} className={outstanding > 0 ? 'text-[#DC2626]' : ''} />
            </div>
            <div className="flex items-center justify-between border-t border-gray-100 pt-2">
              <span className="font-semibold text-[#166534]">Credit Available:</span>
              <AmountDisplay amount={creditAvailable} className="font-bold text-[#166534]" />
            </div>
          </div>
        </div>
      </div>

      {/* Party Credit Ledger (directly from Payment Module allocations) */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#111827]">Credit Ledger</h2>
            <p className="text-xs text-[#6B7280]">
              Derived directly from active Payment Module allocations (FIFO-eligible credits)
            </p>
          </div>
          <StatusBadge
            status={creditAvailable > 0 ? 'ACTIVE' : 'default'}
            label={creditAvailable > 0 ? `Available: ₹${Math.round(creditAvailable).toLocaleString('en-IN')}` : 'No Active Credit'}
          />
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-[#F9FAFB]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Source Payment ID</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Payment Date</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase text-[#6B7280]">Generated</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase text-[#6B7280]">Utilized</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase text-[#6B7280]">Remaining</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {availableCreditSources.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-6 text-center text-[#6B7280]">
                    No active unutilized credit balances from payments.
                  </td>
                </tr>
              ) : (
                availableCreditSources.map((c: any) => (
                  <tr
                    key={c.credit_allocation_id}
                    onClick={() => navigate(`/payments/${c.payment_id}`, { state: backState })}
                    className="cursor-pointer transition-colors hover:bg-[#EFF6FF]/60"
                  >
                    <td className="whitespace-nowrap px-6 py-3 font-mono font-semibold text-[#2563EB]">
                      {c.payment_id_code || c.payment_id?.slice(0, 8)}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-[#374151]">
                      {c.payment_date ? new Date(c.payment_date).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      <AmountDisplay amount={Number(c.generated_amount || 0)} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      <AmountDisplay amount={Number(c.utilized_amount || 0)} className="text-[#6B7280]" />
                    </td>
                    <td className="whitespace-nowrap px-6 py-3 text-right">
                      <AmountDisplay amount={Number(c.remaining_amount || 0)} className="font-semibold text-[#166534]" />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* TDS Information */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-[#111827]">
          TDS Information
        </h2>
        <div className="space-y-2 text-sm">
          <p><span className="font-medium text-[#6B7280]">TDS Applicable:</span> {isTdsApplicable ? 'Yes' : 'No'}</p>
          <p className="flex items-center gap-2">
            <span className="font-medium text-[#6B7280]">Total TDS Deducted:</span>
            <AmountDisplay amount={totalTds} />
          </p>
        </div>
      </div>

      {/* Billing Configuration */}
      {party.party_type === 'COMPANY' && (
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <div className="mb-4 flex items-center justify-between border-b border-gray-100 pb-2">
            <h2 className="text-lg font-semibold text-[#111827]">Billing Configuration</h2>
            {user?.role === 'OWNER' && !isEditingBilling && (
              <button
                onClick={handleEditBilling}
                className="text-sm font-medium text-[#2563EB] hover:underline"
              >
                Edit Config
              </button>
            )}
          </div>
          {isEditingBilling ? (
            <div className="space-y-4">
              <textarea
                className="h-32 w-full rounded-lg border border-gray-300 p-2.5 font-mono text-sm focus:border-[#2563EB] focus:outline-none"
                value={billingConfigJson}
                onChange={(e) => setBillingConfigJson(e.target.value)}
              />
              <div className="flex gap-2">
                <button
                  onClick={handleSaveBilling}
                  disabled={updateBillingMutation.isPending}
                  className="rounded-lg bg-[#16A34A] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-green-700"
                >
                  Save
                </button>
                <button
                  onClick={() => setIsEditingBilling(false)}
                  className="rounded-lg border border-gray-300 bg-white px-3.5 py-1.5 text-sm font-medium text-[#374151] hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <pre className="overflow-auto rounded-lg bg-[#F9FAFB] p-4 font-mono text-xs text-[#374151]">
              {JSON.stringify(party.billing_configuration || {}, null, 2)}
            </pre>
          )}
        </div>
      )}

      {/* Tables for Trips, Bills, Payments */}
      <div className="grid grid-cols-1 gap-6">
        {/* Trip Position */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-[#111827]">
            Trip Position (Recent)
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Trip / LR No</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Date</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Route</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {trips.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-4 text-center text-[#6B7280]">No trips found</td></tr>
                ) : (
                  trips.slice(0, 10).map((t: any) => (
                    <tr
                      key={t.id}
                      onClick={() => navigate(`/trips/${t.id}`, { state: backState })}
                      className="cursor-pointer hover:bg-[#EFF6FF]/60"
                    >
                      <td className="px-4 py-2.5 font-mono font-medium text-[#2563EB]">
                        {t.lr_number || t.trip_number || t.id.slice(0, 8)}
                      </td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {new Date(t.trip_date || t.start_date || t.created_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {(t.origin || t.route?.origin || '—')} to {(t.destination || t.route?.destination || '—')}
                      </td>
                      <td className="px-4 py-2.5"><StatusBadge status={t.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Bill Position */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-[#111827]">
            Bill Position
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Bill Number</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Date</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-[#6B7280]">Amount</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {bills.length === 0 ? (
                  <tr><td colSpan={4} className="px-4 py-4 text-center text-[#6B7280]">No bills found</td></tr>
                ) : (
                  bills.map((b: any) => (
                    <tr
                      key={b.id}
                      onClick={() => navigate(`/bills/${b.id}`, { state: backState })}
                      className="cursor-pointer hover:bg-[#EFF6FF]/60"
                    >
                      <td className="px-4 py-2.5 font-mono font-medium text-[#2563EB]">{b.bill_number}</td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {new Date(b.bill_date || b.created_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5 text-right"><AmountDisplay amount={b.total_amount} /></td>
                      <td className="px-4 py-2.5"><StatusBadge status={b.bill_status || b.status} /></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment Activity (including credit generated per payment) */}
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-lg font-semibold text-[#111827]">
            Payment Activity
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Payment ID</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Date</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Mode</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-[#6B7280]">Amount</th>
                  <th className="px-4 py-2.5 text-right text-xs font-semibold uppercase text-[#6B7280]">Credit Generated</th>
                  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-[#6B7280]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {payments.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-4 text-center text-[#6B7280]">No payments found</td></tr>
                ) : (
                  payments.map((p: any) => (
                    <tr
                      key={p.id}
                      onClick={() => navigate(`/payments/${p.id}`, { state: backState })}
                      className="cursor-pointer hover:bg-[#EFF6FF]/60"
                    >
                      <td className="px-4 py-2.5 font-mono font-medium text-[#2563EB]">
                        <Link
                          to={`/payments/${p.id}`}
                          state={backState}
                          onClick={(e) => e.stopPropagation()}
                          className="hover:underline"
                        >
                          {p.payment_id || `${p.id.slice(0, 8)}...`}
                        </Link>
                      </td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {new Date(p.payment_date || p.created_at).toLocaleDateString('en-IN')}
                      </td>
                      <td className="px-4 py-2.5 text-[#374151]">{p.payment_mode}</td>
                      <td className="px-4 py-2.5 text-right">
                        <AmountDisplay amount={p.amount} className="text-[#166534]" />
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        {Number(p.credit_generated || 0) > 0 ? (
                          <span className="inline-flex items-center rounded-full bg-[#DCFCE7] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#166534]">
                            +<AmountDisplay amount={p.credit_generated} className="text-xs text-[#166534]" />
                          </span>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <StatusBadge status={p.payment_status || 'ACTIVE'} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
