import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import CreateTrip from './CreateTrip';
import api from '../services/api';

vi.mock('../services/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
  }
}));

describe('CreateTrip', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } }
    });
    (api.get as any).mockImplementation((url: string) => {
      if (url === '/api/parties') {
        return Promise.resolve({ data: { data: [{ id: 'party-1', name: 'Acme Logistics', party_type: 'MARKET_PARTY', primary_mobile: '9876543210' }] } });
      }
      if (url === '/api/vehicle-owners') {
        return Promise.resolve({ data: { data: [{ id: 'owner-1', name: 'Ramesh Sharma', mobile_number: '9988776655' }] } });
      }
      if (url === '/api/market-vehicles') {
        return Promise.resolve({ data: { data: [{ id: 'mv-1', vehicle_number: 'RJ14GA1111', vehicle_owner_id: 'owner-1', owner_name: 'Ramesh Sharma' }] } });
      }
      return Promise.resolve({ data: { data: [] } });
    });
  });

  it('renders quick-search comboboxes, inline + destination button, and submits cleanly', async () => {
    (api.post as any).mockResolvedValueOnce({ data: { data: { id: 'new-trip-id' } } });

    render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <CreateTrip />
        </BrowserRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('heading', { name: 'New Trip' })).toBeInTheDocument();

    // Quick-search Party combobox
    const partyInput = screen.getByLabelText(/Party \/ Company/i);
    fireEvent.focus(partyInput);
    fireEvent.change(partyInput, { target: { value: 'Acme' } });
    await screen.findByText('Acme');
    fireEvent.keyDown(partyInput, { key: 'Enter' });

    // Quick-search Vehicle Owner
    const ownerInput = screen.getByLabelText(/Vehicle Owner/i);
    fireEvent.focus(ownerInput);
    fireEvent.change(ownerInput, { target: { value: 'Ramesh' } });
    await screen.findByText('Ramesh');
    fireEvent.keyDown(ownerInput, { key: 'Enter' });

    // Quick-search Market Vehicle
    const mvInput = screen.getByLabelText(/Market Vehicle/i);
    fireEvent.focus(mvInput);
    fireEvent.change(mvInput, { target: { value: 'RJ14' } });
    await screen.findByText('RJ14');
    fireEvent.keyDown(mvInput, { key: 'Enter' });

    // Origin, Destination + inline multi-point + Add destination button
    fireEvent.change(screen.getByLabelText(/Primary Origin/i), { target: { value: 'Jaipur' } });
    fireEvent.change(screen.getByLabelText(/Primary Destination/i), { target: { value: 'Delhi' } });
    fireEvent.click(screen.getByRole('button', { name: /Add destination/i }));
    fireEvent.change(screen.getByPlaceholderText(/Destination stop #2/i), { target: { value: 'Noida' } });

    fireEvent.submit(screen.getByRole('button', { name: /Save Trip/i }).closest('form') as HTMLFormElement);

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/api/trips',
        expect.objectContaining({
          party_id: 'party-1',
          vehicle_owner_id: 'owner-1',
          market_vehicle_id: 'mv-1',
          destinations: [
            { origin: 'Jaipur', destination: 'Delhi' },
            { origin: 'Delhi', destination: 'Noida' },
          ],
        })
      );
    });
  });
});
