import React, { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Lock, Plus, Trash2 } from 'lucide-react';
import { getMarketVehicles, getOwnFleetVehicles, getParties, getVehicleOwners } from '../../services/api';
import { DEFAULT_VEHICLE_TYPE, getVehicleTypeOptions } from '../../utils/vehicleTypes';
import { Button } from '../Button';
import { Input } from '../Input';
import { CustomSelect } from '../ui/CustomSelect';
import { DatePicker } from '../ui/DatePicker';
import { SearchableCombobox } from '../ui/SearchableCombobox';

const toArray = <T,>(val: any): T[] =>
  Array.isArray(val) ? val : Array.isArray(val?.data) ? val.data : [];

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

export interface TripDestinationStop {
  id?: string;
  from_location: string;
  to_location: string;
  distance_km?: number | null;
}

export interface TripFormData {
  trip_type: 'COMPANY' | 'MARKET';
  vehicle_relationship: 'MARKET' | 'OWN_FLEET';
  party_id: string;
  party_name?: string;
  new_party?: NewPartyDraft | null;
  vehicle_owner_id: string;
  vehicle_owner_name?: string;
  vehicle_owner_mobile?: string;
  new_vehicle_owner?: NewOwnerDraft | null;
  market_vehicle_id: string;
  market_vehicle_number?: string;
  new_market_vehicle?: NewMarketVehicleDraft | null;
  own_fleet_vehicle_id: string;
  own_fleet_vehicle_number?: string;
  vehicle_type?: string;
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
  destinations: TripDestinationStop[];
  freight_amount?: number;
  detention_amount?: number;
  tds_amount?: number;
  owner_freight_amount?: number;
  owner_detention_amount?: number;
  existing_party_adjustments?: number;
  existing_owner_adjustments?: number;
}

interface ExtraStopState {
  id?: string;
  to_location: string;
  distance_km?: number | null;
}

interface TripFormProps {
  initialData?: Partial<TripFormData>;
  isEditMode?: boolean;
  onSubmit: (data: TripFormData) => void;
  onCancel?: () => void;
  isLoading?: boolean;
}

const formatInr = (val: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(
    Number.isFinite(val) ? val : 0
  );

export const TripForm: React.FC<TripFormProps> = ({
  initialData,
  isEditMode,
  onSubmit,
  onCancel,
  isLoading,
}) => {
  const firstDest = initialData?.destinations?.[0];
  const initialExtras: ExtraStopState[] =
    initialData?.destinations && initialData.destinations.length > 1
      ? initialData.destinations.slice(1).map((d) => ({
          id: d.id,
          to_location: d.to_location || '',
          distance_km: d.distance_km ?? null,
        }))
      : [];

  const [primaryDestMeta] = useState<{ id?: string; distance_km?: number | null }>({
    id: firstDest?.id,
    distance_km: firstDest?.distance_km ?? null,
  });

  const [formData, setFormData] = useState<TripFormData>(() => ({
    trip_type: initialData?.trip_type || 'MARKET',
    vehicle_relationship: initialData?.vehicle_relationship || 'MARKET',
    party_id: initialData?.party_id || '',
    party_name: initialData?.party_name || '',
    new_party: null,
    vehicle_owner_id: initialData?.vehicle_owner_id || '',
    vehicle_owner_name: initialData?.vehicle_owner_name || '',
    vehicle_owner_mobile: initialData?.vehicle_owner_mobile || '',
    new_vehicle_owner: null,
    market_vehicle_id: initialData?.market_vehicle_id || '',
    market_vehicle_number: initialData?.market_vehicle_number || '',
    new_market_vehicle: null,
    own_fleet_vehicle_id: initialData?.own_fleet_vehicle_id || '',
    own_fleet_vehicle_number: initialData?.own_fleet_vehicle_number || '',
    vehicle_type: initialData?.vehicle_type || (isEditMode ? '' : DEFAULT_VEHICLE_TYPE),
    driver_name: initialData?.driver_name || '',
    driver_mobile_number: initialData?.driver_mobile_number || '',
    trip_date: initialData?.trip_date || new Date().toISOString().split('T')[0],
    loading_date: initialData?.loading_date || '',
    unloading_date: initialData?.unloading_date || '',
    // Use first leg's origin/to_location so multi-stop edits never duplicate the last stop
    origin: firstDest?.from_location || initialData?.origin || '',
    destination: firstDest?.to_location || initialData?.destination || '',
    extra_destinations: initialExtras.map((e) => e.to_location),
    lr_number: initialData?.lr_number || '',
    invoice_number: initialData?.invoice_number || '',
    destinations: initialData?.destinations?.length
      ? initialData.destinations
      : [{ from_location: '', to_location: '' }],
    freight_amount: Number(initialData?.freight_amount ?? 0),
    detention_amount: Number(initialData?.detention_amount ?? 0),
    tds_amount: Number(initialData?.tds_amount ?? 0),
    owner_freight_amount: Number(initialData?.owner_freight_amount ?? 0),
    owner_detention_amount: Number(initialData?.owner_detention_amount ?? 0),
    existing_party_adjustments: Number(initialData?.existing_party_adjustments ?? 0),
    existing_owner_adjustments: Number(initialData?.existing_owner_adjustments ?? 0),
  }));

  const [extraStops, setExtraStops] = useState<ExtraStopState[]>(initialExtras);
  const [validationError, setValidationError] = useState('');

  // Always use canonical { success, data } API helpers so cache shapes never collide with list pages
  const { data: partiesRes } = useQuery({
    queryKey: ['parties'],
    queryFn: getParties,
    staleTime: 2 * 60_000,
  });
  const parties = useMemo(() => toArray<any>(partiesRes), [partiesRes]);

  const { data: mvRes } = useQuery({
    queryKey: ['market-vehicles'],
    queryFn: getMarketVehicles,
    staleTime: 2 * 60_000,
  });
  const marketVehicles = useMemo(() => toArray<any>(mvRes), [mvRes]);

  const { data: ofRes } = useQuery({
    queryKey: ['own-fleet'],
    queryFn: getOwnFleetVehicles,
    staleTime: 2 * 60_000,
  });
  const ownFleet = useMemo(() => toArray<any>(ofRes), [ofRes]);

  const { data: ownersRes } = useQuery({
    queryKey: ['vehicleOwners'],
    queryFn: getVehicleOwners,
    staleTime: 2 * 60_000,
  });
  const vehicleOwners = useMemo(() => toArray<any>(ownersRes), [ownersRes]);

  const selectedParty = useMemo(
    () => parties.find((p: any) => p.id === formData.party_id) || null,
    [parties, formData.party_id]
  );

  const selectedMarketVehicle = useMemo(
    () => marketVehicles.find((mv: any) => mv.id === formData.market_vehicle_id) || null,
    [marketVehicles, formData.market_vehicle_id]
  );

  const selectedOwnFleetVehicle = useMemo(
    () => ownFleet.find((of: any) => of.id === formData.own_fleet_vehicle_id) || null,
    [ownFleet, formData.own_fleet_vehicle_id]
  );

  const selectedOwner = useMemo(
    () => vehicleOwners.find((vo: any) => vo.id === formData.vehicle_owner_id) || null,
    [vehicleOwners, formData.vehicle_owner_id]
  );

  const isOwnerLocked = Boolean(
    !isEditMode && formData.vehicle_relationship === 'MARKET' && selectedMarketVehicle?.vehicle_owner_id
  );
  const linkedVehicleType =
    formData.vehicle_relationship === 'MARKET'
      ? selectedMarketVehicle?.vehicle_type || ''
      : selectedOwnFleetVehicle?.vehicle_type || '';
  const isVehicleTypeLocked = Boolean(!isEditMode && linkedVehicleType);

  const resolvedOwnerName =
    formData.new_vehicle_owner?.name ||
    selectedOwner?.name ||
    selectedMarketVehicle?.owner_name ||
    formData.vehicle_owner_name ||
    '';
  const resolvedOwnerMobile =
    selectedOwner?.mobile_number ||
    selectedMarketVehicle?.owner_mobile_number ||
    formData.vehicle_owner_mobile ||
    '';

  const partyOptions = useMemo(
    () =>
      parties.map((p: any) => ({
        id: p.id,
        label: p.name,
        sublabel: `${p.party_type} • ${p.primary_mobile || ''}`,
      })),
    [parties]
  );

  const ownerOptions = useMemo(
    () =>
      vehicleOwners.map((vo: any) => ({
        id: vo.id,
        label: vo.name,
        sublabel: vo.mobile_number || '',
      })),
    [vehicleOwners]
  );

  const filteredMarketVehicles = useMemo(
    () =>
      formData.vehicle_owner_id
        ? marketVehicles.filter((mv: any) => mv.vehicle_owner_id === formData.vehicle_owner_id)
        : marketVehicles,
    [marketVehicles, formData.vehicle_owner_id]
  );

  const marketVehicleOptions = useMemo(
    () =>
      filteredMarketVehicles.map((mv: any) => ({
        id: mv.id,
        label: mv.vehicle_number,
        sublabel: [mv.owner_name, mv.vehicle_type].filter(Boolean).join(' • '),
      })),
    [filteredMarketVehicles]
  );

  const estimatedReceivable = useMemo(() => {
    const f = Number(formData.freight_amount) || 0;
    const d = Number(formData.detention_amount) || 0;
    const t = Number(formData.tds_amount) || 0;
    const adj = Number(formData.existing_party_adjustments) || 0;
    return f + d + adj - t;
  }, [formData.freight_amount, formData.detention_amount, formData.tds_amount, formData.existing_party_adjustments]);

  const estimatedPayable = useMemo(() => {
    const f = Number(formData.owner_freight_amount) || 0;
    const d = Number(formData.owner_detention_amount) || 0;
    const adj = Number(formData.existing_owner_adjustments) || 0;
    return f + d + adj;
  }, [formData.owner_freight_amount, formData.owner_detention_amount, formData.existing_owner_adjustments]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    setValidationError('');
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'number' ? (value === '' ? 0 : Number(value)) : value,
    }));
  };

  const handleAddDestination = () => {
    setExtraStops((prev) => [...prev, { to_location: '' }]);
  };

  const handleRemoveDestination = (index: number) => {
    setExtraStops((prev) => prev.filter((_, i) => i !== index));
  };

  const handleExtraDestChange = (index: number, value: string) => {
    setExtraStops((prev) => prev.map((stop, i) => (i === index ? { ...stop, to_location: value } : stop)));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError('');

    const originVal = formData.origin.trim();
    const primaryDestVal = formData.destination.trim();

    if (!originVal || !primaryDestVal) {
      setValidationError('Primary Origin and Primary Destination are required.');
      return;
    }

    if (formData.loading_date && formData.unloading_date && formData.unloading_date < formData.loading_date) {
      setValidationError('Unloading Date cannot be earlier than Loading Date.');
      return;
    }

    if (extraStops.some((s) => !s.to_location.trim())) {
      setValidationError('Please fill in or remove any empty additional destination stops.');
      return;
    }

    if (!isEditMode) {
      if (formData.vehicle_relationship === 'OWN_FLEET' && formData.trip_type !== 'COMPANY') {
        setValidationError('Own Fleet trips must have Trip Type set to Company.');
        return;
      }
      if (!formData.party_id && !formData.new_party) {
        setValidationError('Please select an existing Party / Company or create a new one.');
        return;
      }
      if (formData.new_party && formData.new_party.primary_mobile.trim().length < 10) {
        setValidationError('Please enter a valid 10-digit mobile number for the new Party.');
        return;
      }
      if (formData.vehicle_relationship === 'MARKET') {
        if (!formData.vehicle_owner_id && !formData.new_vehicle_owner) {
          setValidationError('Please select an existing Vehicle Owner or create a new one.');
          return;
        }
        if (formData.new_vehicle_owner && formData.new_vehicle_owner.mobile_number.trim().length < 10) {
          setValidationError('Please enter a valid 10-digit mobile number for the new Vehicle Owner.');
          return;
        }
        if (!formData.market_vehicle_id && !formData.new_market_vehicle) {
          setValidationError('Please select an existing Market Vehicle or add a new one.');
          return;
        }
      } else if (!formData.own_fleet_vehicle_id) {
        setValidationError('Please select an available Own Fleet Vehicle.');
        return;
      }
    }

    const stops: ExtraStopState[] = [
      {
        id: primaryDestMeta.id,
        to_location: primaryDestVal,
        distance_km: primaryDestMeta.distance_km ?? null,
      },
      ...extraStops.map((s) => ({
        id: s.id,
        to_location: s.to_location.trim(),
        distance_km: s.distance_km ?? null,
      })),
    ];

    const builtDestinations: TripDestinationStop[] = stops.map((stop, idx) => ({
      ...(stop.id ? { id: stop.id } : {}),
      from_location: idx === 0 ? originVal : stops[idx - 1].to_location,
      to_location: stop.to_location,
      ...(stop.distance_km !== undefined && stop.distance_km !== null ? { distance_km: Number(stop.distance_km) } : {}),
    }));

    onSubmit({
      ...formData,
      origin: originVal,
      destination: stops[stops.length - 1].to_location,
      extra_destinations: extraStops.map((s) => s.to_location.trim()),
      destinations: builtDestinations,
      freight_amount: Number(formData.freight_amount) || 0,
      detention_amount: Number(formData.detention_amount) || 0,
      tds_amount: Number(formData.tds_amount) || 0,
      owner_freight_amount: Number(formData.owner_freight_amount) || 0,
      owner_detention_amount: Number(formData.owner_detention_amount) || 0,
    });
  };

  const ownFleetOptions = ownFleet
    .filter((of: any) => of.status !== 'SOLD_REMOVED' || of.id === formData.own_fleet_vehicle_id)
    .map((of: any) => {
      const unavailable =
        !isEditMode &&
        (of.status === 'UNDER_MAINTENANCE' || of.status === 'IN_TRIP' || of.status === 'SOLD_REMOVED');
      return {
        value: of.id,
        label: of.vehicle_number,
        sublabel:
          of.status === 'IN_TRIP'
            ? 'In active trip'
            : of.status === 'UNDER_MAINTENANCE'
            ? 'Under maintenance'
            : of.status === 'SOLD_REMOVED'
            ? 'Sold / Removed'
            : 'Available',
        disabled: unavailable,
      };
    });

  return (
    <form
      onSubmit={handleSubmit}
      className="space-y-7 rounded-xl border border-gray-200 bg-white p-6 shadow-xs"
    >
      {validationError && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-[#FEE2E2] px-4 py-3 text-sm font-medium text-[#991B1B]"
        >
          {validationError}
        </div>
      )}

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
            onChange={(val) => {
              const nextType = val as 'COMPANY' | 'MARKET';
              setValidationError('');
              setFormData((prev) => ({
                ...prev,
                trip_type: nextType,
                // If user selects MARKET trip type while Own Fleet was chosen, reset to Market Vehicle
                ...(nextType === 'MARKET' && prev.vehicle_relationship === 'OWN_FLEET'
                  ? {
                      vehicle_relationship: 'MARKET',
                      own_fleet_vehicle_id: '',
                    }
                  : {}),
              }));
            }}
            disabled={isEditMode}
            options={[
              {
                value: 'MARKET',
                label: 'Market',
                sublabel:
                  formData.vehicle_relationship === 'OWN_FLEET'
                    ? 'Switching to Market will use a Market Vehicle'
                    : 'Ad-hoc market party trip',
              },
              { value: 'COMPANY', label: 'Company', sublabel: 'Tied-up corporate client' },
            ]}
          />
          <CustomSelect
            id="vehicle_relationship"
            name="vehicle_relationship"
            label="Vehicle Relationship"
            value={formData.vehicle_relationship}
            onChange={(val) => {
              const nextRel = val as 'MARKET' | 'OWN_FLEET';
              setValidationError('');
              setFormData((prev) => ({
                ...prev,
                vehicle_relationship: nextRel,
                // DB constraint trips_trip_type_chk requires Own Fleet trips to be COMPANY trips
                trip_type: nextRel === 'OWN_FLEET' ? 'COMPANY' : prev.trip_type,
                vehicle_owner_id: '',
                vehicle_owner_name: '',
                new_vehicle_owner: null,
                market_vehicle_id: '',
                market_vehicle_number: '',
                new_market_vehicle: null,
                own_fleet_vehicle_id: '',
                own_fleet_vehicle_number: '',
              }));
            }}
            disabled={isEditMode}
            options={[
              { value: 'MARKET', label: 'Market Vehicle', sublabel: 'Owned by external vehicle owner' },
              { value: 'OWN_FLEET', label: 'Own Fleet', sublabel: 'SSRL owned vehicle (Company trip)' },
            ]}
          />
        </div>
        {!isEditMode && formData.vehicle_relationship === 'OWN_FLEET' && (
          <p className="mt-2 text-xs text-[#6B7280]">
            Own Fleet trips automatically use Trip Type <strong>Company</strong> and only show available vehicles.
          </p>
        )}
      </section>

      {/* Party & Vehicle with instant quick-search, inline Create New, and automatic linked lookup */}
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
              displayText={formData.new_party?.name || formData.party_name}
              isCreating={Boolean(formData.new_party)}
              createBadgeLabel="Will create in Parties master"
              options={partyOptions}
              onSelect={(id, opt) =>
                setFormData((prev) => ({ ...prev, party_id: id, party_name: opt.label, new_party: null }))
              }
              onCreateNew={(typed) =>
                setFormData((prev) => ({
                  ...prev,
                  party_id: '',
                  party_name: '',
                  new_party: {
                    name: typed,
                    primary_mobile: '',
                    party_type: prev.trip_type === 'COMPANY' ? 'COMPANY' : 'MARKET_PARTY',
                  },
                }))
              }
              onClear={() => setFormData((prev) => ({ ...prev, party_id: '', party_name: '', new_party: null }))}
            />
            {selectedParty && !formData.new_party && (
              <div className="animate-fade-in mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-gray-200 bg-[#F8FAFC] px-3 py-2 text-xs text-[#374151]">
                <span className="inline-flex items-center gap-1 font-medium text-[#6B7280]">
                  <Lock className="h-3 w-3 text-[#94A3B8]" />
                  Linked:
                </span>
                <span>
                  Mobile: <strong className="font-mono text-[#111827]">{selectedParty.primary_mobile || '—'}</strong>
                </span>
                <span>
                  Type: <strong className="text-[#111827]">{selectedParty.party_type === 'COMPANY' ? 'Company' : 'Market Party'}</strong>
                </span>
                {(selectedParty.city || selectedParty.state) && (
                  <span>
                    Location: <strong className="text-[#111827]">{[selectedParty.city, selectedParty.state].filter(Boolean).join(', ')}</strong>
                  </span>
                )}
                {selectedParty.gstin && (
                  <span>
                    GSTIN: <strong className="font-mono text-[#111827]">{selectedParty.gstin}</strong>
                  </span>
                )}
              </div>
            )}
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
                  id="market_vehicle_id"
                  label="Market Vehicle"
                  required
                  disabled={isEditMode}
                  placeholder="Search vehicle no. or type new..."
                  value={formData.market_vehicle_id}
                  displayText={formData.new_market_vehicle?.vehicle_number || formData.market_vehicle_number}
                  isCreating={Boolean(formData.new_market_vehicle)}
                  createBadgeLabel="Will create in Market Vehicles"
                  options={marketVehicleOptions}
                  onSelect={(id, opt) => {
                    const selectedMv = marketVehicles.find((mv: any) => mv.id === id);
                    setFormData((prev) => ({
                      ...prev,
                      market_vehicle_id: id,
                      market_vehicle_number: opt.label,
                      new_market_vehicle: null,
                      // Auto-populate linked Owner Name, Owner Mobile & Vehicle Type
                      ...(selectedMv?.vehicle_owner_id
                        ? {
                            vehicle_owner_id: selectedMv.vehicle_owner_id,
                            vehicle_owner_name: selectedMv.owner_name || '',
                            vehicle_owner_mobile: selectedMv.owner_mobile_number || '',
                            new_vehicle_owner: null,
                          }
                        : {}),
                      vehicle_type: selectedMv?.vehicle_type || prev.vehicle_type || DEFAULT_VEHICLE_TYPE,
                    }));
                  }}
                  onCreateNew={(typed) =>
                    setFormData((prev) => ({
                      ...prev,
                      market_vehicle_id: '',
                      market_vehicle_number: '',
                      new_market_vehicle: { vehicle_number: typed.toUpperCase() },
                    }))
                  }
                  onClear={() =>
                    setFormData((prev) => ({
                      ...prev,
                      market_vehicle_id: '',
                      market_vehicle_number: '',
                      new_market_vehicle: null,
                      vehicle_owner_id: '',
                      vehicle_owner_name: '',
                      vehicle_owner_mobile: '',
                      vehicle_type: DEFAULT_VEHICLE_TYPE,
                    }))
                  }
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#374151]">
                    Vehicle Type <span className="text-[#94A3B8]">(Optional)</span>
                  </span>
                  {isVehicleTypeLocked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                      <Lock className="h-2.5 w-2.5" /> Locked from vehicle
                    </span>
                  )}
                </div>
                <CustomSelect
                  id="vehicle_type"
                  name="vehicle_type"
                  searchable
                  disabled={isVehicleTypeLocked}
                  placeholder="Select vehicle size / type"
                  value={formData.vehicle_type || ''}
                  onChange={(val) => setFormData((prev) => ({ ...prev, vehicle_type: val }))}
                  options={getVehicleTypeOptions(formData.vehicle_type)}
                />
              </div>

              <div>
                {isOwnerLocked ? (
                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="vehicle_owner_id" className="text-xs font-medium text-[#374151]">
                        Vehicle Owner
                      </label>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                        <Lock className="h-2.5 w-2.5" /> Linked from vehicle
                      </span>
                    </div>
                    <input
                      id="vehicle_owner_id"
                      type="text"
                      readOnly
                      value={resolvedOwnerName}
                      className="h-10 w-full cursor-not-allowed rounded-lg border border-gray-200 bg-[#F3F4F6] px-3 text-sm font-medium text-[#374151]"
                    />
                  </div>
                ) : (
                  <SearchableCombobox
                    id="vehicle_owner_id"
                    label="Vehicle Owner"
                    required
                    disabled={isEditMode}
                    placeholder="Search owner or type new name..."
                    value={formData.vehicle_owner_id}
                    displayText={resolvedOwnerName}
                    isCreating={Boolean(formData.new_vehicle_owner)}
                    createBadgeLabel="Will create in Owners master"
                    options={ownerOptions}
                    onSelect={(id, opt) => {
                      const foundOwner = vehicleOwners.find((vo: any) => vo.id === id);
                      setFormData((prev) => {
                        const currentMv = marketVehicles.find((mv: any) => mv.id === prev.market_vehicle_id);
                        const keepMv = currentMv && currentMv.vehicle_owner_id === id;
                        return {
                          ...prev,
                          vehicle_owner_id: id,
                          vehicle_owner_name: opt.label,
                          vehicle_owner_mobile: foundOwner?.mobile_number || '',
                          new_vehicle_owner: null,
                          ...(keepMv ? {} : { market_vehicle_id: '', market_vehicle_number: '' }),
                        };
                      });
                    }}
                    onCreateNew={(typed) =>
                      setFormData((prev) => ({
                        ...prev,
                        vehicle_owner_id: '',
                        vehicle_owner_name: '',
                        vehicle_owner_mobile: '',
                        market_vehicle_id: '',
                        market_vehicle_number: '',
                        new_vehicle_owner: { name: typed, mobile_number: '' },
                      }))
                    }
                    onClear={() =>
                      setFormData((prev) => ({
                        ...prev,
                        vehicle_owner_id: '',
                        vehicle_owner_name: '',
                        vehicle_owner_mobile: '',
                        new_vehicle_owner: null,
                        market_vehicle_id: '',
                        market_vehicle_number: '',
                      }))
                    }
                  />
                )}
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

              {(isOwnerLocked || resolvedOwnerMobile) && (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label htmlFor="vehicle_owner_mobile" className="text-xs font-medium text-[#374151]">
                      Owner Mobile Number
                    </label>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                      <Lock className="h-2.5 w-2.5" /> Read-only
                    </span>
                  </div>
                  <input
                    id="vehicle_owner_mobile"
                    type="text"
                    readOnly
                    value={resolvedOwnerMobile || '—'}
                    className="h-10 w-full cursor-not-allowed rounded-lg border border-gray-200 bg-[#F3F4F6] px-3 font-mono text-sm text-[#374151]"
                  />
                </div>
              )}
            </>
          ) : (
            <>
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
                  onChange={(val) => {
                    const found = ownFleet.find((of: any) => of.id === val);
                    setFormData((prev) => ({
                      ...prev,
                      own_fleet_vehicle_id: val,
                      own_fleet_vehicle_number: found?.vehicle_number || '',
                      vehicle_type: found?.vehicle_type || prev.vehicle_type || DEFAULT_VEHICLE_TYPE,
                    }));
                  }}
                  options={ownFleetOptions}
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-medium text-[#374151]">
                    Vehicle Type <span className="text-[#94A3B8]">(Optional)</span>
                  </span>
                  {isVehicleTypeLocked && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F5F9] px-2 py-0.5 text-[10px] font-semibold text-[#475569]">
                      <Lock className="h-2.5 w-2.5" /> Locked from vehicle
                    </span>
                  )}
                </div>
                <CustomSelect
                  id="vehicle_type"
                  name="vehicle_type"
                  searchable
                  disabled={isVehicleTypeLocked}
                  placeholder="Select vehicle size / type"
                  value={formData.vehicle_type || ''}
                  onChange={(val) => setFormData((prev) => ({ ...prev, vehicle_type: val }))}
                  options={getVehicleTypeOptions(formData.vehicle_type)}
                />
              </div>
            </>
          )}
        </div>
      </section>

      {/* Operational Core Fields with inline + Add Destination */}
      <section>
        <h3 className="mb-4 border-b border-gray-100 pb-2 text-base font-semibold text-[#111827]">
          Operational Details
        </h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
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
          <Input
            label="Driver Name"
            name="driver_name"
            placeholder="Editable driver name"
            value={formData.driver_name}
            onChange={handleChange}
          />
          <Input
            label="Driver Mobile"
            name="driver_mobile_number"
            type="tel"
            placeholder="e.g. 9876543210"
            value={formData.driver_mobile_number}
            onChange={handleChange}
          />
          <Input
            label="LR Number"
            name="lr_number"
            placeholder="Optional"
            value={formData.lr_number}
            onChange={handleChange}
          />
          <Input
            label="Invoice Number"
            name="invoice_number"
            placeholder="Optional"
            value={formData.invoice_number}
            onChange={handleChange}
          />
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
        {extraStops.length > 0 && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-dashed border-[#BFDBFE] bg-[#F8FAFC] p-4">
            <div className="text-xs font-semibold text-[#374151]">Additional Unloading Stops</div>
            {extraStops.map((stop, idx) => (
              <div key={stop.id || `new-${idx}`} className="animate-fade-in flex items-center gap-2">
                <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-[#DBEAFE] font-mono text-[11px] font-bold text-[#1E40AF]">
                  {idx + 2}
                </span>
                <input
                  type="text"
                  value={stop.to_location}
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

      {/* Financials (Available in both Create and Edit modes) */}
      <section className="space-y-5">
        <div>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
            <div>
              <h3 className="text-base font-semibold text-[#111827]">Party Financials</h3>
              <p className="text-xs text-[#6B7280]">
                Set the freight rate and applicable party charges (optional during creation; editable anytime).
              </p>
            </div>
            <span className="rounded-full bg-[#EFF6FF] px-3 py-1 text-xs font-semibold text-[#1E40AF]">
              Est. Net Receivable: {formatInr(estimatedReceivable)}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <Input
              label="Freight Amount"
              name="freight_amount"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={formData.freight_amount?.toString() ?? '0'}
              onChange={handleChange}
            />
            <Input
              label="Detention Amount"
              name="detention_amount"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={formData.detention_amount?.toString() ?? '0'}
              onChange={handleChange}
            />
            <Input
              label="TDS Amount"
              name="tds_amount"
              type="number"
              min="0"
              step="0.01"
              placeholder="0"
              value={formData.tds_amount?.toString() ?? '0'}
              onChange={handleChange}
            />
          </div>
        </div>

        {formData.vehicle_relationship === 'MARKET' && (
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-2">
              <h3 className="text-base font-semibold text-[#111827]">Vehicle Owner Financials</h3>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                  Est. Net Payable: {formatInr(estimatedPayable)}
                </span>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${
                    estimatedReceivable - estimatedPayable >= 0
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEE2E2] text-[#991B1B]'
                  }`}
                >
                  Est. Margin: {formatInr(estimatedReceivable - estimatedPayable)}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="Owner Freight Amount"
                name="owner_freight_amount"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={formData.owner_freight_amount?.toString() ?? '0'}
                onChange={handleChange}
              />
              <Input
                label="Owner Detention Amount"
                name="owner_detention_amount"
                type="number"
                min="0"
                step="0.01"
                placeholder="0"
                value={formData.owner_detention_amount?.toString() ?? '0'}
                onChange={handleChange}
              />
            </div>
          </div>
        )}
      </section>

      <div className="flex justify-end gap-3 border-t border-gray-100 pt-4">
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel} disabled={isLoading}>
            Cancel
          </Button>
        )}
        <Button type="submit" disabled={isLoading}>
          {isLoading ? 'Saving...' : 'Save Trip'}
        </Button>
      </div>
    </form>
  );
};
