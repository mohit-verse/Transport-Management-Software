import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { PageContainer } from '../components/PageContainer';
import { Breadcrumb } from '../components/ui/Breadcrumb';
import { TripForm } from '../components/trips/TripForm';
import type { TripFormData } from '../components/trips/TripForm';
import api from '../services/api';

const CreateTrip: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (data: TripFormData) => {
    setIsLoading(true);
    setError('');
    try {
      let partyId = data.party_id;
      let ownerId = data.vehicle_owner_id || null;
      let marketVehicleId = data.market_vehicle_id || null;
      const ownFleetVehicleId = data.own_fleet_vehicle_id || null;

      // 1. Auto-create new Party in master if user typed a new one
      if (!partyId && data.new_party) {
        if (!data.new_party.primary_mobile || data.new_party.primary_mobile.trim().length < 10) {
          throw new Error('Please enter a valid 10-digit mobile number for the new Party.');
        }
        const partyRes = await api.post('/api/parties', {
          name: data.new_party.name.trim(),
          primary_mobile: data.new_party.primary_mobile.trim(),
          party_type: data.new_party.party_type,
        });
        partyId = partyRes.data.data.id;
        queryClient.invalidateQueries({ queryKey: ['parties'] });
      }

      if (!partyId) {
        throw new Error('Please select or create a Party / Company.');
      }

      if (data.vehicle_relationship === 'MARKET') {
        // 2. Auto-create new Vehicle Owner in master if typed
        if (!ownerId && data.new_vehicle_owner) {
          if (!data.new_vehicle_owner.mobile_number || data.new_vehicle_owner.mobile_number.trim().length < 10) {
            throw new Error('Please enter a valid 10-digit mobile number for the new Vehicle Owner.');
          }
          const ownerRes = await api.post('/api/vehicle-owners', {
            name: data.new_vehicle_owner.name.trim(),
            mobile_number: data.new_vehicle_owner.mobile_number.trim(),
          });
          ownerId = ownerRes.data.data.id;
          queryClient.invalidateQueries({ queryKey: ['vehicleOwners'] });
        }

        if (!ownerId) {
          throw new Error('Please select or create a Vehicle Owner for a market trip.');
        }

        // 3. Auto-create new Market Vehicle under owner if typed
        if (!marketVehicleId && data.new_market_vehicle) {
          const mvRes = await api.post('/api/market-vehicles', {
            vehicle_number: data.new_market_vehicle.vehicle_number.trim().toUpperCase(),
            vehicle_owner_id: ownerId,
            vehicle_type: data.new_market_vehicle.vehicle_type || undefined,
          });
          marketVehicleId = mvRes.data.data.id;
          queryClient.invalidateQueries({ queryKey: ['market-vehicles'] });
        }

        if (!marketVehicleId) {
          throw new Error('Please select or add a Market Vehicle for a market trip.');
        }
      } else {
        if (!ownFleetVehicleId) {
          throw new Error('Please select an Own Fleet Vehicle.');
        }
      }

      const destinations =
        data.destinations && data.destinations.length > 0
          ? data.destinations.map((d) => ({
              origin: d.from_location || data.origin,
              destination: d.to_location || data.destination,
            }))
          : [{ origin: data.origin, destination: data.destination }];

      const createPayload = {
        trip_type: data.trip_type,
        vehicle_relationship: data.vehicle_relationship,
        party_id: partyId,
        vehicle_owner_id: data.vehicle_relationship === 'MARKET' ? ownerId : null,
        market_vehicle_id: data.vehicle_relationship === 'MARKET' ? marketVehicleId : null,
        own_fleet_vehicle_id: data.vehicle_relationship === 'OWN_FLEET' ? ownFleetVehicleId : null,
        driver_name: data.driver_name || null,
        driver_mobile_number: data.driver_mobile_number || null,
        loading_date: data.loading_date || null,
        unloading_date: data.unloading_date || null,
        lr_number: data.lr_number || null,
        invoice_number: data.invoice_number || null,
        origin: data.origin || null,
        destination: data.destination || null,
        trip_date: data.trip_date,
        destinations,
      };

      await api.post('/api/trips', createPayload);
      queryClient.invalidateQueries({ queryKey: ['trips'] });
      navigate('/trips');
    } catch (err: any) {
      const apiMsg =
        err?.response?.data?.error?.message ||
        err?.response?.data?.message ||
        err?.message ||
        'Failed to create trip';
      const fieldErrors = err?.response?.data?.error?.fields;
      const details =
        fieldErrors && typeof fieldErrors === 'object'
          ? ' (' + Object.values(fieldErrors).join(', ') + ')'
          : '';
      setError(`${apiMsg}${details}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PageContainer title="New Trip">
      <Breadcrumb
        showBack
        fallbackBackTo="/trips"
        items={[{ label: 'Trips', to: '/trips' }, { label: 'New Trip' }]}
      />
      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-[#FEE2E2] p-4 text-sm text-[#991B1B]">
          {error}
        </div>
      )}
      <TripForm onSubmit={handleSubmit} isLoading={isLoading} isEditMode={false} />
    </PageContainer>
  );
};

export default CreateTrip;
