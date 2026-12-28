import { z } from 'zod';

export const MARKET_VEHICLE_DOC_TYPES = ['POD', 'BILL'] as const;
export const OWN_FLEET_DOC_TYPES = [
  'PURCHASE_DOCUMENT',
  'RC',
  'INSURANCE',
  'PUC',
  'FITNESS',
  'PERMIT',
  'TAX_RECEIPT',
  'OTHER',
] as const;
export const OWN_FLEET_EXPIRY_REQUIRED_TYPES = [
  'RC',
  'INSURANCE',
  'PUC',
  'FITNESS',
  'PERMIT',
] as const;

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const safeFileName = z.string()
  .min(1, 'File name is required')
  .max(255, 'File name must not exceed 255 characters')
  .refine(
    (name) => !name.includes('..') && !name.includes('/') && !name.includes('\\') && !name.includes('\0'),
    'File name must not contain path traversal sequences or null bytes'
  )
  .refine(
    (name) => {
      const parts = name.split('.');
      if (parts.length < 2) return false;
      const ext = parts.pop()?.toLowerCase();
      return ['pdf', 'jpg', 'jpeg', 'png', 'webp'].includes(ext || '');
    },
    'File extension must be one of: pdf, jpg, jpeg, png, webp'
  );

const allowedMimeType = z.enum([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/jpg',
  'image/webp'
]);

const safeFileSize = z.number().int().positive().max(MAX_FILE_SIZE_BYTES, 'File size must not exceed 10MB (10,485,760 bytes)');

// Base64 of 10MB is ~13.98M chars
const safeBase64 = z.string().min(1).max(Math.ceil(MAX_FILE_SIZE_BYTES * 1.4), 'Encoded file exceeds 10MB limit');

const validIsoDate = (val: string | null | undefined): boolean => {
  if (!val) return false;
  return /^\d{4}-\d{2}-\d{2}/.test(val.trim()) && !Number.isNaN(Date.parse(val));
};

export const uploadPODSchema = z.object({
  body: z.object({
    trip_id: z.string().uuid(),
    courier_docket_number: z.string().optional(),
    file_name: safeFileName.optional(),
    mime_type: allowedMimeType.optional(),
    file_size_bytes: safeFileSize.optional(),
    file_content_base64: safeBase64.optional()
  })
});

export const uploadOwnFleetDocSchema = z.object({
  body: z.object({
    vehicle_id: z.string().uuid(),
    document_type: z.string().min(1),
    expiry_date: z.string().optional().nullable(),
    file_name: safeFileName.optional(),
    mime_type: allowedMimeType.optional(),
    file_size_bytes: safeFileSize.optional(),
    file_content_base64: safeBase64.optional()
  }).superRefine((data, ctx) => {
    const docType = data.document_type.trim().toUpperCase();
    if (!(OWN_FLEET_DOC_TYPES as readonly string[]).includes(docType)) {
      ctx.addIssue({
        code: 'custom',
        path: ['document_type'],
        message: `Own Fleet document type must be one of: ${OWN_FLEET_DOC_TYPES.join(', ')}`
      });
      return;
    }
    if ((OWN_FLEET_EXPIRY_REQUIRED_TYPES as readonly string[]).includes(docType) && !validIsoDate(data.expiry_date)) {
      ctx.addIssue({
        code: 'custom',
        path: ['expiry_date'],
        message: `Expiry date is mandatory for Own Fleet ${docType} documents.`
      });
    }
  })
});

export const uploadPaymentDocSchema = z.object({
  body: z.object({
    payment_id: z.string().uuid(),
    document_type: z.string().min(1).default('PAYMENT_RECEIPT'),
    file_name: safeFileName.optional(),
    mime_type: allowedMimeType.optional(),
    file_size_bytes: safeFileSize.optional(),
    file_content_base64: safeBase64.optional()
  })
});

export const uploadDocumentSchema = z.object({
  body: z.object({
    entity_type: z.enum(['TRIP', 'OWN_FLEET_VEHICLE', 'PAYMENT', 'BILL', 'PARTY', 'VEHICLE_OWNER', 'MARKET_VEHICLE']),
    entity_id: z.string().uuid(),
    document_type: z.string().min(1),
    expiry_date: z.string().optional().nullable(),
    file_name: safeFileName.optional(),
    mime_type: allowedMimeType.optional(),
    file_size_bytes: safeFileSize.optional(),
    file_content_base64: safeBase64.optional()
  }).superRefine((data, ctx) => {
    const docType = data.document_type.trim().toUpperCase();
    const hasExpiry = Boolean(data.expiry_date && String(data.expiry_date).trim() !== '');

    if (data.entity_type === 'MARKET_VEHICLE') {
      if (!(MARKET_VEHICLE_DOC_TYPES as readonly string[]).includes(docType)) {
        ctx.addIssue({
          code: 'custom',
          path: ['document_type'],
          message: 'Market Vehicles only allow POD or BILL documents.'
        });
      }
      if (hasExpiry) {
        ctx.addIssue({
          code: 'custom',
          path: ['expiry_date'],
          message: 'Market Vehicle documents must not have an expiration date.'
        });
      }
    }

    if (data.entity_type === 'OWN_FLEET_VEHICLE') {
      if (!(OWN_FLEET_DOC_TYPES as readonly string[]).includes(docType)) {
        ctx.addIssue({
          code: 'custom',
          path: ['document_type'],
          message: `Own Fleet document type must be one of: ${OWN_FLEET_DOC_TYPES.join(', ')}`
        });
      } else if ((OWN_FLEET_EXPIRY_REQUIRED_TYPES as readonly string[]).includes(docType) && !validIsoDate(data.expiry_date)) {
        ctx.addIssue({
          code: 'custom',
          path: ['expiry_date'],
          message: `Expiry date is mandatory for Own Fleet ${docType} documents.`
        });
      }
    }
  })
});

export const replaceDocumentSchema = z.object({
  body: z.object({
    document_type: z.string().min(1).optional(),
    expiry_date: z.string().optional().nullable(),
    reason: z.string().min(3).optional(),
    file_name: safeFileName.optional(),
    mime_type: allowedMimeType.optional(),
    file_size_bytes: safeFileSize.optional(),
    file_content_base64: safeBase64.optional()
  })
});

export const deleteDocumentSchema = z.object({
  body: z.object({
    reason: z.string().min(3).optional()
  }).optional()
});

export const listDocumentsQuerySchema = z.object({
  query: z.object({
    entity_type: z.string().optional(),
    entity_id: z.string().optional(),
    trip_id: z.string().optional(),
    document_type: z.string().optional(),
    expiry_status: z.enum(['ALL', 'EXPIRED', 'EXPIRING_SOON', 'ACTIVE']).optional(),
    search: z.string().optional(),
    q: z.string().optional()
  }).optional()
});
