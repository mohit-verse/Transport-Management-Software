import React from 'react';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import OwnFleetDetail from './OwnFleetDetail';
import * as api from '../services/api';
import { useAuthStore } from '../store/authStore';

vi.mock('../services/api');

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/own-fleet/1']}>
        <Routes>
          <Route path="/own-fleet/:id" element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('OwnFleetDetail', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    queryClient.clear();
    useAuthStore.setState({
      user: { id: '1', name: 'Test', email: 'test@example.com', role: 'OWNER' },
    });
  });

  it('renders vehicle details, trips, expense details, and active payment allocations', async () => {
    vi.mocked(api.getOwnFleetVehicle).mockResolvedValue({
      success: true,
      data: {
        id: '1',
        vehicle_number: 'RJ14TE1234',
        vehicle_type: '32 ft MXL',
        purchase_date: '2022-01-01',
        status: 'AVAILABLE',
        created_at: '2022-01-01',
        updated_at: '2022-01-01',
      },
    });
    vi.mocked(api.getOwnFleetTrips).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'trip-1',
          trip_number: 'TRP-2026-001',
          trip_date: '2026-12-10',
          origin: 'Jaipur',
          destination: 'Mumbai',
          status: 'COMPLETED',
        },
      ],
    });
    vi.mocked(api.getOwnFleetExpenses).mockResolvedValue({
      success: true,
      data: {
        expenses: [
          {
            id: 'exp-1',
            trip_id: 'trip-1',
            trip_number: 'TRP-2026-001',
            expense_category: 'DIESEL',
            expense_date: '2026-12-10',
            amount: '4500.00',
            charge_name: 'Highway Diesel',
            created_at: '2026-12-10',
          },
        ],
        paymentAllocations: [
          {
            id: 'pa-1',
            payment_id: 'pay-uuid-1',
            payment_code: 'PAY-2026-009',
            own_fleet_expense_detail_id: 'exp-1',
            allocation_type: 'OWN_FLEET_EXPENSE',
            allocation_amount: '4500.00',
            allocation_status: 'ACTIVE',
            payment_date: '2026-12-11',
            payment_mode: 'UPI',
            payment_status: 'ACTIVE',
            total_payment_amount: '4500.00',
            expense_category: 'DIESEL',
            trip_id: 'trip-1',
            trip_number: 'TRP-2026-001',
          },
        ],
      },
    });
    vi.mocked(api.getDocuments).mockResolvedValue({ success: true, data: [] });

    renderWithProviders(<OwnFleetDetail />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'RJ14TE1234' })).toBeInTheDocument();
      expect(screen.getByText('32 ft MXL')).toBeInTheDocument();
      expect(screen.getByText('AVAILABLE')).toBeInTheDocument();
      expect(screen.queryByText(/Capacity:/i)).not.toBeInTheDocument();
      expect(screen.getByText('Jaipur → Mumbai')).toBeInTheDocument();
      expect(screen.getByText('Highway Diesel')).toBeInTheDocument();
      expect(screen.getByText('PAY-2026-009')).toBeInTheDocument();
      expect(screen.getByText('UPI')).toBeInTheDocument();
    });
  });

  it('sends is_maintenance: false when clicking Mark as Available on an UNDER_MAINTENANCE vehicle', async () => {
    vi.mocked(api.getOwnFleetVehicle).mockResolvedValue({
      success: true,
      data: {
        id: '1',
        vehicle_number: 'RJ14TE1234',
        status: 'UNDER_MAINTENANCE',
        created_at: '2022-01-01',
        updated_at: '2022-01-01',
      },
    });
    vi.mocked(api.getOwnFleetTrips).mockResolvedValue({ success: true, data: [] });
    vi.mocked(api.getOwnFleetExpenses).mockResolvedValue({
      success: true,
      data: { expenses: [], paymentAllocations: [] },
    });
    vi.mocked(api.getDocuments).mockResolvedValue({ success: true, data: [] });
    vi.mocked(api.setOwnFleetMaintenance).mockResolvedValue({
      success: true,
      data: {
        id: '1',
        vehicle_number: 'RJ14TE1234',
        status: 'AVAILABLE',
        created_at: '2022-01-01',
        updated_at: '2022-01-02',
      },
    });

    renderWithProviders(<OwnFleetDetail />);

    const btn = await screen.findByRole('button', { name: /Mark as Available/i });
    expect(screen.getByText('UNDER MAINTENANCE')).toBeInTheDocument();
    fireEvent.click(btn);

    await waitFor(() => {
      expect(api.setOwnFleetMaintenance).toHaveBeenCalledWith('1', { is_maintenance: false });
    });
  });

  it('hides state change buttons for SOLD_REMOVED vehicles', async () => {
    vi.mocked(api.getOwnFleetVehicle).mockResolvedValue({
      success: true,
      data: {
        id: '1',
        vehicle_number: 'RJ14TE1234',
        status: 'SOLD_REMOVED',
        created_at: '2022-01-01',
        updated_at: '2022-01-01',
      },
    });
    vi.mocked(api.getOwnFleetTrips).mockResolvedValue({ success: true, data: [] });
    vi.mocked(api.getOwnFleetExpenses).mockResolvedValue({
      success: true,
      data: { expenses: [], paymentAllocations: [] },
    });
    vi.mocked(api.getDocuments).mockResolvedValue({ success: true, data: [] });

    renderWithProviders(<OwnFleetDetail />);

    await screen.findByText('SOLD / REMOVED');
    expect(screen.queryByRole('button', { name: /Mark as Maintenance/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark as Sold/i })).not.toBeInTheDocument();
  });
});
