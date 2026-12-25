import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { getVehicleOwners } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { PageContainer } from '../components/PageContainer';
import { Breadcrumb, buildFromState } from '../components/ui/Breadcrumb';
import { TableSkeleton } from '../components/ui/Skeleton';
import { AmountDisplay } from '../components/AmountDisplay';
import { OdometerNumber } from '../components/ui/OdometerNumber';

export default function VehicleOwners() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);

  const { data, isLoading, error } = useQuery({
    queryKey: ['vehicleOwners'],
    queryFn: getVehicleOwners,
  });

  const actions =
    user?.role !== 'CA' ? (
      <button
        onClick={() => navigate('/vehicle-owners/new')}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
      >
        <Plus className="h-4 w-4" />
        Add Vehicle Owner
      </button>
    ) : null;

  if (error) {
    return (
      <PageContainer title="Vehicle Owners" actions={actions}>
        <div className="rounded-lg border border-red-200 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
          Error loading vehicle owners
        </div>
      </PageContainer>
    );
  }

  const owners = data?.data || [];

  return (
    <PageContainer title="Vehicle Owners" actions={actions}>
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Vehicle Owners' }]} />

      {isLoading ? (
        <TableSkeleton rows={6} cols={7} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-[#F9FAFB]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Owner Name</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Mobile Number</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Owned Vehicles</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Outstanding</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Total Payable</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Amount Paid</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {owners.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-[#6B7280]">No vehicle owners found</td>
                </tr>
              ) : (
                owners.map((owner: any) => {
                  const vehicleList: string[] = Array.isArray(owner.owned_vehicle_numbers) && owner.owned_vehicle_numbers.length > 0
                    ? owner.owned_vehicle_numbers
                    : Array.isArray(owner.vehicles)
                    ? owner.vehicles.map((v: any) => (typeof v === 'string' ? v : v.vehicle_number)).filter(Boolean)
                    : [];
                  const totalPayable = Number(owner.total_payable ?? 0);
                  const amountPaid = Number(owner.amount_paid ?? 0);
                  const outstanding = Number(owner.outstanding ?? (totalPayable - amountPaid));

                  return (
                    <tr
                      key={owner.id}
                      tabIndex={0}
                      onClick={() =>
                        navigate(`/vehicle-owners/${owner.id}`, {
                          state: buildFromState(location.pathname, location.search, 'Vehicle Owners'),
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          navigate(`/vehicle-owners/${owner.id}`, {
                            state: buildFromState(location.pathname, location.search, 'Vehicle Owners'),
                          });
                        }
                      }}
                      className="cursor-pointer transition-colors hover:bg-[#EFF6FF]/60 focus-visible:bg-[#EFF6FF]/80"
                    >
                      <td className="whitespace-nowrap px-6 py-4 font-medium text-[#111827]">{owner.name}</td>
                      <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-[#6B7280]">{owner.mobile_number}</td>
                      <td className="px-6 py-4">
                        {vehicleList.length > 0 ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EFF6FF] px-1.5 text-[10px] font-bold text-[#1E40AF]">
                              <OdometerNumber value={vehicleList.length} />
                            </span>
                            {vehicleList.slice(0, 3).map((num) => (
                              <span key={num} className="rounded bg-[#F1F5F9] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#334155]">
                                {num}
                              </span>
                            ))}
                            {vehicleList.length > 3 && (
                              <span className="text-[11px] text-[#6B7280]">+{vehicleList.length - 3} more</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[#94A3B8]">No vehicles</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <AmountDisplay
                          amount={outstanding}
                          className={outstanding > 0 ? 'font-semibold text-[#DC2626]' : 'text-[#6B7280]'}
                        />
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <AmountDisplay amount={totalPayable} className="font-medium text-[#111827]" />
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        <AmountDisplay
                          amount={amountPaid}
                          className={amountPaid > 0 ? 'font-medium text-[#166534]' : 'text-[#6B7280]'}
                        />
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-right">
                        {user?.role !== 'CA' && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/vehicle-owners/${owner.id}/edit`, {
                                state: buildFromState(location.pathname, location.search, 'Vehicle Owners'),
                              });
                            }}
                            title="Edit"
                            aria-label={`Edit ${owner.name}`}
                            className="inline-flex rounded-lg p-1.5 text-[#6B7280] transition-colors hover:bg-[#DBEAFE] hover:text-[#2563EB]"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
