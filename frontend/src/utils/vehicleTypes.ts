export const DEFAULT_VEHICLE_TYPE = '32 ft';

export const VEHICLE_TYPE_OPTIONS = [
  { value: '32 ft', label: '32 ft', sublabel: 'Standard 32 ft truck (default)' },
  { value: '32 ft SXL', label: '32 ft SXL', sublabel: 'Single Axle Container' },
  { value: '32 ft MXL', label: '32 ft MXL', sublabel: 'Multi Axle Container' },
  { value: '14 ft', label: '14 ft', sublabel: 'Light / Eicher 14 ft' },
  { value: '17 ft', label: '17 ft', sublabel: 'Medium 17 ft' },
  { value: '19 ft', label: '19 ft', sublabel: 'Medium 19 ft' },
  { value: '20 ft', label: '20 ft', sublabel: '20 ft Container / Open' },
  { value: '22 ft', label: '22 ft', sublabel: '22 ft Body' },
  { value: '24 ft', label: '24 ft', sublabel: '24 ft Container / Open' },
  { value: '28 ft', label: '28 ft', sublabel: '28 ft Heavy' },
  { value: '40 ft', label: '40 ft', sublabel: '40 ft Trailer / Container' },
  { value: '10 Wheeler', label: '10 Wheeler', sublabel: 'Heavy 10-tyre' },
  { value: '12 Wheeler', label: '12 Wheeler', sublabel: 'Heavy 12-tyre' },
  { value: '14 Wheeler', label: '14 Wheeler', sublabel: 'Heavy 14-tyre' },
  { value: '16 Wheeler', label: '16 Wheeler', sublabel: 'Heavy 16-tyre' },
  { value: 'Container', label: 'Container', sublabel: 'Closed body container' },
  { value: 'Open Body', label: 'Open Body', sublabel: 'Open deck truck' },
  { value: 'Trailer', label: 'Trailer', sublabel: 'Flatbed / semi-trailer' },
  { value: 'LCV / Pickup', label: 'LCV / Pickup', sublabel: 'Small commercial vehicle' },
  { value: 'Tanker', label: 'Tanker', sublabel: 'Liquid / bulk tanker' },
];

export function getVehicleTypeOptions(currentValue?: string) {
  const base = [{ value: '', label: 'Not specified' }, ...VEHICLE_TYPE_OPTIONS];
  const trimmed = currentValue?.trim();
  if (trimmed && !VEHICLE_TYPE_OPTIONS.some((opt) => opt.value.toLowerCase() === trimmed.toLowerCase())) {
    return [{ value: trimmed, label: trimmed, sublabel: 'Existing value' }, ...base];
  }
  return base;
}

