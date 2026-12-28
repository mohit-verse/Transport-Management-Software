import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getVehicleOwners } from '../services/api';
import { CustomSelect } from './ui/CustomSelect';
import { getVehicleTypeOptions } from '../utils/vehicleTypes';

interface MarketVehicleFormProps {
  initialData?: any;
  onSubmit: (data: any) => Promise<void>;
  isLoading: boolean;
  onCancel: () => void;
}

export const MarketVehicleForm: React.FC<MarketVehicleFormProps> = ({ initialData, onSubmit, isLoading, onCancel }) => {
  const [vehicleNumber, setVehicleNumber] = useState(initialData?.vehicle_number || '');
  const [vehicleType, setVehicleType] = useState(initialData?.vehicle_type || '');
  const [vehicleOwnerId, setVehicleOwnerId] = useState(initialData?.vehicle_owner_id || '');

  const { data: ownersData, isLoading: ownersLoading, isError: ownersError } = useQuery({
    queryKey: ['vehicleOwners'],
    queryFn: getVehicleOwners,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      vehicle_number: vehicleNumber,
      vehicle_type: vehicleType || undefined,
      vehicle_owner_id: vehicleOwnerId,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-lg bg-white p-6 rounded-lg shadow">
      <div>
        <label htmlFor="vehicleNumber" className="block text-sm font-medium text-gray-700">Vehicle Number *</label>
        <input
          id="vehicleNumber"
          type="text"
          required
          value={vehicleNumber}
          onChange={(e) => setVehicleNumber(e.target.value)}
          className="mt-1 block w-full rounded-md border-gray-300 shadow-sm focus:border-[#111111] focus:ring-[#111111] p-2 border"
        />
      </div>

      <div>
        <CustomSelect
          id="vehicleType"
          label="Vehicle Type (Optional)"
          searchable
          placeholder="Select vehicle type / size..."
          value={vehicleType}
          onChange={setVehicleType}
          options={getVehicleTypeOptions(vehicleType)}
        />
      </div>

      <div>
        {ownersLoading ? (
          <p className="text-sm text-gray-500 mt-1">Loading owners...</p>
        ) : ownersError ? (
          <p className="text-sm text-red-500 mt-1">Failed to load owners</p>
        ) : (
          <CustomSelect
            id="vehicleOwnerId"
            label="Vehicle Owner"
            required
            searchable
            placeholder="Select an owner"
            value={vehicleOwnerId}
            onChange={setVehicleOwnerId}
            options={(Array.isArray(ownersData) ? ownersData : Array.isArray(ownersData?.data) ? ownersData.data : []).map((owner: any) => ({
              value: owner.id,
              label: owner.name,
              sublabel: owner.mobile_number,
            }))}
          />
        )}
      </div>

      <div className="flex gap-4 pt-4">
        <button
          type="submit"
          disabled={isLoading || !vehicleNumber || !vehicleOwnerId}
          className="flex-1 bg-[#111111] text-white py-2 px-4 rounded-md hover:bg-[#1F1F1F] disabled:opacity-50"
        >
          {isLoading ? 'Saving...' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="flex-1 bg-gray-100 text-gray-700 py-2 px-4 rounded-md hover:bg-gray-200 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
