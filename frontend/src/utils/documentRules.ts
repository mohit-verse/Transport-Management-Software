export interface DocumentTypeOption {
  value: string;
  label: string;
  requiresExpiry?: boolean;
}

export const MARKET_VEHICLE_DOC_OPTIONS: DocumentTypeOption[] = [
  { value: 'POD', label: 'POD (Proof of Delivery)', requiresExpiry: false },
  { value: 'BILL', label: 'Bill', requiresExpiry: false },
];

export const OWN_FLEET_DOC_OPTIONS: DocumentTypeOption[] = [
  { value: 'PURCHASE_DOCUMENT', label: 'Purchase Document', requiresExpiry: false },
  { value: 'RC', label: 'RC (Registration Certificate)', requiresExpiry: true },
  { value: 'INSURANCE', label: 'Insurance', requiresExpiry: true },
  { value: 'PUC', label: 'PUC (Pollution Certificate)', requiresExpiry: true },
  { value: 'FITNESS', label: 'Fitness Certificate', requiresExpiry: true },
  { value: 'PERMIT', label: 'Permit', requiresExpiry: true },
  { value: 'TAX_RECEIPT', label: 'Tax Receipt', requiresExpiry: false },
  { value: 'OTHER', label: 'Other', requiresExpiry: false },
];

export const OWN_FLEET_EXPIRY_REQUIRED = new Set<string>(
  OWN_FLEET_DOC_OPTIONS.filter((o) => o.requiresExpiry).map((o) => o.value)
);

export const GENERIC_DOC_OPTIONS: DocumentTypeOption[] = [
  { value: 'POD', label: 'POD' },
  { value: 'BILL', label: 'Bill' },
  { value: 'BILL_PDF', label: 'Bill PDF' },
  { value: 'PAYMENT_RECEIPT', label: 'Payment Receipt' },
  { value: 'COURIER_ENVELOPE', label: 'Courier Envelope' },
  { value: 'LR_COPY', label: 'LR Copy' },
  { value: 'PURCHASE_DOCUMENT', label: 'Purchase Document' },
  { value: 'RC', label: 'RC' },
  { value: 'INSURANCE', label: 'Insurance' },
  { value: 'PUC', label: 'PUC' },
  { value: 'FITNESS', label: 'Fitness' },
  { value: 'PERMIT', label: 'Permit' },
  { value: 'TAX_RECEIPT', label: 'Tax Receipt' },
  { value: 'OTHER', label: 'Other' },
];

export function getDocumentOptionsForEntity(entityType: string): DocumentTypeOption[] {
  const upper = entityType.toUpperCase();
  if (upper === 'MARKET_VEHICLE') return MARKET_VEHICLE_DOC_OPTIONS;
  if (upper === 'OWN_FLEET_VEHICLE' || upper === 'OWN_FLEET') return OWN_FLEET_DOC_OPTIONS;
  return GENERIC_DOC_OPTIONS;
}

export function isExpiryDisallowed(entityType?: string | null): boolean {
  return Boolean(entityType && entityType.toUpperCase() === 'MARKET_VEHICLE');
}

export function isExpiryRequired(entityType?: string | null, documentType?: string | null): boolean {
  if (!entityType || !documentType) return false;
  const upperEntity = entityType.toUpperCase();
  if (upperEntity !== 'OWN_FLEET_VEHICLE' && upperEntity !== 'OWN_FLEET') return false;
  return OWN_FLEET_EXPIRY_REQUIRED.has(documentType.toUpperCase());
}

export function formatDocTypeLabel(docType: string): string {
  const upper = String(docType || '').toUpperCase();
  const match =
    OWN_FLEET_DOC_OPTIONS.find((o) => o.value === upper) ||
    MARKET_VEHICLE_DOC_OPTIONS.find((o) => o.value === upper) ||
    GENERIC_DOC_OPTIONS.find((o) => o.value === upper);
  return match ? match.label : docType.replace(/_/g, ' ');
}
