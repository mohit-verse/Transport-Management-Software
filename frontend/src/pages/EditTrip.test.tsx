import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import EditTrip from './EditTrip';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    patch: vi.fn(),
  },
  getParties: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getMarketVehicles: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getOwnFleetVehicles: vi.fn().mockResolvedValue({ success: true, data: [] }),
  getVehicleOwners: vi.fn().mockResolvedValue({ success: true, data: [] }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual as any,
    useParams: () => ({ id: 'trip-123' }),
  };
});

describe('EditTrip', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
  });

  it('loads nested financials and multi-stop destinations without wiping IDs, distances, or owner payables', async () => {
    (api.get as any).mockImplementation((url: string) => {
      if (url.includes('/api/trips/trip-123')) {
        return Promise.resolve({
          data: {
            data: {
              id: 'trip-123',
              trip_number: 'TRP-001',
              trip_type: 'MARKET',
              vehicle_relationship: 'MARKET',
              party_id: 'party-1',
              party: { id: 'party-1', name: 'Acme Logistics' },
              vehicle_owner_id: 'owner-1',
              vehicle_owner: { id: 'owner-1', owner_name: 'Ramesh Sharma' },
              market_vehicle_id: 'mv-1',
              market_vehicle: { id: 'mv-1', vehicle_number: 'RJ14GA1111' },
              origin: 'Mumbai',
              destination: 'Delhi',
              trip_date: '2026-12-20',
              destinations: [
                { id: 'dest-1', from_location: 'Mumbai', to_location: 'Pune', distance_km: 150 },
                { id: 'dest-2', from_location: 'Pune', to_location: 'Delhi', distance_km: 1400 },
              ],
              financials: {
                party: { freight_amount: '5000.00', detention_amount: '500.00', tds_amount: '100.00', receivable_amount: '5400.00' },
                vehicle_owner: { freight_amount: '4200.00', detention_amount: '200.00', payable_amount: '4400.00' },
                other_charges: [],
                deductions: [],
                unloading_charges: [],
              }
            }
          }
        });
      }
      return Promise.resolve({ data: { data: [] } });
    });

    (api.patch as any).mockResolvedValue({ data: { success: true } });

    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <EditTrip />
        </BrowserRouter>
      </QueryClientProvider>
    );

    // Wait for form with first leg origin/destination (NOT last stop "Delhi" duplicated in primary destination!)
    await waitFor(() => {
      expect(screen.getByLabelText(/Primary Origin/i)).toHaveValue('Mumbai');
    });
    expect(screen.getByLabelText(/Primary Destination/i)).toHaveValue('Pune');
    expect(screen.getByPlaceholderText(/Destination stop #2/i)).toHaveValue('Delhi');

    // Structural fields are disabled
    expect(screen.getByLabelText('Trip Type')).toBeDisabled();

    // Nested financials pre-populated accurately (no silent reset to 0!)
    expect(screen.getByLabelText(/^Freight Amount/i)).toHaveValue(5000);
    expect(screen.getByLabelText(/^Detention Amount/i)).toHaveValue(500);
    expect(screen.getByLabelText(/^TDS Amount/i)).toHaveValue(100);
    expect(screen.getByLabelText(/Owner Freight Amount/i)).toHaveValue(4200);
    expect(screen.getByLabelText(/Owner Detention Amount/i)).toHaveValue(200);

    // Modify stop 1 destination & freight amounts
    fireEvent.change(screen.getByLabelText(/Primary Destination/i), { target: { value: 'Nashik' } });
    fireEvent.change(screen.getByLabelText(/^Freight Amount/i), { target: { value: '6000' } });
    fireEvent.change(screen.getByLabelText(/Owner Freight Amount/i), { target: { value: '4800' } });

    fireEvent.click(screen.getByRole('button', { name: /Save Trip/i }));

    await waitFor(() => {
      expect(api.patch).toHaveBeenCalledWith(
        '/api/trips/trip-123',
        expect.objectContaining({
          origin: 'Mumbai',
          destination: 'Delhi',
          destinations: [
            { id: 'dest-1', from_location: 'Mumbai', to_location: 'Nashik', distance_km: 150 },
            { id: 'dest-2', from_location: 'Nashik', to_location: 'Delhi', distance_km: 1400 },
          ],
        })
      );
      expect(api.patch).toHaveBeenCalledWith(
        '/api/trips/trip-123/financials',
        expect.objectContaining({
          freight_amount: 6000,
          detention_amount: 500,
          tds_amount: 100,
          owner_freight_amount: 4800,
          owner_detention_amount: 200,
        })
      );
    });
  });
});
