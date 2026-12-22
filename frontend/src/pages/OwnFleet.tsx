import { useQuery } from '@tanstack/react-query';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Plus, Pencil } from 'lucide-react';
import { PageContainer } from '../components/PageContainer';
import { Breadcrumb, buildFromState } from '../components/ui/Breadcrumb';
import { TableSkeleton } from '../components/ui/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { useAuthStore } from '../store/authStore';
import { getOwnFleetVehicles } from '../services/api';

export default function OwnFleet() {
  const { user } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();
  const canEdit = user?.role === 'OWNER' || user?.role === 'STAFF';

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['own-fleet'],
    queryFn: getOwnFleetVehicles,
  });

  const actions = canEdit ? (
    <Link
      to="/own-fleet/new"
      className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
    >
      <Plus className="h-4 w-4" />
      Add Own Fleet Vehicle
    </Link>
  ) : null;

  if (isError) {
    return (
      <PageContainer title="Own Fleet" actions={actions}>
        <div className="rounded-lg border border-red-200 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
          Error: {(error as any).message}
        </div>
      </PageContainer>
    );
  }

  const vehicles = data?.data || [];

  return (
    <PageContainer title="Own Fleet" actions={actions}>
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Own Fleet' }]} />

      {isLoading ? (
        <TableSkeleton rows={5} cols={5} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs">
          {vehicles.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#6B7280]">No own fleet vehicles found.</div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Vehicle Number
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Vehicle Type
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Purchase Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Edit
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 bg-white">
                {vehicles.map((vehicle) => (
                  <tr
                    key={vehicle.id}
                    onClick={() =>
                      navigate(`/own-fleet/${vehicle.id}`, {
                        state: buildFromState(location.pathname, location.search, 'Own Fleet'),
                      })
                    }
                    className="cursor-pointer transition-colors hover:bg-[#EFF6FF]/60"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-mono font-semibold text-[#111827]">
                      {vehicle.vehicle_number}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      {vehicle.vehicle_type ? (
                        <span className="inline-flex items-center rounded-full bg-[#EFF6FF] px-2.5 py-0.5 text-xs font-semibold text-[#1E40AF]">
                          {vehicle.vehicle_type}
                        </span>
                      ) : (
                        <span className="text-xs text-[#94A3B8]">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-[#6B7280]">
                      {vehicle.purchase_date ? new Date(vehicle.purchase_date).toLocaleDateString('en-IN') : '—'}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <StatusBadge status={vehicle.status} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/own-fleet/${vehicle.id}/edit`, {
                              state: buildFromState(location.pathname, location.search, 'Own Fleet'),
                            });
                          }}
                          title="Edit"
                          aria-label={`Edit ${vehicle.vehicle_number}`}
                          className="inline-flex rounded-lg p-1.5 text-[#6B7280] transition-colors hover:bg-[#DBEAFE] hover:text-[#2563EB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </PageContainer>
  );
}
