import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PartyDetail from './PartyDetail';
import * as api from '../services/api';

vi.mock('../services/api');
vi.mock('../store/authStore', () => ({
  useAuthStore: vi.fn(() => ({ role: 'OWNER' }))
}));

const renderWithProviders = (component: React.ReactNode) => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false }
    }
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={['/parties/1']}>
        <Routes>
          <Route path="/parties/:id" element={component} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
};

describe('PartyDetail Page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders canonical financialPosition, creditPosition, and Credit Ledger correctly', async () => {
    vi.mocked(api.getParty).mockResolvedValue({
      success: true,
      data: {
        id: '1',
        name: 'ABC Corp',
        party_type: 'COMPANY',
        primary_mobile: '1234567890',
        tds_applicable: true,
        is_tds_applicable: true,
        created_at: '2023-01-01',
        updated_at: '2023-01-01'
      } as any
    });

    vi.mocked(api.getPartyFinancials).mockResolvedValue({
      success: true,
      data: {
        financialPosition: {
          totalReceivable: 10000,
          amountReceived: 14000,
          tds: 200,
          deductions: 0,
          outstanding: 0,
        },
        creditPosition: {
          creditGenerated: 5000,
          creditUtilized: 1000,
          creditRemaining: 4000,
          currentCredit: 4000,
        },
        tdsInformation: {
          totalTdsDeducted: 200,
        },
      }
    });

    vi.mocked(api.getPartyAvailableCredits).mockResolvedValue({
      success: true,
      data: [
        {
          credit_allocation_id: 'alloc-1',
          payment_id: 'pay-1',
          payment_id_code: 'PAY-2026-0099',
          party_id: '123',
          payment_date: '2026-12-20',
          generated_amount: '5000.00',
          utilized_amount: '1000.00',
          remaining_amount: '4000.00',
          created_at: '2026-12-20T10:00:00Z',
        }
      ],
    });

    vi.mocked(api.getPartyTrips).mockResolvedValue({ success: true, data: [] });
    vi.mocked(api.getPartyBills).mockResolvedValue({ success: true, data: [] });
    vi.mocked(api.getPartyPayments).mockResolvedValue({
      success: true,
      data: [
        {
          id: 'pay-1',
          payment_id: 'PAY-2026-0099',
          payment_date: '2026-12-20',
          payment_mode: 'UPI',
          payment_status: 'ACTIVE',
          amount: 5000,
          credit_generated: 5000,
          allocated_amount: 0,
        }
      ],
    });

    renderWithProviders(<PartyDetail />);

    expect(await screen.findByRole('heading', { name: 'ABC Corp' })).toBeInTheDocument();
    expect(screen.getByText('Master Information')).toBeInTheDocument();
    expect(screen.getByText('Financial Position')).toBeInTheDocument();
    expect(screen.getByText('Credit Ledger')).toBeInTheDocument();
    expect(screen.getByText('TDS Information')).toBeInTheDocument();
    expect(screen.getAllByText('₹4,000').length).toBeGreaterThan(0);
    expect(screen.getAllByText('PAY-2026-0099').length).toBeGreaterThan(0);
    expect(screen.getAllByText('₹5,000', { selector: '.sr-only' }).length).toBeGreaterThan(0);
  });
});
