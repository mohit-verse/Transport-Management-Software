import type { QueryClient } from '@tanstack/react-query';

interface FinancialSyncTargets {
  paymentId?: string;
  partyId?: string;
  vehicleOwnerId?: string;
  billId?: string;
  tripId?: string;
}

/**
 * Keeps all financial views synchronized from the Payment Module single source of truth
 * whenever a payment is created, edited, reallocated, or reversed.
 */
export async function invalidateFinancialQueries(
  queryClient: QueryClient,
  targets: FinancialSyncTargets = {}
) {
  const keys: unknown[][] = [
    ['payments'],
    ['parties'],
    ['party-financials'],
    ['party-credits'],
    ['party-payments'],
    ['party-bills'],
    ['party-trips'],
    ['vehicleOwners'],
    ['vehicle-owners'],
    ['bills'],
    ['trips'],
    ['dashboard'],
    ['report-summary'],
    ['report-pnl'],
    ['report-incoming'],
    ['report-outgoing'],
    ['report-modes'],
    ['report-credits'],
    ['report-tds'],
    ['report-bill-recon'],
    ['party-available-credits'],
  ];

  if (targets.paymentId) keys.push(['payment', targets.paymentId]);
  if (targets.partyId) {
    keys.push(['party', targets.partyId]);
    keys.push(['party-financials', targets.partyId]);
    keys.push(['party-credits', targets.partyId]);
    keys.push(['party-payments', targets.partyId]);
    keys.push(['party-bills', targets.partyId]);
    keys.push(['party-trips', targets.partyId]);
  }
  if (targets.vehicleOwnerId) keys.push(['vehicle-owner', targets.vehicleOwnerId]);
  if (targets.billId) keys.push(['bill', targets.billId]);
  if (targets.tripId) keys.push(['trip', targets.tripId]);

  await Promise.all(keys.map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}
