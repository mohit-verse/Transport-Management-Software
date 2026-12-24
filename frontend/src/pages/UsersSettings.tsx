import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Pencil, KeyRound, Power, X, AlertTriangle, CheckCircle2 } from 'lucide-react';
import api from '../services/api';
import { PageContainer } from '../components/PageContainer';
import { Card, CardContent } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { StatusBadge } from '../components/StatusBadge';
import { OdometerNumber } from '../components/OdometerNumber';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { CustomSelect } from '../components/ui/CustomSelect';
import { TableSkeleton } from '../components/ui/Skeleton';

interface UserRow {
  id: string;
  name: string;
  mobile_number: string;
  role: 'OWNER' | 'STAFF' | 'CA';
  is_active: boolean;
  last_login_at: string | null;
  created_at: string;
}

const ROLE_OPTIONS = [
  { value: 'OWNER', label: 'Owner', sublabel: 'Full access & configuration' },
  { value: 'STAFF', label: 'Staff', sublabel: 'Operations, trips, bills & payments' },
  { value: 'CA', label: 'CA (Read-Only)', sublabel: 'Financial reports, TDS & tax review' },
];

export default function UsersSettings() {
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [resetUser, setResetUser] = useState<UserRow | null>(null);

  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<'OWNER' | 'STAFF' | 'CA'>('STAFF');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const { data: users = [], isLoading, isError, error } = useQuery<UserRow[]>({
    queryKey: ['admin-users'],
    queryFn: async () => {
      const res = await api.get('/api/users');
      return res.data.data || [];
    },
  });

  const openCreate = () => {
    setEditingUser(null);
    setName('');
    setMobile('');
    setRole('STAFF');
    setPassword('');
    setShowModal(true);
  };

  const openEdit = (u: UserRow) => {
    setEditingUser(u);
    setName(u.name);
    setMobile(u.mobile_number);
    setRole(u.role);
    setPassword('');
    setShowModal(true);
  };

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (editingUser) {
        return api.patch(`/api/users/${editingUser.id}`, {
          name,
          mobile_number: mobile,
          role,
        });
      }
      return api.post('/api/users', { name, mobile_number: mobile, role, password });
    },
    onSuccess: () => {
      setShowModal(false);
      setFeedback({ type: 'success', msg: editingUser ? 'User updated.' : 'User created successfully.' });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Failed to save user.' });
    },
  });

  const toggleStatusMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: string; is_active: boolean }) =>
      api.post(`/api/users/${id}/status`, { is_active }),
    onSuccess: () => {
      setFeedback({ type: 'success', msg: 'User status updated.' });
      queryClient.invalidateQueries({ queryKey: ['admin-users'] });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Could not change user status.' });
    },
  });

  const resetMutation = useMutation({
    mutationFn: () => api.post(`/api/users/${resetUser!.id}/reset-password`, { password: newPassword }),
    onSuccess: () => {
      setResetUser(null);
      setNewPassword('');
      setFeedback({ type: 'success', msg: 'Password reset successfully.' });
    },
    onError: (err: any) => {
      setFeedback({ type: 'error', msg: err?.response?.data?.error?.message || 'Password reset failed.' });
    },
  });

  const counts = {
    total: users.length,
    owners: users.filter((u) => u.role === 'OWNER' && u.is_active).length,
    staff: users.filter((u) => u.role === 'STAFF' && u.is_active).length,
    ca: users.filter((u) => u.role === 'CA' && u.is_active).length,
  };

  return (
    <PageContainer
      title="Users & Roles"
      actions={
        <Button onClick={openCreate}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add User
        </Button>
      }
    >
      <Breadcrumb items={[{ label: 'Dashboard', to: '/dashboard' }, { label: 'Users & Roles' }]} />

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

      {isError && (
        <div className="mb-4 rounded-lg border border-red-200 bg-[#FEE2E2] p-3 text-sm text-[#991B1B]">
          Error loading users: {(error as any)?.response?.data?.error?.message || (error as any)?.message}
        </div>
      )}

      <div className="srl-stagger mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <Card><CardContent className="pt-4"><div className="text-xs text-[#6B7280]">Total Users</div><div className="mt-1 font-mono text-2xl font-bold text-[#111827]"><OdometerNumber value={counts.total} /></div></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-xs text-[#6B7280]">Active Owners</div><div className="mt-1 font-mono text-2xl font-bold text-[#2563EB]"><OdometerNumber value={counts.owners} /></div></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-xs text-[#6B7280]">Active Staff</div><div className="mt-1 font-mono text-2xl font-bold text-[#166534]"><OdometerNumber value={counts.staff} /></div></CardContent></Card>
        <Card><CardContent className="pt-4"><div className="text-xs text-[#6B7280]">Active CA</div><div className="mt-1 font-mono text-2xl font-bold text-[#5B21B6]"><OdometerNumber value={counts.ca} /></div></CardContent></Card>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-xs">
          <table className="min-w-full divide-y divide-gray-200 text-sm">
            <thead className="bg-[#F9FAFB]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Name</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Mobile</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Role</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Status</th>
                <th className="px-6 py-3 text-left text-xs font-semibold uppercase text-[#6B7280]">Last Login</th>
                <th className="px-6 py-3 text-right text-xs font-semibold uppercase text-[#6B7280]">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 bg-white">
              {users.map((u) => (
                <tr key={u.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="whitespace-nowrap px-6 py-4 font-medium text-[#111827]">{u.name}</td>
                  <td className="whitespace-nowrap px-6 py-4 font-mono text-xs text-[#374151]">{u.mobile_number}</td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <StatusBadge
                      status={u.role === 'OWNER' ? 'info' : u.role === 'CA' ? 'default' : 'success'}
                      label={u.role}
                    />
                  </td>
                  <td className="whitespace-nowrap px-6 py-4">
                    <StatusBadge status={u.is_active ? 'ACTIVE' : 'error'} label={u.is_active ? 'Active' : 'Deactivated'} />
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-xs text-[#6B7280]">
                    {u.last_login_at ? new Date(u.last_login_at).toLocaleString('en-IN') : 'Never'}
                  </td>
                  <td className="whitespace-nowrap px-6 py-4 text-right">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        title="Edit user"
                        aria-label={`Edit ${u.name}`}
                        className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#EFF6FF] hover:text-[#2563EB]"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setResetUser(u);
                          setNewPassword('');
                        }}
                        title="Reset password"
                        aria-label={`Reset password for ${u.name}`}
                        className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FEF3C7] hover:text-[#92400E]"
                      >
                        <KeyRound className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleStatusMutation.mutate({ id: u.id, is_active: !u.is_active })}
                        title={u.is_active ? 'Deactivate user' : 'Activate user'}
                        aria-label={`${u.is_active ? 'Deactivate' : 'Activate'} ${u.name}`}
                        className={`rounded-lg p-1.5 ${
                          u.is_active
                            ? 'text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#DC2626]'
                            : 'text-[#166534] hover:bg-[#DCFCE7]'
                        }`}
                      >
                        <Power className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 srl-modal-backdrop">
          <div className="animate-modal-pop w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h3 className="text-base font-bold text-[#111827]">
                {editingUser ? 'Edit User' : 'Add New User'}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="rounded p-1 text-gray-400 hover:bg-gray-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveMutation.mutate();
              }}
              className="space-y-4 p-5"
            >
              <Input label="Full Name *" value={name} onChange={(e) => setName(e.target.value)} required />
              <Input label="Mobile Number *" type="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} required />
              <CustomSelect
                label="Role"
                value={role}
                onChange={(v) => setRole(v as 'OWNER' | 'STAFF' | 'CA')}
                options={ROLE_OPTIONS}
                required
              />
              {!editingUser && (
                <Input
                  label="Initial Password (min 8 chars) *"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setShowModal(false)}>Cancel</Button>
                <Button type="submit" disabled={saveMutation.isPending}>
                  {saveMutation.isPending ? 'Saving...' : editingUser ? 'Update User' : 'Create User'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 srl-modal-backdrop">
          <div className="animate-modal-pop w-full max-w-md rounded-xl border border-gray-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-200 px-5 py-4">
              <h3 className="text-base font-bold text-[#111827]">Reset Password</h3>
              <button type="button" onClick={() => setResetUser(null)} className="rounded p-1 text-gray-400 hover:bg-gray-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                resetMutation.mutate();
              }}
              className="space-y-4 p-5"
            >
              <p className="text-xs text-[#6B7280]">
                Set a new password for <strong className="text-[#111827]">{resetUser.name}</strong> ({resetUser.mobile_number}).
              </p>
              <Input
                label="New Password (min 8 chars) *"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="secondary" onClick={() => setResetUser(null)}>Cancel</Button>
                <Button type="submit" disabled={resetMutation.isPending || newPassword.length < 8}>
                  {resetMutation.isPending ? 'Resetting...' : 'Reset Password'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </PageContainer>
  );
}
