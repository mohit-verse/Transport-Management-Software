import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';
import { PageContainer } from '../components/PageContainer';
import { Button } from '../components/Button';
import { Card, CardHeader, CardContent } from '../components/Card';
import { AmountDisplay } from '../components/AmountDisplay';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { DetailSkeleton } from '../components/ui/Skeleton';
import { useAuthStore } from '../store/authStore';

const TripDetails = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAuthStore((state) => state.user);
  const canEdit = user?.role === 'OWNER' || user?.role === 'STAFF';

  const { data, isLoading, error } = useQuery({
    queryKey: ['trip', id],
    queryFn: async () => {
      const response = await api.get(`/api/trips/${id}`);
      return response.data.data;
    },
    enabled: !!id,
  });

  const uploadPodMutation = useMutation({
    mutationFn: async (file: File) => {
      const res = await api.post('/api/documents/pod', {
        trip_id: id,
        file_name: file.name,
        mime_type: file.type || 'application/pdf',
        file_size_bytes: file.size,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['trip', id] });
    },
  });

  const handleDownload = async (docId: string, filename: string) => {
    try {
      const response = await api.get(`/api/documents/${docId}/file`, {
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode?.removeChild(link);
    } catch (err) {
      console.error('Download failed', err);
      alert('Failed to download document');
    }
  };

  const handlePodUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      uploadPodMutation.mutate(e.target.files[0]);
    }
  };

  if (isLoading) return <PageContainer title="Trip Details"><DetailSkeleton /></PageContainer>;
  if (error || !data) return <PageContainer title="Error"><p>Failed to load trip details. {error instanceof Error ? error.message : ''}</p></PageContainer>;

  const {
    trip_number,
    trip_id,
    trip_type,
    vehicle_relationship,
    vehicle_type,
    trip_date,
    trip_status,
    status,
    origin,
    destination,
    driver_name,
    driver_mobile_number,
    driver_mobile,
    lr_number,
    invoice_number,
    loading_date,
    unloading_date,
    party,
    market_vehicle,
    vehicle_owner,
    own_fleet_vehicle,
    destinations,
    financials,
    pod,
    issues,
    bills,
    payments,
    documents,
  } = data;

  const displayTripNo = trip_number || trip_id || id;
  const displayStatus = trip_status || status;
  const displayDriverMobile = driver_mobile_number || driver_mobile;
  const backState = { from: { pathname: `/trips/${id}`, label: String(displayTripNo) } };

  const partyFin = financials?.party;
  const ownerFin = financials?.vehicle_owner;
  const partyReceivable = partyFin?.receivable_amount ?? partyFin?.total_amount ?? 0;
  const ownerPayable = ownerFin?.payable_amount ?? ownerFin?.total_amount ?? 0;
  const podStatus = pod?.pod_status || pod?.status;
  const podReceivedAt = pod?.pod_received_at || pod?.received_date;
  const podNotes = pod?.notes || pod?.remark;

  return (
    <PageContainer
      title={`Trip ${displayTripNo}`}
      actions={
        canEdit ? (
          <Button onClick={() => navigate(`/trips/${id}/edit`, { state: backState })}>Edit Trip</Button>
        ) : undefined
      }
    >
      <Breadcrumb
        showBack
        fallbackBackTo="/trips"
        items={[{ label: 'Trips', to: '/trips' }, { label: String(displayTripNo) }]}
      />
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">

        {/* Trip Overview */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Trip Overview</CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <span className="text-sm text-gray-500">Status</span>
                <p className="font-medium">{displayStatus || 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Type / Vehicle</span>
                <p className="font-medium">
                  {[trip_type, vehicle_relationship === 'OWN_FLEET' ? 'Own Fleet' : vehicle_relationship === 'MARKET' ? 'Market Vehicle' : null, vehicle_type]
                    .filter(Boolean)
                    .join(' • ') || 'N/A'}
                </p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Date</span>
                <p className="font-medium">{trip_date ? new Date(trip_date).toLocaleDateString('en-IN') : 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Origin</span>
                <p className="font-medium">{origin || 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Destination</span>
                <p className="font-medium">{destination || 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">LR Number</span>
                <p className="font-medium">{lr_number || 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Invoice Number</span>
                <p className="font-medium">{invoice_number || 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Loading Date</span>
                <p className="font-medium">{loading_date ? new Date(loading_date).toLocaleDateString('en-IN') : 'N/A'}</p>
              </div>
              <div>
                <span className="text-sm text-gray-500">Unloading Date</span>
                <p className="font-medium">{unloading_date ? new Date(unloading_date).toLocaleDateString('en-IN') : 'N/A'}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Party */}
        <Card>
          <CardHeader>Party</CardHeader>
          <CardContent>
            {party ? (
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => navigate(`/parties/${party.id}`, { state: backState })}
                  className="text-left font-medium text-[#111111] hover:underline"
                >
                  {party.name}
                </button>
                {party.primary_mobile && (
                  <p className="font-mono text-xs text-gray-500">{party.primary_mobile}</p>
                )}
              </div>
            ) : (
              <p className="text-gray-500">No party linked.</p>
            )}
          </CardContent>
        </Card>

        {/* Vehicle / Owner */}
        <Card>
          <CardHeader>Vehicle &amp; Owner</CardHeader>
          <CardContent>
            {market_vehicle && (
              <div className="mb-2">
                <span className="text-sm text-gray-500 block">Market Vehicle</span>
                <button
                  type="button"
                  onClick={() => navigate(`/market-vehicles/${market_vehicle.id}`, { state: backState })}
                  className="font-medium text-[#111111] hover:underline"
                >
                  {market_vehicle.vehicle_number}
                </button>
              </div>
            )}
            {vehicle_owner && (
              <div className="mb-2">
                <span className="text-sm text-gray-500 block">Vehicle Owner</span>
                <button
                  type="button"
                  onClick={() => navigate(`/vehicle-owners/${vehicle_owner.id}`, { state: backState })}
                  className="font-medium text-[#111111] hover:underline"
                >
                  {vehicle_owner.owner_name || vehicle_owner.name}
                </button>
              </div>
            )}
            {own_fleet_vehicle && (
              <div className="mb-2">
                <span className="text-sm text-gray-500 block">Own Fleet</span>
                <button
                  type="button"
                  onClick={() => navigate(`/own-fleet/${own_fleet_vehicle.id}`, { state: backState })}
                  className="font-medium text-[#111111] hover:underline"
                >
                  {own_fleet_vehicle.vehicle_number}
                </button>
              </div>
            )}
            {driver_name && (
              <div className="mb-2">
                <span className="text-sm text-gray-500 block">Driver Name</span>
                <p className="font-medium">{driver_name}</p>
              </div>
            )}
            {displayDriverMobile && (
              <div>
                <span className="text-sm text-gray-500 block">Driver Mobile</span>
                <p className="font-medium">{displayDriverMobile}</p>
              </div>
            )}
            {!market_vehicle && !vehicle_owner && !own_fleet_vehicle && (
              <p className="text-gray-500">No vehicle details linked.</p>
            )}
          </CardContent>
        </Card>

        {/* POD */}
        <Card>
          <CardHeader>POD Information</CardHeader>
          <CardContent>
            {pod ? (
              <div className="space-y-2 text-sm">
                <p><span className="text-gray-500">Status:</span> {podStatus || 'PENDING'}</p>
                <p><span className="text-gray-500">Received:</span> {podReceivedAt ? new Date(podReceivedAt).toLocaleDateString('en-IN') : 'N/A'}</p>
                {pod.docket_number && <p><span className="text-gray-500">Docket:</span> {pod.docket_number}</p>}
                {podNotes && <p><span className="text-gray-500">Remark:</span> {podNotes}</p>}
              </div>
            ) : (
              <p className="text-gray-500 mb-2">No POD uploaded yet.</p>
            )}
            {canEdit && (
              <div className="mt-4">
                <label className="block mb-2 text-sm font-medium text-gray-900">Upload POD</label>
                <input type="file" accept="image/*,.pdf" onChange={handlePodUpload} disabled={uploadPodMutation.isPending} className="block w-full text-sm text-gray-900 border border-gray-300 rounded-lg cursor-pointer bg-gray-50" />
                {uploadPodMutation.isPending && <p className="text-sm text-[#111111] mt-1">Uploading...</p>}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Destinations */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Destinations</CardHeader>
          <CardContent>
            {destinations && destinations.length > 0 ? (
              <table className="w-full text-sm text-left text-gray-500">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                  <tr>
                    <th className="px-4 py-2">Seq</th>
                    <th className="px-4 py-2">From</th>
                    <th className="px-4 py-2">To</th>
                    <th className="px-4 py-2">Distance (km)</th>
                  </tr>
                </thead>
                <tbody>
                  {destinations.map((d: any) => (
                    <tr key={d.id} className="border-b">
                      <td className="px-4 py-2">{d.sequence_no}</td>
                      <td className="px-4 py-2">{d.from_location}</td>
                      <td className="px-4 py-2">{d.to_location}</td>
                      <td className="px-4 py-2">{d.distance_km ?? '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-gray-500">No destinations defined.</p>
            )}
          </CardContent>
        </Card>

        {/* Financial Summary */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Financial Summary</CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h3 className="font-semibold mb-2">Party Financials</h3>
                {partyFin ? (
                  <dl className="space-y-1.5 text-sm">
                    <div className="flex justify-between"><dt className="text-gray-600">Freight Amount</dt><dd><AmountDisplay amount={Number(partyFin.freight_amount || 0)} /></dd></div>
                    <div className="flex justify-between"><dt className="text-gray-600">Detention Amount</dt><dd><AmountDisplay amount={Number(partyFin.detention_amount || 0)} /></dd></div>
                    <div className="flex justify-between"><dt className="text-gray-600">TDS Amount</dt><dd><AmountDisplay amount={Number(partyFin.tds_amount || 0)} /></dd></div>
                    <div className="flex justify-between border-t pt-1.5"><dt className="font-semibold">Net Receivable</dt><dd><AmountDisplay amount={Number(partyReceivable)} className="font-bold text-[#0A0A0A]" /></dd></div>
                  </dl>
                ) : (
                  <p className="text-gray-500">No party financials.</p>
                )}
              </div>

              {vehicle_relationship !== 'OWN_FLEET' && (
                <div>
                  <h3 className="font-semibold mb-2">Vehicle Owner Financials</h3>
                  {ownerFin ? (
                    <dl className="space-y-1.5 text-sm">
                      <div className="flex justify-between"><dt className="text-gray-600">Freight Amount</dt><dd><AmountDisplay amount={Number(ownerFin.freight_amount || 0)} /></dd></div>
                      <div className="flex justify-between"><dt className="text-gray-600">Detention Amount</dt><dd><AmountDisplay amount={Number(ownerFin.detention_amount || 0)} /></dd></div>
                      <div className="flex justify-between border-t pt-1.5"><dt className="font-semibold">Net Payable</dt><dd><AmountDisplay amount={Number(ownerPayable)} className="font-bold text-[#92400E]" /></dd></div>
                    </dl>
                  ) : (
                    <p className="text-gray-500">No owner financials.</p>
                  )}
                </div>
              )}
            </div>

            {(financials?.other_charges?.length > 0 || financials?.deductions?.length > 0) && (
              <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-8 border-t pt-4">
                {financials?.other_charges?.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm text-gray-500 mb-1">Other Charges</h4>
                    <ul className="text-sm list-disc pl-5">
                      {financials.other_charges.map((c: any) => (
                        <li key={c.id}>{c.charge_name} ({c.side}): {c.amount}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {financials?.deductions?.length > 0 && (
                  <div>
                    <h4 className="font-medium text-sm text-gray-500 mb-1">Deductions</h4>
                    <ul className="text-sm list-disc pl-5">
                      {financials.deductions.map((d: any) => (
                        <li key={d.id}>{d.deduction_type || d.reason} ({d.side}): {d.amount}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Payments Information */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Payments</CardHeader>
          <CardContent>
            {payments && payments.length > 0 ? (
              <table className="w-full text-sm text-left text-gray-500">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                  <tr>
                    <th className="px-4 py-2">Payment ID</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Allocation Type</th>
                    <th className="px-4 py-2">Allocation Amount</th>
                    <th className="px-4 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p: any, idx: number) => (
                    <tr
                      key={`${p.id}-${idx}`}
                      onClick={() => navigate(`/payments/${p.id}`, { state: backState })}
                      className="cursor-pointer border-b hover:bg-gray-50"
                    >
                      <td className="px-4 py-2 font-mono font-medium text-[#111111]">{p.payment_id || p.reference_number || p.id.substring(0, 8)}</td>
                      <td className="px-4 py-2">{p.payment_date ? new Date(p.payment_date).toLocaleDateString('en-IN') : 'N/A'}</td>
                      <td className="px-4 py-2">{p.allocation_type}</td>
                      <td className="px-4 py-2 font-mono">{p.allocation_amount}</td>
                      <td className="px-4 py-2">{p.payment_status || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-gray-500">No payments found for this trip.</p>
            )}
          </CardContent>
        </Card>

        {/* Documents */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Documents</CardHeader>
          <CardContent>
            {documents && documents.length > 0 ? (
              <ul className="space-y-2">
                {documents.map((doc: any) => (
                  <li key={doc.id} className="flex items-center justify-between p-2 border rounded">
                    <div>
                      <p className="font-medium">{doc.file_name || 'Document'}</p>
                      <p className="text-xs text-gray-500">Type: {doc.document_type || doc.link_type}</p>
                    </div>
                    <Button variant="secondary" onClick={() => handleDownload(doc.id, doc.file_name)}>Download</Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500">No documents attached.</p>
            )}
          </CardContent>
        </Card>

        {/* Issues */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Issues</CardHeader>
          <CardContent>
            {issues && issues.length > 0 ? (
              <ul className="space-y-4">
                {issues.map((i: any) => (
                  <li key={i.id} className="border-l-4 border-red-500 pl-4">
                    <p className="font-medium">{i.issue_type}</p>
                    <p className="text-sm text-gray-700">{i.description}</p>
                    <p className="text-xs text-gray-500 mt-1">Status: {i.status}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-gray-500">No issues reported.</p>
            )}
          </CardContent>
        </Card>

        {/* Bills */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-3">
          <CardHeader>Bills</CardHeader>
          <CardContent>
            {bills && bills.length > 0 ? (
              <table className="w-full text-sm text-left text-gray-500">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50">
                  <tr>
                    <th className="px-4 py-2">Bill No</th>
                    <th className="px-4 py-2">Date</th>
                    <th className="px-4 py-2">Total Amount</th>
                    <th className="px-4 py-2">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((b: any) => (
                    <tr
                      key={b.id}
                      onClick={() => navigate(`/bills/${b.id}`, { state: backState })}
                      className="cursor-pointer border-b hover:bg-gray-50"
                    >
                      <td className="px-4 py-2 font-mono font-medium text-[#111111]">{b.bill_number}</td>
                      <td className="px-4 py-2">{b.bill_date ? new Date(b.bill_date).toLocaleDateString('en-IN') : 'N/A'}</td>
                      <td className="px-4 py-2 font-mono">{b.total_amount}</td>
                      <td className="px-4 py-2">{b.bill_status || b.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="text-gray-500">No bills generated yet.</p>
            )}
          </CardContent>
        </Card>

      </div>
    </PageContainer>
  );
};

export default TripDetails;
