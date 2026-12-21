import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { StatusBadge } from '../components/UI'

interface NavItem {
  to: string
  label: string
  end?: boolean
}

const OWNER_NAV: NavItem[] = [
  { to: '/owner', label: 'Overview', end: true },
  { to: '/owner/pets', label: 'My Pets' },
  { to: '/owner/recommendations', label: 'AI Recommendations' },
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/owner/cart', label: 'Cart' },
  { to: '/owner/orders', label: 'My Orders' },
  { to: '/owner/profile', label: 'Profile' },
]

const VENDOR_NAV: NavItem[] = [
  { to: '/vendor', label: 'Overview', end: true },
  { to: '/vendor/profile', label: 'Vendor Profile' },
  { to: '/vendor/products', label: 'My Products' },
  { to: '/vendor/orders', label: 'Customer Orders' },
]

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/products', label: 'Product Approvals' },
  { to: '/admin/vendors', label: 'Vendors' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/users', label: 'Users' },
]

export function DashboardLayout() {
  const { profile, signOut } = useAuth()
  const { itemCount, clearCart } = useCart()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const navItems =
    profile?.role === 'admin'
      ? ADMIN_NAV
      : profile?.role === 'vendor'
        ? VENDOR_NAV
        : OWNER_NAV

  const handleSignOut = async () => {
    clearCart()
    await signOut()
    navigate('/')
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
    }`

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600 text-sm font-bold text-white">
              P
            </span>
            <span className="text-lg font-bold tracking-tight">Petopia</span>
          </Link>
          <button
            type="button"
            className="text-sm text-slate-500 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            Close
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={linkClass}
              onClick={() => setSidebarOpen(false)}
            >
              <span>{item.label}</span>
              {item.to === '/owner/cart' && itemCount > 0 && (
                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">
                  {itemCount}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-4">
          <div className="mb-3">
            <p className="truncate text-sm font-semibold text-slate-900">
              {profile?.full_name || profile?.email}
            </p>
            <div className="mt-1 flex items-center gap-2">
              {profile?.role && <StatusBadge status={profile.role} />}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Log out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            Menu
          </button>
          <span className="text-sm font-semibold capitalize text-slate-800">
            {profile?.role} Panel
          </span>
          <Link to="/" className="text-sm font-medium text-blue-600">
            Home
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
