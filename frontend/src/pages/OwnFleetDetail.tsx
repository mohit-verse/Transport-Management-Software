import React, { useState } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '../components/PageContainer';
import { Breadcrumb, buildFromState } from '../components/ui/Breadcrumb';
import { DatePicker } from '../components/ui/DatePicker';
import { FileDropzone } from '../components/ui/FileDropzone';
import { DetailSkeleton } from '../components/ui/Skeleton';
import {
  getOwnFleetVehicle,
  getOwnFleetTrips,
  getOwnFleetExpenses,
  setOwnFleetMaintenance,
  setOwnFleetSold,
  getDocuments,
  uploadOwnFleetDocument,
  type OwnFleetExpenseDetail,
  type OwnFleetPaymentAllocation,
} from '../services/api';
import { useAuthStore } from '../store/authStore';

const STATUS_BADGE_MAP: Record<string, { label: string; className: string }> = {
  AVAILABLE: { label: 'AVAILABLE', className: 'bg-green-100 text-green-800' },
  IN_TRIP: { label: 'IN TRIP', className: 'bg-blue-100 text-blue-800' },
  UNDER_MAINTENANCE: { label: 'UNDER MAINTENANCE', className: 'bg-yellow-100 text-yellow-800' },
  SOLD_REMOVED: { label: 'SOLD / REMOVED', className: 'bg-red-100 text-red-800' },
};

const formatCurrency = (val: string | number | null | undefined) => {
  const num = Number(val ?? 0);
  if (!Number.isFinite(num)) return '₹0.00';
  return `₹${Math.round(num).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
};

export default function OwnFleetDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);

  const isOwner = user?.role === 'OWNER';
  const canUpload = user?.role === 'OWNER' || user?.role === 'STAFF';

  const [actionError, setActionError] = useState<string | null>(null);

  const { data: vehicleData, isLoading: vehicleLoading } = useQuery({
    queryKey: ['own-fleet', id],
    queryFn: () => getOwnFleetVehicle(id!),
    enabled: !!id,
  });

  const { data: tripsData, isLoading: tripsLoading } = useQuery({
    queryKey: ['own-fleet-trips', id],
    queryFn: () => getOwnFleetTrips(id!),
    enabled: !!id,
  });

  const {
    data: expensesData,
    isLoading: expensesLoading,
    isError: expensesError,
  } = useQuery({
    queryKey: ['own-fleet-expenses', id],
    queryFn: () => getOwnFleetExpenses(id!),
    enabled: !!id,
  });

  const { data: documentsData, isLoading: docsLoading } = useQuery({
    queryKey: ['documents', 'own_fleet', id],
    queryFn: () => getDocuments({ entity_type: 'own_fleet', entity_id: id }),
    enabled: !!id,
  });

  const maintenanceMutation = useMutation({
    mutationFn: (isMaintenance: boolean) =>
      setOwnFleetMaintenance(id!, { is_maintenance: isMaintenance }),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['own-fleet', id] });
      queryClient.invalidateQueries({ queryKey: ['own-fleet'] });
    },
    onError: (err: any) => {
      setActionError(
        err?.response?.data?.message || err?.response?.data?.error?.message || 'Failed to update maintenance status.'
      );
    },
  });

  const soldMutation = useMutation({
    mutationFn: () => setOwnFleetSold(id!, {}),
    onSuccess: () => {
      setActionError(null);
      queryClient.invalidateQueries({ queryKey: ['own-fleet', id] });
      queryClient.invalidateQueries({ queryKey: ['own-fleet'] });
    },
    onError: (err: any) => {
      setActionError(
        err?.response?.data?.message || err?.response?.data?.error?.message || 'Failed to mark vehicle as sold/removed.'
      );
    },
  });

  const [docFile, setDocFile] = useState<File | null>(null);
  const [docType, setDocType] = useState('');
  const [docExpiry, setDocExpiry] = useState('');

  const uploadDocMutation = useMutation({
    mutationFn: (payload: {
      vehicle_id: string;
      document_type: string;
      expiry_date?: string | null;
      file_name?: string;
      mime_type?: string;
      file_size_bytes?: number;
    }) => uploadOwnFleetDocument(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents', 'own_fleet', id] });
      setDocFile(null);
      setDocType('');
      setDocExpiry('');
    },
  });

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docFile || !docType) return;

    uploadDocMutation.mutate({
      vehicle_id: id!,
      document_type: docType,
      expiry_date: docExpiry || null,
      file_name: docFile.name,
      mime_type: docFile.type || 'application/pdf',
      file_size_bytes: docFile.size,
    });
  };

  if (vehicleLoading || tripsLoading || expensesLoading || docsLoading) {
    return (
      <PageContainer title="Vehicle Details" backTo="/own-fleet">
        <DetailSkeleton />
      </PageContainer>
    );
  }

  const vehicle = vehicleData?.data;
  if (!vehicle) {
    return (
      <PageContainer title="Vehicle Details" backTo="/own-fleet">
        <p className="text-sm text-[#6B7280]">Vehicle not found.</p>
      </PageContainer>
    );
  }

  const trips = Array.isArray(tripsData?.data) ? tripsData.data : [];
  const rawExpensesPayload: any = expensesData?.data;
  const expenses: OwnFleetExpenseDetail[] = Array.isArray(rawExpensesPayload?.expenses)
    ? rawExpensesPayload.expenses
    : Array.isArray(rawExpensesPayload)
      ? rawExpensesPayload
      : [];
  const paymentAllocations: OwnFleetPaymentAllocation[] = Array.isArray(rawExpensesPayload?.paymentAllocations)
    ? rawExpensesPayload.paymentAllocations
    : [];
  const documents = Array.isArray(documentsData?.data) ? documentsData.data : [];

  const statusMeta = STATUS_BADGE_MAP[vehicle.status] || {
    label: vehicle.status || 'UNKNOWN',
    className: 'bg-gray-100 text-gray-800',
  };

  const fromState = buildFromState(location.pathname, location.search, vehicle.vehicle_number);

  const actions =
    isOwner && vehicle.status !== 'SOLD_REMOVED' ? (
      <div className="flex flex-wrap items-center gap-2">
        {vehicle.status === 'UNDER_MAINTENANCE' ? (
          <button
            type="button"
            onClick={() => maintenanceMutation.mutate(false)}
            disabled={maintenanceMutation.isPending}
            className="rounded-lg bg-green-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-700 disabled:opacity-50"
          >
            {maintenanceMutation.isPending ? 'Updating...' : 'Mark as Available'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => maintenanceMutation.mutate(true)}
            disabled={maintenanceMutation.isPending || vehicle.status === 'IN_TRIP'}
            title={
              vehicle.status === 'IN_TRIP'
                ? 'Cannot mark under maintenance while on an active trip'
                : undefined
            }
            className="rounded-lg bg-yellow-500 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-yellow-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {maintenanceMutation.isPending ? 'Updating...' : 'Mark as Maintenance'}
          </button>
        )}
        <button
          type="button"
          onClick={() => soldMutation.mutate()}
          disabled={soldMutation.isPending}
          className="rounded-lg bg-red-600 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
        >
          {soldMutation.isPending ? 'Updating...' : 'Mark as Sold / Removed'}
        </button>
        <button
          type="button"
          onClick={() => navigate(`/own-fleet/${id}/edit`, { state: fromState })}
          className="rounded-lg bg-[#2563EB] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
        >
          Edit Info
        </button>
      </div>
    ) : undefined;

  return (
    <PageContainer title={vehicle.vehicle_number} backTo="/own-fleet" actions={actions}>
      <Breadcrumb
        items={[
          { label: 'Own Fleet', to: '/own-fleet' },
          { label: vehicle.vehicle_number },
        ]}
      />

      {actionError && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {actionError}
        </div>
      )}

      {/* Vehicle Info Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
          Vehicle Information
        </h2>
        <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
          <div>
            <span className="font-medium text-[#6B7280]">Type:</span>{' '}
            {vehicle.vehicle_type ? (
              <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1E40AF]">
                {vehicle.vehicle_type}
              </span>
            ) : (
              <span className="text-[#94A3B8]">—</span>
            )}
          </div>
          <div>
            <span className="font-medium text-[#6B7280]">Status:</span>{' '}
            <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusMeta.className}`}>
              {statusMeta.label}
            </span>
          </div>
          <div>
            <span className="font-medium text-[#6B7280]">Purchase Date:</span>{' '}
            <span className="text-[#111827]">
              {vehicle.purchase_date
                ? new Date(vehicle.purchase_date).toLocaleDateString('en-IN')
                : '—'}
            </span>
          </div>
          {vehicle.maintenance_notes && (
            <div className="sm:col-span-3">
              <span className="font-medium text-[#6B7280]">Notes:</span>{' '}
              <span className="text-[#111827]">{vehicle.maintenance_notes}</span>
            </div>
          )}
        </div>
      </div>

      {/* Trips & Expenses */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
            Recent Trips
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Trip No</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Date</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Route</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {trips.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-6 text-center text-[#6B7280]">
                      No trips found
                    </td>
                  </tr>
                ) : (
                  trips.map((t: any) => (
                    <tr
                      key={t.id}
                      onClick={() => navigate(`/trips/${t.id}`, { state: fromState })}
                      className="cursor-pointer transition-colors hover:bg-[#EFF6FF]/60"
                    >
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-[#2563EB]">
                        {t.trip_number || '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-[#374151]">
                        {t.trip_date || t.created_at
                          ? new Date(t.trip_date || t.created_at).toLocaleDateString('en-IN')
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {t.origin && t.destination ? `${t.origin} → ${t.destination}` : '—'}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-xs font-medium text-[#374151]">
                        {t.status}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
          <h2 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
            Trip Expense Details
          </h2>
          {expensesError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              Unable to load expense records. Please try again.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200 text-sm">
                <thead className="bg-[#F9FAFB]">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Date</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Trip</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Category</th>
                    <th className="px-4 py-2 text-right text-xs font-semibold uppercase text-[#6B7280]">Amount</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {expenses.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-[#6B7280]">
                        No expenses found
                      </td>
                    </tr>
                  ) : (
                    expenses.map((e) => (
                      <tr key={e.id}>
                        <td className="whitespace-nowrap px-4 py-2.5 text-[#374151]">
                          {new Date(e.expense_date || e.created_at).toLocaleDateString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-[#2563EB]">
                          <Link
                            to={`/trips/${e.trip_id}`}
                            state={fromState}
                            className="hover:underline"
                          >
                            {e.trip_number || '—'}
                          </Link>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span className="inline-flex rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-[#374151]">
                            {e.expense_category}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-[#111827]">
                          {formatCurrency(e.amount)}
                        </td>
                        <td className="px-4 py-2.5 text-[#6B7280]">
                          {e.charge_name || e.remark || '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Actual Paid Allocations (Single Source of Truth: Payment Module) */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
          <h2 className="text-base font-semibold text-[#111827]">
            Recorded Expense Payments
          </h2>
          <span className="text-xs text-[#6B7280]">
            Source of truth: Payment Module (active allocations only)
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-[#F9FAFB]">
              <tr>
                <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Payment Date</th>
                <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Payment ID</th>
                <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Trip</th>
                <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Category</th>
                <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Mode</th>
                <th className="px-4 py-2 text-right text-xs font-semibold uppercase text-[#6B7280]">Allocated Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {paymentAllocations.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-[#6B7280]">
                    No active expense payments recorded for this vehicle yet.
                  </td>
                </tr>
              ) : (
                paymentAllocations.map((pa) => (
                  <tr key={pa.id}>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[#374151]">
                      {new Date(pa.payment_date).toLocaleDateString('en-IN')}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-[#2563EB]">
                      <Link
                        to={`/payments/${pa.payment_id}`}
                        state={fromState}
                        className="hover:underline"
                      >
                        {pa.payment_code || pa.payment_id}
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-[#374151]">
                      {pa.trip_id ? (
                        <Link
                          to={`/trips/${pa.trip_id}`}
                          state={fromState}
                          className="text-[#2563EB] hover:underline"
                        >
                          {pa.trip_number || '—'}
                        </Link>
                      ) : (
                        pa.trip_number || '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-[#374151]">
                      {pa.expense_category || 'OWN_FLEET_EXPENSE'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-xs font-medium text-[#374151]">
                      {pa.payment_mode}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold text-[#111827]">
                      {formatCurrency(pa.allocation_amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Documents */}
      <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-xs">
        <h2 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
          Documents
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Type</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">Expiry</th>
                  <th className="px-4 py-2 text-left text-xs font-semibold uppercase text-[#6B7280]">File</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {documents.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-4 py-6 text-center text-[#6B7280]">
                      No documents found
                    </td>
                  </tr>
                ) : (
                  documents.map((d: any) => (
                    <tr key={d.id}>
                      <td className="px-4 py-2.5 text-[#111827]">{d.document_type}</td>
                      <td className="px-4 py-2.5 text-[#374151]">
                        {d.expiry_date ? new Date(d.expiry_date).toLocaleDateString('en-IN') : 'N/A'}
                        {d.expiry_date && new Date(d.expiry_date) < new Date() && (
                          <span className="ml-2 font-bold text-red-500">(Expired)</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        {d.file_url ? (
                          <a
                            href={d.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#2563EB] hover:underline"
                          >
                            View
                          </a>
                        ) : (
                          'N/A'
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {canUpload && (
            <div className="rounded-lg bg-[#F9FAFB] p-4">
              <h3 className="mb-3 text-sm font-semibold text-[#111827]">Upload Document</h3>
              <form onSubmit={handleUpload} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#374151]">Document Type</label>
                  <input
                    type="text"
                    required
                    value={docType}
                    onChange={(e) => setDocType(e.target.value)}
                    className="mt-1 block w-full rounded-lg border border-gray-300 bg-white p-2 text-sm shadow-xs"
                    placeholder="e.g. Insurance, RC"
                  />
                </div>
                <DatePicker
                  label="Expiry Date (Optional)"
                  value={docExpiry}
                  onChange={setDocExpiry}
                  placeholder="Select expiry date"
                />
                <FileDropzone
                  label="Document File *"
                  files={docFile ? [docFile] : []}
                  onFilesChange={(files) => setDocFile(files[0] || null)}
                  helperText="Drag & drop or choose PDF, JPG, PNG (max 15 MB)"
                />
                <button
                  type="submit"
                  disabled={uploadDocMutation.isPending || !docFile}
                  className="w-full rounded-lg bg-[#2563EB] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
                >
                  {uploadDocMutation.isPending ? 'Uploading...' : 'Upload Document'}
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
