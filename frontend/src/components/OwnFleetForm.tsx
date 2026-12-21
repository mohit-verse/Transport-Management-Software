import React, { useState } from 'react';
import { DatePicker } from './ui/DatePicker';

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
          className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 font-mono text-sm uppercase text-[#111827] placeholder:font-sans placeholder:normal-case placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
        />
      </div>

      <div>
        <label htmlFor="vehicleType" className="mb-1 block text-xs font-medium text-[#374151]">
          Vehicle Type
        </label>
        <input
          id="vehicleType"
          type="text"
          placeholder="e.g. 12 Wheeler, Container"
          value={vehicleType}
          onChange={(e) => setVehicleType(e.target.value)}
          className="h-10 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm text-[#111827] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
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
          className="flex-1 rounded-lg bg-[#2563EB] py-2.5 px-4 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-50"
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
