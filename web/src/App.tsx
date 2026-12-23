import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { isSupabaseConfigured } from './services/supabase'
import { ProtectedRoute } from './components/ProtectedRoute'
import { PublicLayout } from './layouts/PublicLayout'
import { DashboardLayout } from './layouts/DashboardLayout'
import { AboutPage, HomePage } from './pages/public/InfoPages'
import { MarketplacePage, ProductDetailsPage } from './pages/public/MarketplacePages'
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from './pages/public/AuthPages'
import { OwnerDashboard } from './pages/owner/OwnerDashboard'
import { PetsPage } from './pages/owner/PetsPage'
import {
  CartPage,
  OwnerOrdersPage,
  ProfilePage,
  RecommendationsPage,
} from './pages/owner/OwnerStorePages'
import {
  VendorDashboard,
  VendorOrdersPage,
  VendorProductsPage,
  VendorProfilePage,
} from './pages/vendor/VendorPages'
import {
  AdminCategoriesPage,
  AdminDashboard,
  AdminOrdersPage,
  AdminProductsPage,
  AdminUsersPage,
  AdminVendorsPage,
} from './pages/admin/AdminPages'

import { Services, Applications } from './pages/Services'
import { Boarding } from './pages/Boarding'
import Research from './pages/Research'
import { Care } from './pages/Care'
import { Community, Visits } from './pages/Network'
import { Scanner } from './pages/Scanner'
import { Operations } from './pages/Operations'
function PageNavigation() {
  const { pathname } = useLocation()
  const navigation = useNavigationType()
  useEffect(() => {
    if (navigation !== 'POP') window.scrollTo(0, 0)
    const segment = pathname.split('/').filter(Boolean).pop()
    const name = pathname.startsWith('/marketplace/') ? 'Product details' : segment?.replace(/-/g, ' ')
    document.title = name
      ? name[0].toUpperCase() + name.slice(1) + ' · Petopia'
      : 'Petopia · Cat & dog nutrition'
  }, [pathname, navigation])
  return null
}

export function App() {
  if (!isSupabaseConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
          <h1 className="text-lg font-bold text-slate-900">Supabase Configuration Missing</h1>
          <p className="mt-2 text-sm text-slate-600">
            Please set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in{' '}
            <code>web/.env</code> and restart the dev server.
          </p>
        </div>
      </div>
    )
  }

  return (
    <BrowserRouter>
      <PageNavigation />
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* Public routes */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/research" element={<Research />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/marketplace/:id" element={<ProductDetailsPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
            </Route>

            {/* Pet Owner dashboard */}
            <Route
              path="/owner"
              element={
                <ProtectedRoute allowedRoles={['owner', 'admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="visits" element={<Visits />} />
              <Route path="community" element={<Community />} />
              <Route path="stays" element={<Boarding />} />
              <Route path="care" element={<Care />} />
              <Route path="scan" element={<Scanner />} />
              <Route index element={<OwnerDashboard />} />
              <Route path="pets" element={<PetsPage />} />
              <Route path="recommendations" element={<RecommendationsPage />} />
              <Route path="cart" element={<CartPage />} />
              <Route path="orders" element={<OwnerOrdersPage />} />
              <Route path="profile" element={<ProfilePage />} />
            </Route>

            {/* Vendor dashboard */}
            <Route
              path="/vendor"
              element={
                <ProtectedRoute allowedRoles={['vendor', 'admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="visits" element={<Visits />} />
              <Route path="community" element={<Community />} />
              <Route path="insights" element={<Operations />} />
              <Route index element={<Services />} />
              <Route path="store" element={<VendorDashboard />} />
              <Route path="stays" element={<Boarding />} />
              <Route path="profile" element={<VendorProfilePage />} />
              <Route path="products" element={<VendorProductsPage />} />
              <Route path="orders" element={<VendorOrdersPage />} />
            </Route>

            {/* Admin dashboard */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route path="visits" element={<Visits />} />
              <Route path="community" element={<Community />} />
              <Route path="insights" element={<Operations />} />
              <Route index element={<AdminDashboard />} />
              <Route path="applications" element={<Applications />} />
              <Route path="stays" element={<Boarding />} />
              <Route path="products" element={<AdminProductsPage />} />
              <Route path="vendors" element={<AdminVendorsPage />} />
              <Route path="categories" element={<AdminCategoriesPage />} />
              <Route path="orders" element={<AdminOrdersPage />} />
              <Route path="users" element={<AdminUsersPage />} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}

export default App
