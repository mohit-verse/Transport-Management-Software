import React, { useState } from 'react';
import { DatePicker } from './ui/DatePicker';
import { CustomSelect } from './ui/CustomSelect';
import { getVehicleTypeOptions } from '../utils/vehicleTypes';

interface OwnFleetFormProps {
  initialData?: any;
  onSubmit: (data: any) => Promise<void>;
  isLoading: boolean;
  onCancel: () => void;
}

export const OwnFleetForm: React.FC<OwnFleetFormProps> = ({ initialData, onSubmit, isLoading, onCancel }) => {
  const [vehicleNumber, setVehicleNumber] = useState(initialData?.vehicle_number || '');
  const [vehicleType, setVehicleType] = useState(initialData?.vehicle_type || '');
  const [purchaseDate, setPurchaseDate] = useState(
    initialData?.purchase_date ? new Date(initialData.purchase_date).toISOString().split('T')[0] : ''
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit({
      vehicle_number: vehicleNumber.trim().toUpperCase(),
      vehicle_type: vehicleType.trim() || undefined,
      purchase_date: purchaseDate ? new Date(purchaseDate).toISOString() : undefined,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="max-w-lg space-y-5 rounded-xl border border-gray-200 bg-white p-6 shadow-xs"
    >
      <div>
        <label htmlFor="vehicleNumber" className="mb-1 block text-xs font-medium text-[#374151]">
          Vehicle Number <span className="text-[#DC2626]">*</span>
        </label>
        <input
          id="vehicleNumber"
          type="text"
          required
          placeholder="e.g. RJ14GA1234"
          value={vehicleNumber}
          onChange={(e) => setVehicleNumber(e.target.value)}
          className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 font-mono text-sm uppercase text-[#111827] placeholder:font-sans placeholder:normal-case placeholder:text-[#94A3B8] focus:border-[#111111] focus:outline-none focus:ring-2 focus:ring-[#111111]/15"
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

      <DatePicker
        id="purchaseDate"
        label="Purchase Date (Optional)"
        value={purchaseDate}
        onChange={setPurchaseDate}
        placeholder="Select purchase date"
      />

      <div className="flex gap-3 pt-2">
        <button
          type="submit"
          disabled={isLoading || !vehicleNumber.trim()}
          className="flex-1 rounded-lg bg-[#111111] py-2.5 px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1F1F1F] disabled:opacity-50"
        >
          {isLoading ? 'Saving...' : 'Save'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={isLoading}
          className="flex-1 rounded-lg border border-gray-300 bg-white py-2.5 px-4 text-sm font-medium text-[#374151] transition-colors hover:bg-gray-50 disabled:opacity-50"
        >
          Cancel
        </button>
      </div>
    </form>
  );
};
