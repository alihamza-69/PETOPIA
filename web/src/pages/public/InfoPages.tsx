import {
  ArrowUpRight,
  ArrowRight,
  PawPrint,
  ScanLine,
  HeartPulse,
  CalendarDays,
  ShoppingBag,
  Sparkles,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchApprovedProducts } from '../../services/api'
import { formatPrice } from '../../services/supabase'
import type { Product } from '../../types'
import { useAuth, getDashboardPath } from '../../context/AuthContext'
import { Card, ProductImagePlaceholder } from '../../components/UI'

export function HomePage() {
  const { user, profile } = useAuth()
  const [featured, setFeatured] = useState<Product[]>([])

  useEffect(() => {
    fetchApprovedProducts({ limit: 3 })
      .then(setFeatured)
      .catch(() => setFeatured([]))
  }, [])

  return (
    <div>
      <section className="welcome">
        <div className="mx-auto max-w-6xl px-6 grid items-center md:grid-cols-2 gap-8">
          <div>
            <span className="eyebrow">
              <PawPrint size={17} fill="currentColor" /> For cats & dogs
            </span>
            <h1>
              Big love for
              <br />
              little{' '}
              <em>
                paws.
                <svg viewBox="0 0 240 20" aria-hidden="true">
                  <path
                    d="M5 15Q105 -3 234 9"
                    stroke="#ef9267"
                    fill="none"
                    strokeWidth="7"
                    strokeLinecap="round"
                  />
                </svg>
              </em>
            </h1>
            <p className="text-lg max-w-md text-slate-600">
              Find food that fits your pet, check ingredients and keep track of everyday care in one
              place.
            </p>
            <div className="flex flex-wrap gap-3 mt-7">
              <Link className="pill" to={user ? getDashboardPath(profile?.role) : '/register'}>
                {user ? 'My dashboard' : 'Get started'} <ArrowRight size={18} />
              </Link>
              <Link className="pill quiet" to="/marketplace">
                <ShoppingBag size={17} /> Shop food
              </Link>
            </div>
          </div>
          <div className="portrait">
            <img
              src="/pet-friends.jpg"
              width="1402"
              height="1122"
              fetchPriority="high"
              alt="A golden retriever and a tuxedo cat sharing a bowl"
            />
            <Sparkles className="stars" size={57} strokeWidth={1.5} />
            <Link className="float-label" to="/owner/recommendations">
              <span>
                <Sparkles size={20} />
              </span>
              <div>
                AI food picks<small>Based on your pet’s profile</small>
              </div>
              <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-3xl font-extrabold mb-6">What can we help with?</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {(
            [
              [ScanLine, 'Scan a label', 'Check the ingredients', '/owner/scan', '#ffeadc'],
              [HeartPulse, 'Daily care', 'Track meals and weight', '/owner/care', '#d9f2e9'],
              [ShoppingBag, 'Find food', 'Compare the options', '/marketplace', '#fff0c9'],
              [CalendarDays, 'Book a visit', 'Explore clinic slots', '/owner/visits', '#e8e6ff'],
            ] as const
          ).map(([Icon, title, caption, to, tint]) => (
            <Link className="shortcut" to={to} key={title}>
              <span style={{ background: tint }}>
                <Icon />
              </span>
              <ArrowUpRight className="absolute top-6 right-5" size={20} />
              <h3 className="text-lg font-bold">{title}</h3>
              <p className="text-sm text-slate-600">{caption}</p>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-6 pb-10">
        <div className="panel flow justify-between">
          <div>
            <p className="eyebrow">Research lab</p>
            <h2 className="text-2xl font-bold">What’s on the label?</h2>
            <p>Explore ingredient mentions across 549 cat and dog food labels.</p>
          </div>
          <Link to="/research" className="pill">
            Explore data <ArrowRight size={17} />
          </Link>
        </div>
      </section>
      {featured.length > 0 && (
        <section className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">Latest arrivals</h2>
              <Link to="/marketplace" className="text-sm font-medium text-blue-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((product) => (
                <Link key={product.id} to={`/marketplace/${product.id}`}>
                  <Card className="h-full overflow-hidden p-0 transition hover:border-blue-300">
                    <div className="aspect-square w-full overflow-hidden bg-slate-100">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <ProductImagePlaceholder name={product.name} />
                      )}
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-medium text-blue-600">
                        {product.categories?.name ?? 'Pet Food'}
                      </p>
                      <h3 className="mt-1 line-clamp-1 font-semibold text-slate-900">{product.name}</h3>
                      <p className="mt-2 text-sm font-bold text-slate-900">
                        {formatPrice(product.price)}
                      </p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  )
}

export function AboutPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-bold tracking-tight text-slate-900">About Petopia</h1>
      <p className="mt-4 text-base leading-relaxed text-slate-600">
        Petopia helps cat and dog owners compare pet food, check ingredients and order from vendors. Your
        pet profiles and orders are available on both the website and the app.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <h2 className="font-semibold text-slate-900">Pet Owners</h2>
          <p className="mt-1 text-sm text-slate-600">
            Manage multiple pets, browse approved products, generate AI picks, and place COD orders.
          </p>
        </Card>
        <Card>
          <h2 className="font-semibold text-slate-900">Food Vendors</h2>
          <p className="mt-1 text-sm text-slate-600">
            Submit products with full ingredients and nutrition info for admin review and track orders.
          </p>
        </Card>
        <Card>
          <h2 className="font-semibold text-slate-900">Administrators</h2>
          <p className="mt-1 text-sm text-slate-600">
            Verify vendors, approve or reject products with reasons, manage categories, and oversee
            orders.
          </p>
        </Card>
      </div>

      <Card className="mt-8 bg-slate-50">
        <h2 className="font-semibold text-slate-900">Safety &amp; Responsible AI</h2>
        <p className="mt-2 text-sm text-slate-600">
          Suggestions use products from the reviewed catalog. Ingredient checks can miss allergens.
          Always read the label and consult your vet about dietary restrictions.
        </p>
      </Card>

      <Card className="mt-6">
        <h2 className="font-semibold text-slate-900">Project Team</h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-700">
          <li>
            <strong>Ali Hamza</strong> — AI Integration &amp; System Coordination
          </li>
          <li>
            <strong>Ammar Ishfaq</strong> — Backend &amp; Database
          </li>
          <li>
            <strong>Abu Hurarah</strong> — Frontend &amp; Mobile
          </li>
        </ul>
      </Card>
    </div>
  )
}
