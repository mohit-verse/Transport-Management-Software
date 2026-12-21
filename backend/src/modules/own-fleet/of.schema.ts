import { z } from 'zod';

export const createOfSchema = z.object({
  body: z.object({
    vehicle_number: z.string().trim().min(1, 'Vehicle number is required'),
    vehicle_type: z.string().nullable().optional(),
    capacity_tonnage: z.number().nullable().optional(),
    purchase_date: z.string().nullable().optional(),
    maintenance_notes: z.string().nullable().optional(),
  }),
});

export const updateOfSchema = z.object({
  body: z.object({
    vehicle_number: z.string().trim().min(1).optional(),
    vehicle_type: z.string().nullable().optional(),
    capacity_tonnage: z.number().nullable().optional(),
    purchase_date: z.string().nullable().optional(),
    maintenance_notes: z.string().nullable().optional(),
  }),
});
