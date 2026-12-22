import { z } from 'zod';

const optionalUuid = z.preprocess(
  (v) => (v === '' || v === undefined ? null : v),
  z.string().uuid().nullable().optional()
);

const optionalTrimmedString = z.preprocess(
  (v) => {
    if (v === undefined) return undefined;
    if (v === null) return null;
    if (typeof v === 'string') {
      const trimmed = v.trim();
      return trimmed === '' ? null : trimmed;
    }
    return v;
  },
  z.string().nullable().optional()
);

const optionalNonNegativeNumber = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return null;
    const n = Number(v);
    return Number.isNaN(n) ? v : n;
  },
  z.number().min(0, 'Must be 0 or greater.').nullable().optional()
);

const nonNegativeAmount = z.preprocess(
  (v) => {
    if (v === '' || v === null || v === undefined) return undefined;
    const n = Number(v);
    return Number.isNaN(n) ? v : n;
  },
  z.number().min(0, 'Amount cannot be negative.').optional()
);

export const createTripSchema = z.object({
  body: z
    .object({
      trip_type: z.enum(['COMPANY', 'MARKET']),
      vehicle_relationship: z.enum(['MARKET', 'OWN_FLEET']),
      party_id: z.string().uuid('Please select a valid party.'),
      vehicle_owner_id: optionalUuid,
      market_vehicle_id: optionalUuid,
      own_fleet_vehicle_id: optionalUuid,
      driver_name: optionalTrimmedString,
      driver_mobile: optionalTrimmedString,
      driver_mobile_number: optionalTrimmedString,
      vehicle_type: optionalTrimmedString,
      lr_number: optionalTrimmedString,
      invoice_number: optionalTrimmedString,
      loading_date: optionalTrimmedString,
      unloading_date: optionalTrimmedString,
      origin: optionalTrimmedString,
      destination: optionalTrimmedString,
      trip_date: z.string().trim().min(1, 'Trip date is required.'),
      destinations: z
        .array(
          z.object({
            origin: z.string().optional(),
            destination: z.string().optional(),
            from_location: z.string().optional(),
            to_location: z.string().optional(),
            distance_km: optionalNonNegativeNumber,
          })
        )
        .min(1, 'At least one origin and destination is required.'),
      freight_amount: nonNegativeAmount,
      detention_amount: nonNegativeAmount,
      tds_amount: nonNegativeAmount,
      owner_freight_amount: nonNegativeAmount,
      owner_detention_amount: nonNegativeAmount,
    })
    .superRefine((body, ctx) => {
      if (body.trip_type === 'MARKET' && body.vehicle_relationship === 'OWN_FLEET') {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['trip_type'],
          message: 'Own Fleet trips must have Trip Type set to Company.',
        });
      }
      if (body.vehicle_relationship === 'MARKET') {
        if (!body.vehicle_owner_id) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['vehicle_owner_id'],
            message: 'Vehicle Owner is required for a Market Vehicle trip.',
          });
        }
        if (!body.market_vehicle_id) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['market_vehicle_id'],
            message: 'Market Vehicle is required for a Market Vehicle trip.',
          });
        }
      } else if (!body.own_fleet_vehicle_id) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['own_fleet_vehicle_id'],
          message: 'Own Fleet Vehicle is required for an Own Fleet trip.',
        });
      }
    }),
});

export const updateCoreTripSchema = z.object({
  body: z.object({
    driver_name: optionalTrimmedString,
    driver_mobile_number: optionalTrimmedString,
    vehicle_type: optionalTrimmedString,
    lr_number: optionalTrimmedString,
    invoice_number: optionalTrimmedString,
    trip_date: z.preprocess(
      (v) => (typeof v === 'string' ? v.trim() : v),
      z.string().min(1, 'Trip date cannot be empty.').optional()
    ),
    loading_date: optionalTrimmedString,
    unloading_date: optionalTrimmedString,
    origin: optionalTrimmedString,
    destination: optionalTrimmedString,
    destinations: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          from_location: z.string().trim().min(1, 'From location is required.'),
          to_location: z.string().trim().min(1, 'To location is required.'),
          distance_km: optionalNonNegativeNumber,
        })
      )
      .min(1, 'At least one destination is required.')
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
    freight_amount: nonNegativeAmount,
    detention_amount: nonNegativeAmount,
    tds_amount: nonNegativeAmount,
    owner_freight_amount: nonNegativeAmount,
    owner_detention_amount: nonNegativeAmount,
    other_charges: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          side: z.enum(['PARTY', 'VEHICLE_OWNER']).optional(),
          charge_name: z.string().trim().min(1),
          amount: z.coerce.number().positive(),
          remark: z.string().nullable().optional(),
        })
      )
      .optional(),
    deductions: z.array(z.any()).optional(),
    unloading_charges: z.array(z.any()).optional(),
  }),
});

export const createIssueSchema = z.object({
  body: z.object({
    issue_type: z.enum(['SHORTAGE', 'DAMAGE', 'OTHER']),
    description: z.string().trim().min(1),
  }),
});
