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
      <section className="bg-[#eff6ff]">
        <div className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-9 sm:px-6 md:grid-cols-2 md:gap-12 md:py-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-[.18em] text-blue-700">Cat &amp; dog nutrition</p>
            <h1 className="mt-4 text-4xl leading-[1.06] font-extrabold tracking-[-.045em] text-slate-900 sm:text-5xl lg:text-6xl">
              Find food that fits <span className="text-blue-700">your pet.</span>
            </h1>
            <p className="mt-5 max-w-md text-base leading-relaxed text-slate-600 sm:text-lg">
              Compare ingredients, keep track of allergies and get food suggestions tailored to each cat or dog.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/marketplace" className="rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700">
                Browse food <span aria-hidden="true">→</span>
              </Link>
              <Link to={user ? getDashboardPath(profile?.role) : '/register'}
                className="rounded-xl border border-blue-200 bg-white px-5 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-50">
                {user ? 'My dashboard' : 'Create account'}
              </Link>
            </div>
          </div>
          <img src="/pet-friends.jpg" width="1402" height="1122" fetchPriority="high"
            alt="A golden retriever and a tuxedo cat beside a bowl of food"
            className="w-full rounded-[2rem] shadow-sm" />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10 sm:px-6 md:py-14">
        <h2 className="text-2xl font-bold tracking-tight">How Petopia works</h2>
        <ol className="mt-7 grid gap-7 md:grid-cols-3">
          {[
            ['Add your pets', 'Save a profile for each pet with their age, weight and dietary needs.'],
            ['Compare food', 'Browse reviewed listings or get suggestions based on your pet’s profile.'],
            ['Order for delivery', 'Check the ingredients and price, enter your address and pay on delivery.'],
          ].map(([title, detail], i) => (
            <li key={title} className="flex gap-4">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 font-bold text-teal-800">{i + 1}</span>
              <div>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{detail}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {featured.length > 0 && (
        <section className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Latest arrivals
              </h2>
              <Link to="/marketplace" className="text-sm font-medium text-blue-600 hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((product) => (
                <Link key={product.id} to={`/marketplace/${product.id}`}>
                  <Card className="h-full overflow-hidden p-0 transition hover:border-blue-300">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ProductImagePlaceholder name={product.name} />
                      )}
                    </div>
                    <div className="p-4">
                      <p className="text-xs font-medium text-blue-600">
                        {product.categories?.name ?? 'Pet Food'}
                      </p>
                      <h3 className="mt-1 line-clamp-1 font-semibold text-slate-900">
                        {product.name}
                      </h3>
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
        Petopia helps cat and dog owners compare pet food, check ingredients and order from vendors.
        Your pet profiles and orders are available on both the website and the app.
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
            Verify vendors, approve or reject products with reasons, manage categories, and oversee orders.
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
          <li><strong>Ali Hamza</strong> — AI Integration &amp; System Coordination</li>
          <li><strong>Ammar Ishfaq</strong> — Backend &amp; Database</li>
          <li><strong>Abu Hurarah</strong> — Frontend &amp; Mobile</li>
        </ul>
      </Card>
    </div>
  )
}
