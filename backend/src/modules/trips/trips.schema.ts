import { z } from 'zod';

const optionalUuid = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().uuid().nullable().optional()
);

export const createTripSchema = z.object({
  body: z.object({
    trip_type: z.enum(['COMPANY', 'MARKET']),
    vehicle_relationship: z.enum(['MARKET', 'OWN_FLEET']),
    party_id: z.string().uuid('Please select a valid party.'),
    vehicle_owner_id: optionalUuid,
    market_vehicle_id: optionalUuid,
    own_fleet_vehicle_id: optionalUuid,
    driver_name: z.string().nullable().optional(),
    driver_mobile: z.string().nullable().optional(),
    driver_mobile_number: z.string().nullable().optional(),
    lr_number: z.string().nullable().optional(),
    invoice_number: z.string().nullable().optional(),
    loading_date: z.string().nullable().optional(),
    unloading_date: z.string().nullable().optional(),
    origin: z.string().nullable().optional(),
    destination: z.string().nullable().optional(),
    trip_date: z.string().min(1, 'Trip date is required.'),
    destinations: z
      .array(
        z.object({
          origin: z.string().optional(),
          destination: z.string().optional(),
          from_location: z.string().optional(),
          to_location: z.string().optional(),
          distance_km: z.number().nullable().optional(),
        })
      )
      .min(1, 'At least one origin and destination is required.'),
  }),
});

export const updateCoreTripSchema = z.object({
  body: z.object({
    driver_mobile_number: z.string().nullable().optional(),
    lr_number: z.string().nullable().optional(),
    invoice_number: z.string().nullable().optional(),
    trip_date: z.string().optional(),
    loading_date: z.string().nullable().optional(),
    unloading_date: z.string().nullable().optional(),
    origin: z.string().nullable().optional(),
    destination: z.string().nullable().optional(),
    destinations: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          from_location: z.string(),
          to_location: z.string(),
          distance_km: z.number().nullable().optional(),
        })
      )
      .optional(),
  }),
});

export const updateStatusSchema = z.object({
  body: z.object({
    status: z.enum(['CREATED', 'LOADING', 'IN_TRANSIT', 'COMPLETED', 'SETTLED', 'CANCELLED']),
  }),
});

export const updateFinancialsSchema = z.object({
  body: z.object({
    freight_amount: z.number().optional(),
    detention_amount: z.number().optional(),
    tds_amount: z.number().optional(),
    other_charges: z.array(z.any()).optional(),
    deductions: z.array(z.any()).optional(),
    unloading_charges: z.array(z.any()).optional(),
  }),
});

export const createIssueSchema = z.object({
  body: z.object({
    issue_type: z.enum(['SHORTAGE', 'DAMAGE', 'OTHER']),
    description: z.string(),
  }),
});
