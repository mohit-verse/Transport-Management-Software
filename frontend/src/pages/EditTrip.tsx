import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '../components/PageContainer';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { DetailSkeleton } from '../components/ui/Skeleton';
import { TripForm } from '../components/trips/TripForm';
import type { TripFormData } from '../components/trips/TripForm';
import api from '../services/api';

const sumAmounts = (rows: any[] | undefined, side: 'PARTY' | 'VEHICLE_OWNER') =>
  (rows || [])
    .filter((r) => r.side === side)
    .reduce((acc, r) => acc + (Number(r.amount) || 0), 0);

const EditTrip: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [error, setError] = useState('');

  const { data: trip, isLoading: isFetching } = useQuery({
    queryKey: ['trip', id],
    queryFn: async () => {
      const res = await api.get(`/api/trips/${id}`);
      return res.data.data;
    },
    enabled: !!id,
  });

  const updateMutation = useMutation({
    mutationFn: async (formData: TripFormData) => {
      // 1. Update Core (preserving existing destination IDs & distances)
      const corePayload = {
        vehicle_type: formData.vehicle_type?.trim() || null,
        driver_name: formData.driver_name?.trim() || null,
        driver_mobile_number: formData.driver_mobile_number?.trim() || null,
        lr_number: formData.lr_number?.trim() || null,
        invoice_number: formData.invoice_number?.trim() || null,
        trip_date: formData.trip_date,
        loading_date: formData.loading_date || null,
        unloading_date: formData.unloading_date || null,
        origin: formData.origin?.trim() || null,
        destination: formData.destination?.trim() || null,
        destinations: formData.destinations.map((d) => ({
          ...(d.id ? { id: d.id } : {}),
          from_location: d.from_location,
          to_location: d.to_location,
          ...(d.distance_km !== undefined && d.distance_km !== null ? { distance_km: d.distance_km } : {}),
        })),
      };

      await api.patch(`/api/trips/${id}`, corePayload);

      // 2. Update Financials (Party side + Vehicle Owner side for Market Trips)
      const financialsPayload: Record<string, number> = {
        freight_amount: Number(formData.freight_amount) || 0,
        detention_amount: Number(formData.detention_amount) || 0,
        tds_amount: Number(formData.tds_amount) || 0,
      };
      if (formData.vehicle_relationship === 'MARKET') {
        financialsPayload.owner_freight_amount = Number(formData.owner_freight_amount) || 0;
        financialsPayload.owner_detention_amount = Number(formData.owner_detention_amount) || 0;
      }

      await api.patch(`/api/trips/${id}/financials`, financialsPayload);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['trip', id] }),
        queryClient.invalidateQueries({ queryKey: ['trips'] }),
        queryClient.invalidateQueries({ queryKey: ['parties'] }),
        queryClient.invalidateQueries({ queryKey: ['party-trips'] }),
        queryClient.invalidateQueries({ queryKey: ['party-financials'] }),
        queryClient.invalidateQueries({ queryKey: ['vehicleOwners'] }),
        queryClient.invalidateQueries({ queryKey: ['market-vehicles'] }),
        queryClient.invalidateQueries({ queryKey: ['own-fleet'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
      ]);
      navigate(`/trips/${id}`);
    },
    onError: (err: any) => {
      const apiMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to update trip';
      const fieldErrors = err?.response?.data?.error?.fields;
      const details =
        fieldErrors && typeof fieldErrors === 'object'
          ? ' (' + Object.values(fieldErrors).join(', ') + ')'
          : '';
      setError(`${apiMsg}${details}`);
    },
  });

  if (isFetching) {
    return (
      <PageContainer title="Edit Trip">
        <Breadcrumb
          showBack
          fallbackBackTo={`/trips/${id}`}
          items={[{ label: 'Trips', to: '/trips' }, { label: 'Edit Trip' }]}
        />
        <DetailSkeleton />
      </PageContainer>
    );
  }

  if (!trip) {
    return (
      <PageContainer title="Edit Trip">
        <Breadcrumb
          showBack
          fallbackBackTo="/trips"
          items={[{ label: 'Trips', to: '/trips' }, { label: 'Edit Trip' }]}
        />
        <div className="rounded-xl border border-red-200 bg-[#FEE2E2] p-6 text-sm text-[#991B1B]">
          Trip not found.
        </div>
      </PageContainer>
    );
  }

  const partyFin = trip.financials?.party;
  const ownerFin = trip.financials?.vehicle_owner;

  const existingPartyAdjustments =
    sumAmounts(trip.financials?.unloading_charges, 'PARTY') +
    sumAmounts(trip.financials?.other_charges, 'PARTY') -
    sumAmounts(trip.financials?.deductions, 'PARTY');

  const existingOwnerAdjustments =
    sumAmounts(trip.financials?.unloading_charges, 'VEHICLE_OWNER') +
    sumAmounts(trip.financials?.other_charges, 'VEHICLE_OWNER') -
    sumAmounts(trip.financials?.deductions, 'VEHICLE_OWNER');

  const initialData: Partial<TripFormData> = {
    trip_type: trip.trip_type,
    vehicle_relationship: trip.vehicle_relationship,
    party_id: trip.party_id || '',
    party_name: trip.party?.name || trip.party_name || '',
    vehicle_owner_id: trip.vehicle_owner_id || '',
    vehicle_owner_name: trip.vehicle_owner?.owner_name || trip.vehicle_owner?.name || trip.vehicle_owner_name || '',
    vehicle_owner_mobile: trip.vehicle_owner?.mobile_number || trip.vehicle_owner_mobile || '',
    market_vehicle_id: trip.market_vehicle_id || '',
    market_vehicle_number: trip.market_vehicle?.vehicle_number || trip.market_vehicle_number || '',
    own_fleet_vehicle_id: trip.own_fleet_vehicle_id || '',
    own_fleet_vehicle_number: trip.own_fleet_vehicle?.vehicle_number || trip.own_fleet_vehicle_number || '',
    vehicle_type: trip.vehicle_type || trip.market_vehicle?.vehicle_type || trip.own_fleet_vehicle?.vehicle_type || '',
    driver_name: trip.driver_name || '',
    driver_mobile_number: trip.driver_mobile_number || trip.driver_mobile || '',
    trip_date: trip.trip_date ? String(trip.trip_date).split('T')[0] : '',
    loading_date: trip.loading_date ? String(trip.loading_date).split('T')[0] : '',
    unloading_date: trip.unloading_date ? String(trip.unloading_date).split('T')[0] : '',
    origin: trip.destinations?.[0]?.from_location || trip.origin || '',
    destination: trip.destinations?.[0]?.to_location || trip.destination || '',
    lr_number: trip.lr_number || '',
    invoice_number: trip.invoice_number || '',
    destinations:
      trip.destinations?.map((d: any) => ({
        id: d.id,
        from_location: d.from_location,
        to_location: d.to_location,
        distance_km: d.distance_km !== null && d.distance_km !== undefined ? Number(d.distance_km) : null,
      })) || [],
    freight_amount: Number(partyFin?.freight_amount ?? trip.freight_amount ?? 0),
    detention_amount: Number(partyFin?.detention_amount ?? trip.detention_amount ?? 0),
    tds_amount: Number(partyFin?.tds_amount ?? trip.tds_amount ?? 0),
    owner_freight_amount: Number(ownerFin?.freight_amount ?? 0),
    owner_detention_amount: Number(ownerFin?.detention_amount ?? 0),
    existing_party_adjustments: existingPartyAdjustments,
    existing_owner_adjustments: existingOwnerAdjustments,
  };

  return (
    <PageContainer title={`Edit Trip ${trip.trip_number || ''}`.trim()}>
      <Breadcrumb
        showBack
        fallbackBackTo={`/trips/${id}`}
        items={[
          { label: 'Trips', to: '/trips' },
          { label: trip.trip_number || 'Trip Details', to: `/trips/${id}` },
          { label: 'Edit' },
        ]}
      />
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}
      <TripForm
        key={`${trip.id}-${trip.updated_at || ''}`}
        initialData={initialData}
        onSubmit={(data) => {
          setError('');
          updateMutation.mutate(data);
        }}
        onCancel={() => navigate(`/trips/${id}`)}
        isLoading={updateMutation.isPending}
        isEditMode={true}
      />
    </PageContainer>
  );
};

export default EditTrip;
