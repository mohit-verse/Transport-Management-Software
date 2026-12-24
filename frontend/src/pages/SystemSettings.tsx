import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2, Calendar, Database, HardDrive, History, Plus, CheckCircle2, AlertTriangle, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { PageContainer } from '../components/PageContainer';
import { Card, CardHeader, CardContent } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { StatusBadge } from '../components/StatusBadge';
import { OdometerNumber } from '../components/OdometerNumber';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { DatePicker } from '../components/ui/DatePicker';
import { CustomSelect } from '../components/ui/CustomSelect';
import { DetailSkeleton } from '../components/ui/Skeleton';

const ENTITY_FILTER_OPTIONS = [
  { value: '', label: 'All Entities' },
  { value: 'TRIP', label: 'Trips' },
  { value: 'PARTY', label: 'Parties' },
  { value: 'VEHICLE_OWNER', label: 'Vehicle Owners' },
  { value: 'OWN_FLEET_VEHICLE', label: 'Own Fleet' },
  { value: 'PAYMENT', label: 'Payments' },
  { value: 'BILL', label: 'Bills' },
  { value: 'USER', label: 'Users' },
  { value: 'BUSINESS_SETTINGS', label: 'Business Settings' },
  { value: 'FINANCIAL_YEAR', label: 'Financial Years' },
];

export default function SystemSettings() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [auditFilter, setAuditFilter] = useState('');
  const [showFyModal, setShowFyModal] = useState(false);

  const [profile, setProfile] = useState({
    company_name: '',
    tagline: '',
    address: '',
    phone: '',
    email: '',
    gstin: '',
    pan: '',
  });

  const [newFy, setNewFy] = useState({ code: '', start_date: '', end_date: '', set_active: false });

  const { data, isLoading } = useQuery({
    queryKey: ['system-settings'],
    queryFn: async () => {
      const res = await api.get('/api/system/settings');
      return res.data.data;
    },
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['system-audit-logs', auditFilter],
    queryFn: async () => {
      const res = await api.get('/api/system/audit-logs', {
        params: { entity_type: auditFilter || undefined, limit: 50 },
      });
      return res.data.data || [];
    },
  });

  useEffect(() => {
    if (data?.businessProfile) {
      setProfile({
        company_name: data.businessProfile.company_name || '',
        tagline: data.businessProfile.tagline || '',
        address: data.businessProfile.address || '',
        phone: data.businessProfile.phone || '',
        email: data.businessProfile.email || '',
        gstin: data.businessProfile.gstin || '',
        pan: data.businessProfile.pan || '',
      });
    }
  }, [data]);

  const saveProfileMutation = useMutation({
    mutationFn: () => api.put('/api/system/settings/business-profile', profile),
    onSuccess: () => {
      setFeedback({ type: 'success', msg: 'Business profile saved to database.' });
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to save profile.' });
    },
  });

  const createFyMutation = useMutation({
    mutationFn: () => api.post('/api/system/financial-years', newFy),
    onSuccess: () => {
      setShowFyModal(false);
      setNewFy({ code: '', start_date: '', end_date: '', set_active: false });
      setFeedback({ type: 'success', msg: 'Financial year created.' });
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      queryClient.invalidateQueries({ queryKey: ['financial-years'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to create financial year.' });
    },
  });

  const activateFyMutation = useMutation({
    mutationFn: (id: string) => api.post(`/api/system/financial-years/${id}/activate`),
    onSuccess: () => {
      setFeedback({ type: 'success', msg: 'Active financial year updated.' });
      queryClient.invalidateQueries({ queryKey: ['system-settings'] });
      queryClient.invalidateQueries({ queryKey: ['financial-years'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to activate financial year.' });
    },
  });

  const formatBytes = (b: number) => `${Math.round(b / (1024 * 1024))} MB`;

  return (
    <PageContainer title="System Settings">
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'System Settings' }]} />

      {feedback && (
        <div
          className={`mb-4 flex items-center gap-2 rounded-lg border p-3 text-sm ${
            feedback.type === 'success'
              ? 'border-green-200 bg-[#DCFCE7] text-[#166534]'
              : 'border-red-200 bg-[#FEE2E2] text-[#991B1B]'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {isLoading ? (
        <DetailSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Business Profile */}
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2 font-semibold text-[#111827]">
                <Building2 className="h-4 w-4 text-[#2563EB]" />
                Business Profile
              </div>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveProfileMutation.mutate();
                }}
                className="grid grid-cols-1 gap-4 md:grid-cols-2"
              >
                <Input label="Company Name *" value={profile.company_name} onChange={(e) => setProfile({ ...profile, company_name: e.target.value })} required />
                <Input label="Tagline" value={profile.tagline} onChange={(e) => setProfile({ ...profile, tagline: e.target.value })} />
                <Input label="Phone" type="tel" value={profile.phone} onChange={(e) => setProfile({ ...profile, phone: e.target.value })} />
                <Input label="Email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} />
                <Input label="GSTIN" value={profile.gstin} onChange={(e) => setProfile({ ...profile, gstin: e.target.value })} />
                <Input label="PAN" value={profile.pan} onChange={(e) => setProfile({ ...profile, pan: e.target.value })} />
                <div className="md:col-span-2">
                  <Input label="Address" value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} />
                </div>
                <div className="flex justify-end md:col-span-2">
                  <Button type="submit" disabled={saveProfileMutation.isPending}>
                    {saveProfileMutation.isPending ? 'Saving...' : 'Save Business Profile'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Financial Years */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-[#111827]">
                    <Calendar className="h-4 w-4 text-[#2563EB]" />
                    Financial Years
                  </span>
                  <Button size="sm" variant="secondary" onClick={() => setShowFyModal(true)}>
                    <Plus className="mr-1 h-3.5 w-3.5" /> Add FY
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="divide-y divide-gray-100 p-0">
                {(data?.financialYears || []).map((fy: any) => (
                  <div key={fy.id} className="flex items-center justify-between px-5 py-3 text-sm">
                    <div>
                      <div className="font-mono font-semibold text-[#111827]">{fy.code}</div>
                      <div className="text-xs text-[#6B7280]">
                        {new Date(fy.start_date).toLocaleDateString('en-IN')} – {new Date(fy.end_date).toLocaleDateString('en-IN')}
                      </div>
                    </div>
                    {fy.is_active ? (
                      <StatusBadge status="ACTIVE" label="Active" />
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => activateFyMutation.mutate(fy.id)}>
                        Set Active
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Local Database & Storage */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-2 font-semibold text-[#111827]">
                    <Database className="h-4 w-4 text-[#2563EB]" />
                    Local Database &amp; Storage
                  </span>
                  <Link to="/settings/sync" className="text-xs font-medium text-[#2563EB] hover:underline">
                    Open Sync Center
                  </Link>
                </div>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">Database</span>
                  <span className="font-mono font-semibold text-[#111827]">
                    {data?.database?.database_name} (<OdometerNumber value={formatBytes(data?.database?.size_bytes || 0)} />)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#6B7280]">Schema Tables</span>
                  <span className="font-mono font-semibold text-[#111827]"><OdometerNumber value={data?.database?.tables_count ?? 0} /></span>
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-lg border border-gray-200 bg-[#F9FAFB] p-3 text-center">
                  <div><div className="font-mono text-sm font-bold text-[#111827]"><OdometerNumber value={data?.database?.trips_count ?? 0} /></div><div className="text-[10px] text-[#6B7280]">Trips</div></div>
                  <div><div className="font-mono text-sm font-bold text-[#111827]"><OdometerNumber value={data?.database?.payments_count ?? 0} /></div><div className="text-[10px] text-[#6B7280]">Payments</div></div>
                  <div><div className="font-mono text-sm font-bold text-[#111827]"><OdometerNumber value={data?.database?.bills_count ?? 0} /></div><div className="text-[10px] text-[#6B7280]">Bills</div></div>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="flex items-center gap-1 text-[#6B7280]"><HardDrive className="h-3.5 w-3.5" /> Storage</span>
                  <StatusBadge status={data?.storage?.writable ? 'ACTIVE' : 'FAILED'} label={data?.storage?.writable ? 'Writable' : 'Not Writable'} />
                </div>
                <div className="truncate rounded bg-[#F3F4F6] px-2.5 py-1.5 font-mono text-[10px] text-[#374151]">
                  {data?.storage?.dir}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Append-only Audit Log */}
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="flex items-center gap-2 font-semibold text-[#111827]">
                  <History className="h-4 w-4 text-[#2563EB]" />
                  System Audit Log (Append-Only)
                </span>
                <div className="w-52">
                  <CustomSelect
                    size="sm"
                    value={auditFilter}
                    onChange={setAuditFilter}
                    options={ENTITY_FILTER_OPTIONS}
                    placeholder="All Entities"
                  />
                </div>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto p-0">
              <table className="min-w-full divide-y divide-gray-200 text-xs">
                <thead className="bg-[#F9FAFB]">
                  <tr>
                    <th className="px-4 py-2.5 text-left font-semibold uppercase text-[#6B7280]">Timestamp</th>
                    <th className="px-4 py-2.5 text-left font-semibold uppercase text-[#6B7280]">Actor</th>
                    <th className="px-4 py-2.5 text-left font-semibold uppercase text-[#6B7280]">Action</th>
                    <th className="px-4 py-2.5 text-left font-semibold uppercase text-[#6B7280]">Entity</th>
                    <th className="px-4 py-2.5 text-left font-semibold uppercase text-[#6B7280]">Reason / Ref</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 bg-white">
                  {auditLogs.length === 0 ? (
                    <tr><td colSpan={5} className="px-4 py-6 text-center text-[#6B7280]">No audit events found.</td></tr>
                  ) : (
                    auditLogs.map((a: any) => (
                      <tr key={a.id} className="hover:bg-[#F8FAFC]">
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[#374151]">
                          {new Date(a.event_time).toLocaleString('en-IN')}
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5">
                          <span className="font-medium text-[#111827]">{a.actor_name || 'System'}</span>{' '}
                          <span className="text-[10px] text-[#6B7280]">({a.actor_role || '—'})</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-2.5"><StatusBadge status="info" label={a.action_type} /></td>
                        <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[#374151]">{a.entity_type}</td>
                        <td className="px-4 py-2.5 text-[#6B7280]">{a.reason || a.entity_reference || a.entity_id?.slice(0, 8)}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      )}

      {showFyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 srl-modal-backdrop">
          <div className="animate-modal-pop w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h3 className="text-base font-bold text-[#111827]">Add Financial Year</h3>
              <button type="button" onClick={() => setShowFyModal(false)} className="rounded p-1 text-gray-400 hover:bg-gray-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createFyMutation.mutate();
              }}
              className="space-y-4 p-5"
            >
              <Input label="Code *" placeholder="e.g. FY27-28" value={newFy.code} onChange={(e) => setNewFy({ ...newFy, code: e.target.value })} required />
              <DatePicker label="Start Date" value={newFy.start_date} onChange={(v) => setNewFy({ ...newFy, start_date: v })} required />
              <DatePicker label="End Date" value={newFy.end_date} onChange={(v) => setNewFy({ ...newFy, end_date: v })} required />
              <label className="flex items-center gap-2 text-xs text-[#374151]">
                <input type="checkbox" checked={newFy.set_active} onChange={(e) => setNewFy({ ...newFy, set_active: e.target.checked })} />
                Set as active financial year immediately
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowFyModal(false)}>Cancel</Button>
                <Button type="submit" disabled={createFyMutation.isPending}>Create FY</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
