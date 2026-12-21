import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { fetchApprovedProducts, fetchCategories, fetchProductById } from '../../services/api'
import { formatPrice, getErrorMessage } from '../../services/supabase'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import type { Category, Product } from '../../types'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  ProductImagePlaceholder,
  Spinner,
} from '../../components/UI'

export function MarketplacePage() {
  const { profile } = useAuth()
  const { addToCart, items } = useCart()
  const [products, setProducts] = useState<Product[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [selectedCategory, setSelectedCategory] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [retry, setRetry] = useState(0)
  const [feedback, setFeedback] = useState<{ name: string } | null>(null)

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => setCategories([]))
  }, [])

  useEffect(() => {
    let active = true
    const timer = window.setTimeout(async () => {
      setLoading(true)
      setError(null)
      try {
        const data = await fetchApprovedProducts({
          search,
          categoryId: selectedCategory || undefined,
        })
        if (active) setProducts(data)
      } catch (err) {
        if (active) setError(getErrorMessage(err, 'Failed to load products.'))
      } finally {
        if (active) setLoading(false)
      }
    }, 200)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [search, selectedCategory, retry])

  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 3000)
    return () => window.clearTimeout(timer)
  }, [feedback])

  const handleAdd = (product: Product) => {
    if (addToCart(product)) setFeedback({ name: product.name })
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">Marketplace</h1>
          <p className="mt-1 text-sm text-slate-600">
            Explore reviewed food and treats for cats and dogs.
          </p>
        </div>
        <div className="w-full sm:w-72">
          <Input
            type="search" aria-label="Search products or ingredients"
            maxLength={100}
            placeholder="Search products or ingredients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={!selectedCategory}
          onClick={() => setSelectedCategory('')}
          className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
            selectedCategory === ''
              ? 'border-blue-600 bg-blue-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id} aria-pressed={selectedCategory === cat.id}
            type="button"
            onClick={() => setSelectedCategory(cat.id)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              selectedCategory === cat.id
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {feedback && (
        <div role="status" className="fixed inset-x-4 bottom-5 z-40 mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-slate-900 p-4 text-sm text-white shadow-lg">
          Added “{feedback.name}” to your cart.<Link to="/owner/cart" className="shrink-0 font-semibold underline">View cart</Link>
        </div>
      )}
      <div className="mt-6">
        {error ? (
          <Alert tone="error">{error} <button onClick={() => setRetry(retry + 1)} className="underline">Try again</button></Alert>
        ) : loading ? (
          <Spinner label="Loading approved products..." />
        ) : products.length === 0 ? (
          <EmptyState
            title={search || selectedCategory ? 'No matches found' : 'No products available yet'}
            description={search || selectedCategory ? 'Try a different search or category.' : 'Check back soon for new listings.'}
            action={(search || selectedCategory) && <Button onClick={() => { setSearch(''); setSelectedCategory('') }}>Clear filters</Button>}
          />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <Card key={product.id} className="flex flex-col overflow-hidden p-0">
                <Link to={`/marketplace/${product.id}`} className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  {product.image_url ? (
                    <img
                      loading="lazy" src={product.image_url}
                      alt={product.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ProductImagePlaceholder name={product.name} />
                  )}
                </Link>
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-blue-600">
                      {product.categories?.name ?? 'Category'}
                    </span>
                    <Badge tone={product.stock_quantity > 0 ? 'green' : 'red'}>
                      {product.stock_quantity > 0 ? `${product.stock_quantity} in stock` : 'Out of stock'}
                    </Badge>
                  </div>
                  <Link
                    to={`/marketplace/${product.id}`}
                    className="mt-1.5 line-clamp-1 font-semibold text-slate-900 hover:text-blue-600"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">{product.description}</p>
                  <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
                    <span className="text-base font-bold text-slate-900">
                      {formatPrice(product.price)}
                    </span>
                    {profile?.role !== 'vendor' && (
                      items.some(i => i.productId === product.id && i.quantity >= product.stock_quantity)
                        ? <Link to="/owner/cart" className="text-sm font-semibold text-blue-700">View cart</Link>
                        : <Button disabled={product.stock_quantity <= 0} onClick={() => handleAdd(product)}>
                            {product.stock_quantity > 0 ? 'Add to cart' : 'Sold out'}
                          </Button>
                    )}
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

export function ProductDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { profile } = useAuth()
  const { addToCart, items } = useCart()
  const [product, setProduct] = useState<Product | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [added, setAdded] = useState(false)

  useEffect(() => {
    if (!id) return
    let active = true
    setLoading(true)
    setError(null)
    setProduct(null)
    setAdded(false)
    setQuantity(1)
    fetchProductById(id)
      .then((data) => {
        if (!active) return
        if (!data) setError('Product not found or not yet approved.')
        setProduct(data)
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Failed to load product.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [id])

  if (loading) return <Spinner label="Loading product details..." />
  if (error || !product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Alert tone="error">{error ?? 'Product not found.'}</Alert>
        <Link to="/marketplace" className="mt-4 inline-block text-sm font-medium text-blue-600 hover:underline">
          Back to Marketplace
        </Link>
      </div>
    )
  }

  const inCart = items.find(i => i.productId === product.id)?.quantity ?? 0
  const remaining = Math.max(0, product.stock_quantity - inCart)
  const handleAdd = () => {
    if (addToCart(product, Math.min(remaining, quantity))) {
      setAdded(true)
      setQuantity(1)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Link to="/marketplace" className="text-sm font-medium text-blue-600 hover:underline">
        ← Back to Marketplace
      </Link>

      <div className="mt-6 grid gap-8 md:grid-cols-2">
        <div className="aspect-square overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" />
          ) : (
            <ProductImagePlaceholder name={product.name} />
          )}
        </div>

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="blue">{product.categories?.name ?? 'Pet Food'}</Badge>
            <Badge tone={product.stock_quantity > 0 ? 'green' : 'red'}>
              {product.stock_quantity > 0 ? `${product.stock_quantity} available` : 'Out of stock'}
            </Badge>
          </div>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{product.name}</h1>
          {product.vendor_profiles?.business_name && (
            <p className="mt-1 text-sm text-slate-600">
              Sold by <strong className="text-slate-800">{product.vendor_profiles.business_name}</strong>
            </p>
          )}
          <p className="mt-4 text-2xl font-bold text-blue-700">{formatPrice(product.price)}</p>
          <p className="mt-4 text-sm leading-relaxed text-slate-700">{product.description}</p>

          <Card className="mt-5 bg-slate-50 p-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Ingredients
            </h2>
            <p className="mt-1 text-sm text-slate-800">
              {product.ingredients || 'Ingredient list not provided by vendor.'}
            </p>
            <h2 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
              Nutritional Information
            </h2>
            <p className="mt-1 text-sm text-slate-800">
              {product.nutritional_information || 'Nutritional breakdown not provided.'}
            </p>
          </Card>

          <p className="mt-3 text-xs text-slate-500">
            Always verify ingredients against your pet&apos;s allergies. Organic or certification
            claims are subject to vendor documentation and admin review.
          </p>

          {added && <Alert tone="success" className="mt-4">Added to cart.</Alert>}
          {inCart > 0 && <Link className="mt-3 font-medium text-blue-700" to="/owner/cart">View cart ({inCart} of this item)</Link>}
          {profile?.role !== 'vendor' && remaining > 0 && (
            <div className="mt-5 flex items-center gap-3">
              <div className="w-24">
                <Input
                  aria-label="Quantity"
                  type="number"
                  min={1}
                  max={remaining}
                  value={Math.min(quantity, remaining)}
                  onChange={(e) => {
                    const raw = Number(e.target.value) || 1
                    setQuantity(Math.min(remaining, Math.max(1, Math.floor(raw))))
                    setAdded(false)
                  }}
                />
              </div>
              <Button onClick={handleAdd} className="flex-1">Add to cart</Button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
