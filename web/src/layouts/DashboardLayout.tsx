import { Inbox, Bulletin, useWorkspace, read, db } from '../components/Workspace'
import { ThemeSwitch } from '../components/ThemeSwitch'
import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'
import { StatusBadge } from '../components/UI'

import {
  LayoutDashboard,
  CalendarDays,
  HeartPulse,
  ScanLine,
  MessagesSquare,
  PawPrint,
  Sparkles,
  ShoppingBag,
  ShoppingCart,
  Package,
  UserRound,
  ChartColumn,
  Store,
  Tags,
  Users,
  type LucideIcon,
} from 'lucide-react'
const icons: Record<string, LucideIcon> = {
  stays: PawPrint,
  applications: Users,
  store: Store,
  care: HeartPulse,
  scan: ScanLine,
  community: MessagesSquare,
  visits: CalendarDays,
  pets: PawPrint,
  recommendations: Sparkles,
  marketplace: ShoppingBag,
  cart: ShoppingCart,
  orders: Package,
  profile: UserRound,
  insights: ChartColumn,
  vendors: Store,
  products: ShoppingBag,
  categories: Tags,
  users: Users,
}
function NavText({ item }: { item: NavItem }) {
  const Icon = icons[item.to.split('/').pop() || ''] || LayoutDashboard
  return (
    <span className="flex gap-3 items-center">
      <Icon size={17} className="shrink-0" />
      {item.label}
    </span>
  )
}

interface NavItem {
  to: string
  label: string
  end?: boolean
}

const OWNER_NAV: NavItem[] = [
  { to: '/owner', label: 'Overview', end: true },
  { to: '/owner/stays', label: 'Pet stays' },
  { to: '/owner/care', label: 'Care journal' },
  { to: '/owner/scan', label: 'Label scanner & assistant' },
  { to: '/owner/visits', label: 'Vet appointments' },
  { to: '/owner/community', label: 'Community' },
  { to: '/owner/pets', label: 'My Pets' },
  { to: '/owner/recommendations', label: 'AI Recommendations' },
  { to: '/marketplace', label: 'Marketplace' },
  { to: '/owner/cart', label: 'Cart' },
  { to: '/owner/orders', label: 'My Orders' },
  { to: '/owner/profile', label: 'Profile' },
]

const VENDOR_NAV: NavItem[] = [
  { to: '/vendor', label: 'My Services', end: true },
  { to: '/vendor/stays', label: 'Pet hosting' },
  { to: '/vendor/store', label: 'Store overview' },
  { to: '/vendor/insights', label: 'Insights & operations' },
  { to: '/vendor/visits', label: 'Vet appointments' },
  { to: '/vendor/community', label: 'Community' },
  { to: '/vendor/profile', label: 'Vendor Profile' },
  { to: '/vendor/products', label: 'My Products' },
  { to: '/vendor/orders', label: 'Customer Orders' },
]

const ADMIN_NAV: NavItem[] = [
  { to: '/admin', label: 'Overview', end: true },
  { to: '/admin/applications', label: 'Service applications' },
  { to: '/admin/stays', label: 'Boarding & reports' },
  { to: '/admin/insights', label: 'Insights & operations' },
  { to: '/admin/visits', label: 'Vet appointments' },
  { to: '/admin/community', label: 'Community' },
  { to: '/admin/products', label: 'Product Approvals' },
  { to: '/admin/vendors', label: 'Vendors' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/users', label: 'Users' },
]

export function DashboardLayout() {
  const { profile, signOut } = useAuth()
  const { itemCount } = useCart()
  const navigate = useNavigate()
  const [signingOut, setSigningOut] = useState(false)
  const [logoutFailed, setLogoutFailed] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const { data: services } = useWorkspace<string[]>([], async (uid) => {
    if (profile?.role !== 'vendor') return []
    const [shop, apps] = await Promise.all([
      read(db.from('vendor_profiles').select('id').eq('user_id', uid).maybeSingle()),
      read<{kind:string}[]>(db.from('service_applications').select('kind').eq('provider',uid).eq('status','Approved')),
    ])
    return [...(shop ? ['store'] : []), ...(apps || []).map(a=>a.kind)]
  }, profile?.role)
  const vendorItems = VENDOR_NAV.filter(({to}) => {
    if (to === '/vendor/stays') return services.includes('host')
    if (to === '/vendor/visits') return services.includes('vet')
    return ['/vendor','/vendor/community'].includes(to) || services.includes('store')
  })
  const navItems =
    profile?.role === 'admin' ? ADMIN_NAV : profile?.role === 'vendor' ? vendorItems : OWNER_NAV

  const handleSignOut = async () => {
    setSigningOut(true)
    setLogoutFailed(false)
    try {
      await signOut()
      navigate('/', { replace: true })
    } catch {
      setSigningOut(false)
      setLogoutFailed(true)
    }
  }

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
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
        className={`fixed inset-y-0 left-0 z-40 flex w-64 shrink-0 flex-col border-r border-slate-200 bg-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 lg:visible ${
          sidebarOpen ? 'visible translate-x-0' : 'invisible -translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/petopia.svg" alt="" width="34" height="34" />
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

        <div className="flex justify-between items-center px-5 pt-3 text-sm font-semibold">
          <Inbox /> <ThemeSwitch />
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
              <NavText item={item} />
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
          {logoutFailed && (
            <p role="alert" className="mb-2 text-sm text-red-700">
              Couldn’t log out. Please retry.
            </p>
          )}
          <button
            type="button"
            disabled={signingOut}
            onClick={handleSignOut}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {signingOut ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700"
          >
            Menu
          </button>
          <span className="text-sm font-semibold capitalize text-slate-800">{profile?.role} Panel</span>
          <Link to="/" className="text-sm font-medium text-blue-600">
            Home
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:py-8">
          <Bulletin />
          <Outlet />
        </main>
      </div>
    </div>
  )
}
