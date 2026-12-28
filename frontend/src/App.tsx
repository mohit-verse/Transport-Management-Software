import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './contexts/AuthContext';
import { AppLayout } from './layouts/AppLayout';
import { AuthLayout } from './layouts/AuthLayout';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AppPreloader } from './components/AppPreloader';
import { useAuthStore, type UserRole } from './store/authStore';
import * as Pages from './pages/Placeholders';
import DashboardPage from './pages/Dashboard';

// Route-level code splitting keeps initial load fast while preloader runs
const TripsPage = lazy(() => import('./pages/Trips'));
const CreateTrip = lazy(() => import('./pages/CreateTrip'));
const EditTrip = lazy(() => import('./pages/EditTrip'));
const TripDetails = lazy(() => import('./pages/TripDetails'));
const MarketVehicles = lazy(() => import('./pages/MarketVehicles'));
const CreateMarketVehicle = lazy(() => import('./pages/CreateMarketVehicle'));
const EditMarketVehicle = lazy(() => import('./pages/EditMarketVehicle'));
const MarketVehicleDetail = lazy(() => import('./pages/MarketVehicleDetail'));
const Parties = lazy(() => import('./pages/Parties'));
const CreateParty = lazy(() => import('./pages/CreateParty'));
const EditParty = lazy(() => import('./pages/EditParty'));
const PartyDetail = lazy(() => import('./pages/PartyDetail'));
const VehicleOwners = lazy(() => import('./pages/VehicleOwners'));
const CreateVehicleOwner = lazy(() => import('./pages/CreateVehicleOwner'));
const EditVehicleOwner = lazy(() => import('./pages/EditVehicleOwner'));
const VehicleOwnerDetail = lazy(() => import('./pages/VehicleOwnerDetail'));
const OwnFleet = lazy(() => import('./pages/OwnFleet'));
const CreateOwnFleet = lazy(() => import('./pages/CreateOwnFleet'));
const EditOwnFleet = lazy(() => import('./pages/EditOwnFleet'));
const OwnFleetDetail = lazy(() => import('./pages/OwnFleetDetail'));
const Payments = lazy(() => import('./pages/Payments'));
const CreatePayment = lazy(() => import('./pages/CreatePayment'));
const EditPayment = lazy(() => import('./pages/EditPayment'));
const PaymentDetail = lazy(() => import('./pages/PaymentDetail'));
const Bills = lazy(() => import('./pages/Bills'));
const CreateBill = lazy(() => import('./pages/CreateBill'));
const BillDetail = lazy(() => import('./pages/BillDetail'));
const BillingSettings = lazy(() => import('./pages/BillingSettings'));
const BillDesigner = lazy(() => import('./pages/BillDesigner'));
const Reports = lazy(() => import('./pages/Reports').then((m) => ({ default: m.Reports })));
const Documents = lazy(() => import('./pages/Documents'));
const CloudSync = lazy(() => import('./pages/CloudSync'));
const UsersSettings = lazy(() => import('./pages/UsersSettings'));
const SystemSettings = lazy(() => import('./pages/SystemSettings'));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

const RouteFallback = () => (
  <div className="space-y-4 py-2 animate-fade-in" role="status" aria-label="Loading page">
    <div className="h-8 w-56 rounded-lg skeleton-shimmer" />
    <div className="h-24 w-full rounded-xl skeleton-shimmer" />
    <div className="h-64 w-full rounded-xl skeleton-shimmer" />
  </div>
);

const ProtectedRoute = ({ children, allowedRoles }: { children: React.ReactNode; allowedRoles: UserRole[] }) => {
  const user = useAuthStore((state) => state.user);
  if (!user || !allowedRoles.includes(user.role)) {
    return <Navigate to="/dashboard" replace />;
  }
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
};

function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <Router>
          <AuthProvider>
            <AppPreloader />
            <Routes>
              <Route element={<AuthLayout />}>
                <Route path="/login" element={<Pages.LoginPage />} />
              </Route>

              <Route element={<AppLayout />}>
                <Route path="/" element={<Navigate to="/dashboard" replace />} />
                <Route path="/dashboard" element={<DashboardPage />} />

                <Route path="/trips" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><TripsPage /></ProtectedRoute>} />
                <Route path="/trips/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreateTrip /></ProtectedRoute>} />
                <Route path="/trips/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><EditTrip /></ProtectedRoute>} />
                <Route path="/trips/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><TripDetails /></ProtectedRoute>} />

                <Route path="/parties" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><Parties /></ProtectedRoute>} />
                <Route path="/parties/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreateParty /></ProtectedRoute>} />
                <Route path="/parties/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><EditParty /></ProtectedRoute>} />
                <Route path="/parties/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><PartyDetail /></ProtectedRoute>} />

                <Route path="/vehicle-owners" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><VehicleOwners /></ProtectedRoute>} />
                <Route path="/vehicle-owners/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreateVehicleOwner /></ProtectedRoute>} />
                <Route path="/vehicle-owners/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><EditVehicleOwner /></ProtectedRoute>} />
                <Route path="/vehicle-owners/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><VehicleOwnerDetail /></ProtectedRoute>} />

                <Route path="/market-vehicles" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><MarketVehicles /></ProtectedRoute>} />
                <Route path="/market-vehicles/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreateMarketVehicle /></ProtectedRoute>} />
                <Route path="/market-vehicles/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><EditMarketVehicle /></ProtectedRoute>} />
                <Route path="/market-vehicles/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><MarketVehicleDetail /></ProtectedRoute>} />

                <Route path="/own-fleet" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><OwnFleet /></ProtectedRoute>} />
                <Route path="/own-fleet/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreateOwnFleet /></ProtectedRoute>} />
                <Route path="/own-fleet/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><EditOwnFleet /></ProtectedRoute>} />
                <Route path="/own-fleet/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><OwnFleetDetail /></ProtectedRoute>} />

                <Route path="/payments" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><Payments /></ProtectedRoute>} />
                <Route path="/payments/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreatePayment /></ProtectedRoute>} />
                <Route path="/payments/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><EditPayment /></ProtectedRoute>} />
                <Route path="/payments/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><PaymentDetail /></ProtectedRoute>} />

                <Route path="/bills" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><Bills /></ProtectedRoute>} />
                <Route path="/bills/new" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF']}><CreateBill /></ProtectedRoute>} />
                <Route path="/bills/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><BillDetail /></ProtectedRoute>} />

                <Route path="/reports" element={<ProtectedRoute allowedRoles={['OWNER', 'CA']}><Reports /></ProtectedRoute>} />
                <Route path="/documents" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><Documents /></ProtectedRoute>} />

                <Route path="/settings/billing" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><BillingSettings /></ProtectedRoute>} />
                <Route path="/settings/billing/templates/new" element={<ProtectedRoute allowedRoles={['OWNER']}><BillDesigner /></ProtectedRoute>} />
                <Route path="/settings/billing/templates/:id/edit" element={<ProtectedRoute allowedRoles={['OWNER']}><BillDesigner /></ProtectedRoute>} />
                <Route path="/settings/billing/templates/:id" element={<ProtectedRoute allowedRoles={['OWNER', 'STAFF', 'CA']}><BillDesigner /></ProtectedRoute>} />
                <Route path="/settings/users" element={<ProtectedRoute allowedRoles={['OWNER']}><UsersSettings /></ProtectedRoute>} />
                <Route path="/settings/sync" element={<ProtectedRoute allowedRoles={['OWNER']}><CloudSync /></ProtectedRoute>} />
                <Route path="/settings/system" element={<ProtectedRoute allowedRoles={['OWNER']}><SystemSettings /></ProtectedRoute>} />
              </Route>
            </Routes>
          </AuthProvider>
        </Router>
      </QueryClientProvider>
    </ErrorBoundary>
  );
}

export default App;
