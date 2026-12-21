import { useQuery } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import { Pencil, Plus } from 'lucide-react';
import { getParties, type Party } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { PageContainer } from '../components/PageContainer';
import { Breadcrumb, buildFromState } from '../components/ui/Breadcrumb';
import { TableSkeleton } from '../components/ui/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { AmountDisplay } from '../components/AmountDisplay';

export default function Parties() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);

  const { data, isLoading, error } = useQuery({
    queryKey: ['parties'],
    queryFn: getParties,
  });

  const actions =
    user?.role !== 'CA' ? (
      <button
        onClick={() => navigate('/parties/new')}
        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors"
      >
        <Plus className="h-4 w-4" />
        Add Party
      </button>
    ) : null;

  if (error) {
    return (
      <PageContainer title="Parties / Companies" actions={actions}>
        <div className="rounded-lg border border-red-200 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
          Error loading parties
        </div>
      </PageContainer>
    );
  }

  const parties = data?.data || [];

  return (
    <PageContainer title="Parties / Companies" actions={actions}>
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Parties / Companies' }]} />

      {isLoading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-[#F9FAFB]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Party Name</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Primary Mobile</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Type</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Outstanding</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Credit</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase tracking-wider text-[#6B7280]">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {parties.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-[#6B7280]">No parties found</td>
                </tr>
              ) : (
                parties.map((party: Party) => (
                  <tr
                    key={party.id}
                    onClick={() =>
                      navigate(`/parties/${party.id}`, {
                        state: buildFromState(location.pathname, location.search, 'Parties'),
                      })
                    }
                    className="cursor-pointer transition-colors hover:bg-[#EFF6FF]/60"
                  >
                    <td className="whitespace-nowrap px-6 py-4 font-medium text-[#111827]">{party.name}</td>
                    <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-[#6B7280]">{party.primary_mobile}</td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <StatusBadge status={party.party_type === 'COMPANY' ? 'info' : 'default'} label={party.party_type} />
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-medium text-[#DC2626]">
                      {(() => {
                        const out = party.current_outstanding ?? party.outstanding;
                        return out != null ? (
                          <AmountDisplay amount={out} className={Number(out) > 0 ? 'text-[#DC2626]' : 'text-[#6B7280]'} />
                        ) : (
                          '—'
                        );
                      })()}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right font-medium text-[#166534]">
                      {(() => {
                        const cred = party.current_credit ?? party.credit;
                        return cred != null ? (
                          <AmountDisplay amount={cred} className={Number(cred) > 0 ? 'text-[#166534] font-semibold' : 'text-[#6B7280]'} />
                        ) : (
                          '—'
                        );
                      })()}
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 text-right">
                      {user?.role !== 'CA' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/parties/${party.id}/edit`, {
                              state: buildFromState(location.pathname, location.search, 'Parties'),
                            });
                          }}
                          title="Edit"
                          aria-label={`Edit ${party.name}`}
                          className="inline-flex rounded-lg p-1.5 text-[#6B7280] transition-colors hover:bg-[#DBEAFE] hover:text-[#2563EB]"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
