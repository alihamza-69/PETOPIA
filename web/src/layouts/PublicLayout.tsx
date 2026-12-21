import { ThemeSwitch } from '../components/ThemeSwitch'
import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { getDashboardPath, useAuth } from '../context/AuthContext'
import { useCart } from '../context/CartContext'

export function PublicLayout() {
  const { user, profile } = useAuth()
  const { itemCount } = useCart()
  const showCart = profile?.role !== 'vendor'
  const [menuOpen, setMenuOpen] = useState(false)

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? 'text-blue-600' : 'text-slate-700 hover:text-blue-600'
    }`

  return (
    <div className="flex min-h-screen flex-col bg-white text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <img src="/petopia.svg" alt="" width="38" height="38" />
            <span className="text-xl font-bold tracking-tight text-slate-900">Petopia</span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              Home
            </NavLink>
            <NavLink to="/marketplace" className={navLinkClass}>
              Marketplace
            </NavLink>
            <NavLink to="/about" className={navLinkClass}>
              About
            </NavLink>
            {showCart && <NavLink to="/owner/cart" className={navLinkClass}>
              Cart{itemCount > 0 ? ` (${itemCount})` : ''}
            </NavLink>}
          </nav>

          <ThemeSwitch/>
          <div className="hidden items-center gap-2.5 md:flex">
            {user ? (
              <Link
                to={getDashboardPath(profile?.role)}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
              >
                Dashboard
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 md:hidden"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation menu"
          >
            {menuOpen ? 'Close' : 'Menu'}
          </button>
        </div>

        {menuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              <Link to="/" onClick={() => setMenuOpen(false)} className="text-sm font-medium text-slate-800">
                Home
              </Link>
              <Link to="/marketplace" onClick={() => setMenuOpen(false)} className="text-sm font-medium text-slate-800">
                Marketplace
              </Link>
              <Link to="/about" onClick={() => setMenuOpen(false)} className="text-sm font-medium text-slate-800">
                About
              </Link>
              {showCart && <Link to="/owner/cart" onClick={() => setMenuOpen(false)} className="text-sm font-medium text-slate-800">
                Cart{itemCount > 0 ? ` (${itemCount})` : ''}
              </Link>}
              <hr className="border-slate-200" />
              {user ? (
                <Link
                  to={getDashboardPath(profile?.role)}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white"
                >
                  Dashboard
                </Link>
              ) : (
                <div className="flex gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 rounded-lg border border-slate-300 px-4 py-2 text-center text-sm font-medium text-slate-800"
                  >
                    Log in
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMenuOpen(false)}
                    className="flex-1 rounded-lg bg-blue-600 px-4 py-2 text-center text-sm font-medium text-white"
                  >
                    Sign up
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 bg-slate-50">
        <p className="bg-blue-50 text-blue-700 px-4 py-2 text-center text-xs font-semibold">FYP demo · Sample shops, reviews and bookings. No real payments or deliveries.</p>
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <p className="font-semibold text-slate-900">Petopia</p>
            <p className="text-xs text-slate-500">
              Pet nutrition &amp; food marketplace
            </p>
          </div>
          <p className="max-w-md text-xs text-slate-500">
            AI recommendations are informational only and do not constitute veterinary diagnosis or prescriptions.
          </p>
        </div>
      </footer>
    </div>
  )
}
