import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyAssetsPage } from './pages/MyAssetsPage';
import { AssetsListPage } from './pages/AssetsListPage';
import { AssetCreatePage } from './pages/AssetCreatePage';
import { AssetDetailPage } from './pages/AssetDetailPage';

import { AllocationsPage } from './pages/operations/AllocationsPage';
import { TransfersPage } from './pages/operations/TransfersPage';
import { ReturnsPage } from './pages/operations/ReturnsPage';
import { MaintenancesPage } from './pages/operations/MaintenancesPage';
import { DisposalsPage } from './pages/operations/DisposalsPage';
import { LostReportsPage } from './pages/operations/LostReportsPage';

import { DepreciationsPage } from './pages/accounting/DepreciationsPage';
import { AdjustmentsPage } from './pages/accounting/AdjustmentsPage';

import { StocktakesListPage } from './pages/stocktake/StocktakesListPage';
import { StocktakeDetailPage } from './pages/stocktake/StocktakeDetailPage';

import { ReportsPage } from './pages/ReportsPage';
import { DepartmentsAdminPage } from './pages/admin/DepartmentsAdminPage';
import { CategoriesAdminPage } from './pages/admin/CategoriesAdminPage';
import { UsersAdminPage } from './pages/admin/UsersAdminPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 15_000,
    },
  },
});

const HomeRedirect: React.FC = () => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated || !user) return <Navigate to="/" replace />;
  return <Navigate to={user.role === 'EMPLOYEE' ? '/my-assets' : '/dashboard'} replace />;
};

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || 'unconfigured-google-client-id';

export function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage initialMode="login" />} />
              <Route path="/register" element={<LoginPage initialMode="register" />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route
                  path="/dashboard"
                  element={
                    <ProtectedRoute allowedRoles={['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <DashboardPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/my-assets"
                  element={
                    <ProtectedRoute allowedRoles={['EMPLOYEE', 'DEPT_MANAGER', 'ASSET_MANAGER']}>
                      <MyAssetsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Assets */}
                <Route
                  path="/assets"
                  element={
                    <ProtectedRoute allowedRoles={['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <AssetsListPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/assets/new"
                  element={
                    <ProtectedRoute allowedRoles={['ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <AssetCreatePage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/assets/:id" element={<AssetDetailPage />} />

                {/* Operations */}
                <Route path="/operations/allocations" element={<AllocationsPage />} />
                <Route path="/operations/transfers" element={<TransfersPage />} />
                <Route path="/operations/returns" element={<ReturnsPage />} />
                <Route path="/operations/maintenances" element={<MaintenancesPage />} />
                <Route
                  path="/operations/disposals"
                  element={
                    <ProtectedRoute allowedRoles={['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <DisposalsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="/operations/lost-reports" element={<LostReportsPage />} />

                {/* Accounting */}
                <Route
                  path="/accounting/depreciations"
                  element={
                    <ProtectedRoute allowedRoles={['ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <DepreciationsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/accounting/adjustments"
                  element={
                    <ProtectedRoute allowedRoles={['ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <AdjustmentsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Stocktakes */}
                <Route
                  path="/stocktakes"
                  element={
                    <ProtectedRoute allowedRoles={['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <StocktakesListPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/stocktakes/:id"
                  element={
                    <ProtectedRoute allowedRoles={['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <StocktakeDetailPage />
                    </ProtectedRoute>
                  }
                />

                {/* Reports */}
                <Route
                  path="/reports"
                  element={
                    <ProtectedRoute allowedRoles={['DEPT_MANAGER', 'ASSET_MANAGER', 'SYSTEM_ADMIN']}>
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />

                {/* Admin */}
                <Route
                  path="/admin/departments"
                  element={
                    <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                      <DepartmentsAdminPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/categories"
                  element={
                    <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                      <CategoriesAdminPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="/admin/users"
                  element={
                    <ProtectedRoute allowedRoles={['SYSTEM_ADMIN']}>
                      <UsersAdminPage />
                    </ProtectedRoute>
                  }
                />
              </Route>

              <Route path="*" element={<HomeRedirect />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
    </GoogleOAuthProvider>
  );
}

export default App;
