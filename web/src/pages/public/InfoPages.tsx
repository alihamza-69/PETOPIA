import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchApprovedProducts } from '../../services/api'
import { formatPrice } from '../../services/supabase'
import type { Product } from '../../types'
import { Badge, Card, ProductImagePlaceholder } from '../../components/UI'

export function HomePage() {
  const [featured, setFeatured] = useState<Product[]>([])

  useEffect(() => {
    fetchApprovedProducts({ limit: 3 })
      .then(setFeatured)
      .catch(() => setFeatured([]))
  }, [])

  return (
    <div>
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50/70 to-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
          <Badge tone="blue">AI-Powered Nutrition &amp; Organic Marketplace</Badge>
          <h1 className="mt-4 max-w-3xl text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
            Smarter, safer nutrition for every cat and dog.
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
            Manage your pet profiles, discover admin-reviewed organic pet food, and get
            allergy-checked AI nutrition suggestions backed by a unified Supabase platform.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to="/marketplace"
              className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
            >
              Browse Marketplace
            </Link>
            <Link
              to="/register"
              className="rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50"
            >
              Create Account
            </Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">How Petopia Works</h2>
        <div className="mt-6 grid gap-5 md:grid-cols-3">
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Step 1</p>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">Build Pet Profiles</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Record species, breed, age, weight, known allergies, and dietary preferences securely.
            </p>
          </Card>
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Step 2</p>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">Shop Reviewed Products</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Vendors submit organic food listings that appear only after admin review and approval.
            </p>
          </Card>
          <Card>
            <p className="text-xs font-semibold uppercase tracking-wide text-blue-600">Step 3</p>
            <h3 className="mt-2 text-lg font-semibold text-slate-900">Allergy-Checked AI Picks</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Google Gemini recommends real approved catalog products with independent allergy checks.
            </p>
          </Card>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="border-t border-slate-200 bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="flex items-center justify-between">
              <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                Approved Products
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
        Petopia is a University Final Year Project delivering an AI-powered pet nutrition
        recommendation platform and organic pet food marketplace. Both the responsive web
        application and Flutter mobile app connect to the same Supabase backend, authentication
        system, and PostgreSQL database protected by Row Level Security.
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
          AI recommendations never invent products, are validated against approved catalog records,
          and undergo independent allergy conflict checks. Petopia does not provide veterinary
          diagnoses or prescriptions, and organic claims are displayed only after admin review.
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
