import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import api from '../../services/api';
import { Button } from '../Button';
import { Input } from '../Input';
import { CustomSelect } from '../ui/CustomSelect';
import { DatePicker } from '../ui/DatePicker';
import { SearchableCombobox } from '../ui/SearchableCombobox';

export interface NewPartyDraft {
  name: string;
  primary_mobile: string;
  party_type: 'COMPANY' | 'MARKET_PARTY';
}

export interface NewOwnerDraft {
  name: string;
  mobile_number: string;
}

export interface NewMarketVehicleDraft {
  vehicle_number: string;
  vehicle_type?: string;
}

export interface TripFormData {
  trip_type: 'COMPANY' | 'MARKET';
  vehicle_relationship: 'MARKET' | 'OWN_FLEET';
  party_id: string;
  new_party?: NewPartyDraft | null;
  vehicle_owner_id: string;
  new_vehicle_owner?: NewOwnerDraft | null;
  market_vehicle_id: string;
  new_market_vehicle?: NewMarketVehicleDraft | null;
  own_fleet_vehicle_id: string;
  driver_name: string;
  driver_mobile_number: string;
  trip_date: string;
  loading_date: string;
  unloading_date: string;
  origin: string;
  destination: string;
  extra_destinations?: string[];
  lr_number: string;
  invoice_number: string;
  destinations: { id?: string; from_location: string; to_location: string; distance_km?: number }[];
  freight_amount?: number;
  detention_amount?: number;
  tds_amount?: number;
}

interface TripFormProps {
  initialData?: Partial<TripFormData>;
  isEditMode?: boolean;
  onSubmit: (data: TripFormData) => void;
  isLoading?: boolean;
}

export const TripForm: React.FC<TripFormProps> = ({ initialData, isEditMode, onSubmit, isLoading }) => {
  const initialExtras =
    initialData?.destinations && initialData.destinations.length > 1
      ? initialData.destinations.slice(1).map((d) => d.to_location)
      : [];

  const [formData, setFormData] = useState<TripFormData>(() => ({
    trip_type: initialData?.trip_type || 'MARKET',
    vehicle_relationship: initialData?.vehicle_relationship || 'MARKET',
    party_id: initialData?.party_id || '',
    new_party: null,
    vehicle_owner_id: initialData?.vehicle_owner_id || '',
    new_vehicle_owner: null,
    market_vehicle_id: initialData?.market_vehicle_id || '',
    new_market_vehicle: null,
    own_fleet_vehicle_id: initialData?.own_fleet_vehicle_id || '',
    driver_name: initialData?.driver_name || '',
    driver_mobile_number: initialData?.driver_mobile_number || '',
    trip_date: initialData?.trip_date || new Date().toISOString().split('T')[0],
    loading_date: initialData?.loading_date || '',
    unloading_date: initialData?.unloading_date || '',
    origin: initialData?.origin || initialData?.destinations?.[0]?.from_location || '',
    destination: initialData?.destination || initialData?.destinations?.[0]?.to_location || '',
    extra_destinations: initialExtras,
    lr_number: initialData?.lr_number || '',
    invoice_number: initialData?.invoice_number || '',
    destinations: initialData?.destinations?.length
      ? initialData.destinations
      : [{ from_location: '', to_location: '' }],
    freight_amount: initialData?.freight_amount || 0,
    detention_amount: initialData?.detention_amount || 0,
    tds_amount: initialData?.tds_amount || 0,
  }));

  const [extraDestinations, setExtraDestinations] = useState<string[]>(initialExtras);

  const { data: parties = [] } = useQuery({
    queryKey: ['parties'],
    queryFn: async () => {
      const res = await api.get('/api/parties');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const { data: marketVehicles = [] } = useQuery({
    queryKey: ['market-vehicles'],
    queryFn: async () => {
      const res = await api.get('/api/market-vehicles');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const { data: ownFleet = [] } = useQuery({
    queryKey: ['own-fleet'],
    queryFn: async () => {
      const res = await api.get('/api/own-fleet');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const { data: vehicleOwners = [] } = useQuery({
    queryKey: ['vehicleOwners'],
    queryFn: async () => {
      const res = await api.get('/api/vehicle-owners');
      return Array.isArray(res.data?.data) ? res.data.data : [];
    },
  });

  const filteredMarketVehicles = formData.vehicle_owner_id
    ? marketVehicles.filter((mv: any) => mv.vehicle_owner_id === formData.vehicle_owner_id)
    : marketVehicles;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAddDestination = () => {
    setExtraDestinations((prev) => [...prev, '']);
  };

  const handleRemoveDestination = (index: number) => {
    setExtraDestinations((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExtraDestChange = (index: number, value: string) => {
    setExtraDestinations((prev) => prev.map((v, i) => (i === index ? value : v)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const stops = [formData.destination.trim(), ...extraDestinations.map((d) => d.trim())].filter(Boolean);
    const originVal = formData.origin.trim();
    const builtDestinations =
      stops.length > 0
        ? stops.map((stop, idx) => ({
            from_location: idx === 0 ? originVal : stops[idx - 1],
            to_location: stop,
          }))
        : originVal
        ? [{ from_location: originVal, to_location: formData.destination.trim() || originVal }]
        : [];

    onSubmit({
      ...formData,
      origin: originVal,
      destination: stops[stops.length - 1] || formData.destination.trim(),
      extra_destinations: extraDestinations,
      destinations: builtDestinations,
    });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-7 rounded-xl border border-gray-200 bg-white p-6 shadow-xs"
    >
      {/* Classification */}
      <section>
        <h3 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
          Trip Classification
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <CustomSelect
            id="trip_type"
            name="trip_type"
            label="Trip Type"
            value={formData.trip_type}
            onChange={(val) => setFormData((prev) => ({ ...prev, trip_type: val as 'COMPANY' | 'MARKET' }))}
            disabled={isEditMode}
            options={[
              { value: 'MARKET', label: 'Market', sublabel: 'Ad-hoc market party trip' },
              { value: 'COMPANY', label: 'Company', sublabel: 'Tied-up corporate client' },
            ]}
          />
          <CustomSelect
            id="vehicle_relationship"
            name="vehicle_relationship"
            label="Vehicle Relationship"
            value={formData.vehicle_relationship}
            onChange={(val) =>
              setFormData((prev) => ({
                ...prev,
                vehicle_relationship: val as 'MARKET' | 'OWN_FLEET',
                vehicle_owner_id: '',
                new_vehicle_owner: null,
                market_vehicle_id: '',
                new_market_vehicle: null,
                own_fleet_vehicle_id: '',
              }))
            }
            disabled={isEditMode}
            options={[
              { value: 'MARKET', label: 'Market Vehicle', sublabel: 'Owned by external vehicle owner' },
              { value: 'OWN_FLEET', label: 'Own Fleet', sublabel: 'SSRL owned vehicle' },
            ]}
          />
        </div>
      </section>

      {/* Party & Vehicle with instant quick-search + inline Create New */}
      <section>
        <h3 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
          Party &amp; Vehicle
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <SearchableCombobox
              id="party_id"
              label="Party / Company"
              required
              disabled={isEditMode}
              placeholder="Search existing party or type new name..."
              value={formData.party_id}
              displayText={formData.new_party?.name}
              isCreating={Boolean(formData.new_party)}
              createBadgeLabel="Will create in Parties master"
              options={parties.map((p: any) => ({
                id: p.id,
                label: p.name,
                sublabel: `${p.party_type} • ${p.primary_mobile || ''}`,
              }))}
              onSelect={(id) => setFormData((prev) => ({ ...prev, party_id: id, new_party: null }))}
              onCreateNew={(typed) =>
                setFormData((prev) => ({
                  ...prev,
                  party_id: '',
                  new_party: {
                    name: typed,
                    primary_mobile: '',
                    party_type: prev.trip_type === 'COMPANY' ? 'COMPANY' : 'MARKET_PARTY',
                  },
                }))
              }
              onClear={() => setFormData((prev) => ({ ...prev, party_id: '', new_party: null }))}
            />
            {formData.new_party && !isEditMode && (
              <div className="animate-dropdown-in mt-2 grid grid-cols-1 gap-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3 sm:grid-cols-2">
                <Input
                  label="Party Mobile (10 digits) *"
                  type="tel"
                  placeholder="9876543210"
                  value={formData.new_party.primary_mobile}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      new_party: prev.new_party ? { ...prev.new_party, primary_mobile: e.target.value } : null,
                    }))
                  }
                  required
                />
                <CustomSelect
                  label="Party Type"
                  size="md"
                  value={formData.new_party.party_type}
                  onChange={(val) =>
                    setFormData((prev) => ({
                      ...prev,
                      new_party: prev.new_party
                        ? { ...prev.new_party, party_type: val as 'COMPANY' | 'MARKET_PARTY' }
                        : null,
                    }))
                  }
                  options={[
                    { value: 'MARKET_PARTY', label: 'Market Party' },
                    { value: 'COMPANY', label: 'Company' },
                  ]}
                />
              </div>
            )}
          </div>

          {formData.vehicle_relationship === 'MARKET' ? (
            <>
              <div>
                <SearchableCombobox
                  id="vehicle_owner_id"
                  label="Vehicle Owner"
                  required
                  disabled={isEditMode}
                  placeholder="Search owner or type new name..."
                  value={formData.vehicle_owner_id}
                  displayText={formData.new_vehicle_owner?.name}
                  isCreating={Boolean(formData.new_vehicle_owner)}
                  createBadgeLabel="Will create in Owners master"
                  options={vehicleOwners.map((vo: any) => ({
                    id: vo.id,
                    label: vo.name,
                    sublabel: vo.mobile_number || '',
                  }))}
                  onSelect={(id) =>
                    setFormData((prev) => ({
                      ...prev,
                      vehicle_owner_id: id,
                      new_vehicle_owner: null,
                    }))
                  }
                  onCreateNew={(typed) =>
                    setFormData((prev) => ({
                      ...prev,
                      vehicle_owner_id: '',
                      market_vehicle_id: '',
                      new_vehicle_owner: { name: typed, mobile_number: '' },
                    }))
                  }
                  onClear={() =>
                    setFormData((prev) => ({
                      ...prev,
                      vehicle_owner_id: '',
                      new_vehicle_owner: null,
                    }))
                  }
                />
                {formData.new_vehicle_owner && !isEditMode && (
                  <div className="animate-dropdown-in mt-2 rounded-lg border border-[#BFDBFE] bg-[#EFF6FF]/60 p-3">
                    <Input
                      label="Owner Mobile (10 digits) *"
                      type="tel"
                      placeholder="9876543210"
                      value={formData.new_vehicle_owner.mobile_number}
                      onChange={(e) =>
                        setFormData((prev) => ({
                          ...prev,
                          new_vehicle_owner: prev.new_vehicle_owner
                            ? { ...prev.new_vehicle_owner, mobile_number: e.target.value }
                            : null,
                        }))
                      }
                      required
                    />
                  </div>
                )}
              </div>

              <div>
                <SearchableCombobox
                  id="market_vehicle_id"
                  label="Market Vehicle"
                  required
                  disabled={isEditMode}
                  placeholder="Search vehicle no. or type new..."
                  value={formData.market_vehicle_id}
                  displayText={formData.new_market_vehicle?.vehicle_number}
                  isCreating={Boolean(formData.new_market_vehicle)}
                  createBadgeLabel="Will create in Market Vehicles"
                  options={filteredMarketVehicles.map((mv: any) => ({
                    id: mv.id,
                    label: mv.vehicle_number,
                    sublabel: mv.owner_name || mv.vehicle_type || '',
                  }))}
                  onSelect={(id) =>
                    setFormData((prev) => ({
                      ...prev,
                      market_vehicle_id: id,
                      new_market_vehicle: null,
                    }))
                  }
                  onCreateNew={(typed) =>
                    setFormData((prev) => ({
                      ...prev,
                      market_vehicle_id: '',
                      new_market_vehicle: { vehicle_number: typed.toUpperCase() },
                    }))
                  }
                  onClear={() =>
                    setFormData((prev) => ({
                      ...prev,
                      market_vehicle_id: '',
                      new_market_vehicle: null,
                    }))
                  }
                />
              </div>
            </>
          ) : (
            <div>
              <CustomSelect
                id="own_fleet_vehicle_id"
                name="own_fleet_vehicle_id"
                label="Own Fleet Vehicle"
                required
                searchable
                disabled={isEditMode}
                placeholder="Select Own Fleet Vehicle"
                value={formData.own_fleet_vehicle_id}
                onChange={(val) => setFormData((prev) => ({ ...prev, own_fleet_vehicle_id: val }))}
                options={ownFleet
                  .filter((of: any) => of.status !== 'SOLD_REMOVED')
                  .map((of: any) => ({
                    value: of.id,
                    label: of.vehicle_number,
                    sublabel: of.status,
                    disabled: of.status === 'UNDER_MAINTENANCE',
                  }))}
              />
            </div>
          )}
        </div>
      </section>

      {/* Operational Core Fields with inline + Add Destination */}
      <section>
        <h3 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
          Operational Details
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Input label="Driver Name" name="driver_name" value={formData.driver_name} onChange={handleChange} />
          <Input label="Driver Mobile" name="driver_mobile_number" type="tel" value={formData.driver_mobile_number} onChange={handleChange} />
          <DatePicker
            id="trip_date"
            name="trip_date"
            label="Trip Date"
            required
            clearable={false}
            value={formData.trip_date}
            onChange={(val) => setFormData((prev) => ({ ...prev, trip_date: val }))}
          />
          <DatePicker
            id="loading_date"
            name="loading_date"
            label="Loading Date"
            value={formData.loading_date}
            onChange={(val) => setFormData((prev) => ({ ...prev, loading_date: val }))}
          />
          <DatePicker
            id="unloading_date"
            name="unloading_date"
            label="Unloading Date"
            value={formData.unloading_date}
            onChange={(val) => setFormData((prev) => ({ ...prev, unloading_date: val }))}
          />
          <Input label="LR Number" name="lr_number" value={formData.lr_number} onChange={handleChange} />
          <Input label="Invoice Number" name="invoice_number" value={formData.invoice_number} onChange={handleChange} />
          <Input
            label="Primary Origin *"
            name="origin"
            placeholder="e.g. Jaipur"
            value={formData.origin}
            onChange={handleChange}
            required
          />
          <div>
            <label htmlFor="destination" className="mb-1 block text-xs font-medium text-[#374151]">
              Primary Destination <span className="text-[#DC2626]">*</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                id="destination"
                name="destination"
                type="text"
                required
                placeholder="e.g. Delhi"
                value={formData.destination}
                onChange={handleChange}
                className="flex h-10 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[#111827] placeholder:text-[#94A3B8] transition-colors focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
              />
              <button
                type="button"
                onClick={handleAddDestination}
                title="Add destination"
                aria-label="Add destination"
                className="group relative flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB] transition-all hover:bg-[#2563EB] hover:text-white"
              >
                <Plus className="h-4 w-4" />
                <span className="pointer-events-none absolute -top-9 right-0 whitespace-nowrap rounded-md bg-[#111827] px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-md transition-opacity group-hover:opacity-100">
                  Add destination
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Extra Multi-Point Unloading Destinations (only shown when user clicks +) */}
        {extraDestinations.length > 0 && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-dashed border-[#BFDBFE] bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold text-[#374151]">Additional Unloading Stops</div>
            {extraDestinations.map((stop, idx) => (
              <div key={idx} className="animate-fade-in flex items-center gap-2">
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] font-mono text-[11px] font-bold text-[#1E40AF]">
                  {idx + 2}
                </span>
                <input
                  type="text"
                  value={stop}
                  required
                  placeholder={`Destination stop #${idx + 2}`}
                  onChange={(e) => handleExtraDestChange(idx, e.target.value)}
                  className="flex h-9 w-full rounded-lg border border-gray-300 bg-white px-3 text-sm focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/15"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveDestination(idx)}
                  title="Remove destination"
                  aria-label="Remove destination"
                  className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Financials (Edit Mode) */}
      {isEditMode && (
        <section>
          <h3 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
            Financials
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Input label="Freight Amount" name="freight_amount" type="number" value={formData.freight_amount?.toString()} onChange={handleChange} />
            <Input label="Detention Amount" name="detention_amount" type="number" value={formData.detention_amount?.toString()} onChange={handleChange} />
            <Input label="TDS Amount" name="tds_amount" type="number" value={formData.tds_amount?.toString()} onChange={handleChange} />
          </div>
        </section>
      )}

      <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Save Trip'}
        </Button>
      </div>
    </form>
  );
};
