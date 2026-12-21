import {OrderActions,Vote} from '../../components/Commerce'
import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useCart } from '../../context/CartContext'
import {
  fetchMyOrders,
  fetchMyPets,
  fetchMyRecommendations,
  generateAiRecommendation,
  placeOrderCod,
  updateProfile,
} from '../../services/api'
import { formatPrice, getErrorMessage } from '../../services/supabase'
import type { AiRecommendation, Order, Pet, ValidatedRecommendationItem } from '../../types'
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  ProductImagePlaceholder,
  Select,
  Spinner,
  StatusBadge,
  Textarea,
} from '../../components/UI'

export function CartPage() {
  const { user } = useAuth()
  const { items, totalAmount, updateQuantity, removeFromCart, clearCart } = useCart()
  const navigate = useNavigate()
  const [coupon,setCoupon]=useState('')
  const [address, setAddress] = useState('')
  const [placing, setPlacing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCheckout = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) {
      navigate('/login', { state: { from: '/owner/cart' } })
      return
    }
    if (placing || items.length === 0) return
    if (!address.trim()) return setError('Enter a delivery address.')
    setError(null)
    setPlacing(true)
    try {
      const orderId = await placeOrderCod(
        address,
        items.map((item) => ({ product_id: item.productId, quantity: item.quantity })), coupon,
      )
      clearCart()
      navigate('/owner/orders', { replace: true, state: { orderId } })
    } catch (err) {
      setError(getErrorMessage(err, 'Could not place order. Check stock and try again.'))
    } finally {
      setPlacing(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Shopping Cart"
        subtitle="FYP checkout · Use a sample address. No payment or delivery will take place."
      />

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      {items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          description="Browse approved organic pet food in the marketplace and add items to get started."
          action={
            <Link
              to="/marketplace"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Browse Marketplace
            </Link>
          }
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-3 lg:col-span-2">
            {items.map((item) => (
              <Card key={item.productId} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                    ) : (
                      <ProductImagePlaceholder name={item.name} />
                    )}
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">{item.name}</h3>
                    <p className="text-sm text-slate-600">{formatPrice(item.price)} each</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <Input
                    type="number"
                    disabled={placing}
                    aria-label={`Quantity for ${item.name}`}
                    min={1}
                    max={item.stockQuantity}
                    value={item.quantity}
                    onChange={(e) => updateQuantity(item.productId, Number(e.target.value) || 1)}
                    className="w-20"
                  />
                  <span className="w-24 text-right text-sm font-semibold text-slate-900">
                    {formatPrice(item.price * item.quantity)}
                  </span>
                  <Button
                    variant="ghost"
                    className="px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                    disabled={placing}
                    onClick={() => removeFromCart(item.productId)}
                  >
                    Remove
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Card className="h-fit">
            <h2 className="text-lg font-semibold text-slate-900">Order Summary</h2>
            <div className="mt-4 flex justify-between text-sm text-slate-700">
              <span>Estimated Total</span>
              <span className="font-bold text-slate-900">{formatPrice(totalAmount)}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">Payment method: Cash on Delivery (COD)</p>

            <form onSubmit={handleCheckout} className="mt-5 space-y-4">
              {user?.user_metadata?.showcase==='petopia-fyp-v1'&&<button type="button" className="text-sm font-semibold text-blue-700" onClick={()=>setCoupon('PAWS10')}>Apply PAWS10 · 10% off</button>}
              <Field label="Coupon (optional)"><Input value={coupon} onChange={e=>setCoupon(e.target.value)} maxLength={24}/></Field><p className="text-xs">Discounts apply at checkout. Each shop ships separately.</p><Field label="Delivery address" required>
                <Textarea
                  required
                  disabled={placing}
                  autoComplete="street-address"
                  rows={3}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="House #, Street, Area, City"
                />
              </Field>
              <Button type="submit" className="w-full" disabled={placing}>
                {placing ? 'Placing order...' : 'Place COD Order'}
              </Button>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}

export function OwnerOrdersPage() {
  const { state } = useLocation()
const [version,reload]=useState(0)
  const { user } = useAuth()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    fetchMyOrders(user.id)
      .then(setOrders)
      .catch((err) => setError(getErrorMessage(err, 'Failed to load orders.')))
      .finally(() => setLoading(false))
  }, [user,version])

  return (
    <div>
      <PageHeader title="My Orders" subtitle="Track deliveries and review your purchases." />
      {state?.orderId && <Alert tone="success" className="mb-4">Demo order placed. No payment or delivery required.</Alert>}
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      {loading ? (
        <Spinner label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No orders yet"
          description="Orders you place from the marketplace will appear here with full status tracking."
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-semibold text-slate-900">Order #{order.id.slice(0, 8)}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(order.created_at).toLocaleString()} · {order.payment_method}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={order.order_status} />
                  <span className="text-base font-bold text-slate-900">
                    {formatPrice(order.total_amount)}
                  </span>
                </div>
              </div>
              <p className="mt-3 text-xs text-slate-600">
                <strong>Delivery:</strong> {order.delivery_address}
              </p>
              <div className="mt-3 divide-y divide-slate-100">
                {(order.order_items ?? []).map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                    <span>
                      {item.products?.name ?? 'Product'} × {item.quantity}{' '}
                      <span className="text-xs text-slate-500">
                        ({formatPrice(item.unit_price_snapshot)} each)
                      </span>
                    </span>
                    <span className="font-medium">{formatPrice(item.subtotal)}</span>
                  </div>
                ))}
              </div>
              <OrderActions order={order} refresh={()=>reload(n=>n+1)}/>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function RecommendationItems({
  items,
  onAdd,
}: {
  items: ValidatedRecommendationItem[]
  onAdd: (item: ValidatedRecommendationItem) => void
}) {
  if (items.length === 0) {
    return (
      <p className="mt-3 text-sm text-slate-600">
        No matching approved products passed catalog validation for this request.
      </p>
    )
  }

  return (
    <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.product_id}
          className={`flex flex-col overflow-hidden rounded-xl border bg-white ${
            item.has_allergy_conflict ? 'border-red-300' : 'border-slate-200'
          }`}
        >
          <div className="aspect-[4/3] w-full bg-slate-100">
            {item.image_url ? (
              <img src={item.image_url} alt={item.name} className="h-full w-full object-cover" />
            ) : (
              <ProductImagePlaceholder name={item.name} />
            )}
          </div>
          <div className="flex flex-1 flex-col p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-blue-600">
                {item.category ?? 'Approved Product'}
              </span>
              {item.has_allergy_conflict ? (
                <Badge tone="red">Allergy Alert</Badge>
              ) : item.ingredients_unknown ? (
                <Badge tone="amber">Verify Label</Badge>
              ) : (
                <Badge tone="green">Checked</Badge>
              )}
            </div>
            <Link
              to={`/marketplace/${item.product_id}`}
              className="mt-1 font-semibold text-slate-900 hover:text-blue-600"
            >
              {item.name}
            </Link>
            <p className="mt-1 text-sm font-bold text-slate-900">{formatPrice(item.price)}</p>

            <p className="mt-2 text-xs leading-relaxed text-slate-700">
              {item.match_score!=null&&<strong className="block text-blue-700">Preference match · {item.match_score}/100</strong>}
              <strong>Why it may suit:</strong> {item.reason}
            </p><Vote id={item.product_id}/>
            <p className="mt-1.5 text-xs text-slate-600">
              <strong>Ingredients:</strong> {item.ingredients || 'Not listed (suitability unconfirmed)'}
            </p>
            {item.nutritional_information && (
              <p className="mt-1 text-xs text-slate-600">
                <strong>Nutrition:</strong> {item.nutritional_information}
              </p>
            )}
            <p className="mt-1.5 text-xs text-slate-500">
              <strong>Limitations:</strong> {item.limitations}
            </p>

            {item.allergy_warnings.length > 0 && (
              <div className="mt-2 space-y-1">
                {item.allergy_warnings.map((w, idx) => (
                  <p key={idx} className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-700">
                    {w}
                  </p>
                ))}
              </div>
            )}

            <div className="mt-auto flex gap-2 pt-4">
              <Button
                className="flex-1 px-3 py-1.5 text-xs"
                disabled={item.stock_quantity <= 0 || item.has_allergy_conflict}
                onClick={() => onAdd(item)}
              >
                {item.has_allergy_conflict ? 'Blocked (Allergy)' : 'Add to Cart'}
              </Button>
              <Link
                to={`/marketplace/${item.product_id}`}
                className="inline-flex items-center rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                View
              </Link>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export function RecommendationsPage() {
  const { user } = useAuth()
  const { addToCart } = useCart()
  const [pets, setPets] = useState<Pet[]>([])
  const [selectedPetId, setSelectedPetId] = useState('')
  const [history, setHistory] = useState<AiRecommendation[]>([])
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadAll = async () => {
    if (!user) return
    const [petList, recs] = await Promise.all([
      fetchMyPets(user.id),
      fetchMyRecommendations(user.id),
    ])
    setPets(petList)
    setSelectedPetId((prev) =>
      petList.some((p) => p.id === prev) ? prev : (petList[0]?.id ?? ''),
    )
    setHistory(recs)
  }

  useEffect(() => {
    loadAll()
      .catch((err) => setError(getErrorMessage(err, 'Failed to load recommendations.')))
      .finally(() => setLoading(false))
  }, [user])

  const handleGenerate = async () => {
    if (!selectedPetId) return
    setGenerating(true)
    setError(null)
    setNotice(null)
    try {
      const saved = await generateAiRecommendation(selectedPetId)
      await loadAll()
      setNotice(saved.recommendation_result.model === 'catalog-filter'
        ? 'AI ranking is unavailable. Filtered catalog matches were saved to your history.'
        : 'Recommendations saved to your history.')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not generate AI recommendations.'))
    } finally {
      setGenerating(false)
    }
  }

  const handleAddItem = (item: ValidatedRecommendationItem) => {
    const productLike = {
      id: item.product_id,
      name: item.name,
      price: item.price,
      image_url: item.image_url,
      stock_quantity: item.stock_quantity,
    }
    if (!addToCart(productLike)) {
      setNotice(null)
      return setError('You already have the available quantity in your cart.')
    }
    setError(null)
    setNotice(`Added "${item.name}" to your cart.`)
  }

  if (loading) return <Spinner label="Loading recommendations..." />

  return (
    <div>
      <PageHeader
        title="AI Nutrition Recommendations"
        subtitle="Compare in-stock products for your pet using its profile and the ingredients listed by vendors."
      />

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}

      <Card className="mb-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
          <div className="flex-1">
            <Field label="Select a pet profile">
              <Select
                value={selectedPetId}
                onChange={(e) => setSelectedPetId(e.target.value)}
                disabled={pets.length === 0 || generating}
              >
                {pets.length === 0 ? (
                  <option value="">No pets available — add a pet first</option>
                ) : (
                  pets.map((pet) => (
                    <option key={pet.id} value={pet.id}>
                      {pet.name} ({pet.species}, {pet.allergies ? `Allergies: ${pet.allergies}` : 'No listed allergies'})
                    </option>
                  ))
                )}
              </Select>
            </Field>
          </div>
          <Button onClick={handleGenerate} disabled={!selectedPetId || generating}>
            {generating ? 'Generating...' : 'Generate Recommendations'}
          </Button>
        </div>
        {pets.length === 0 && (
          <Link to="/owner/pets" className="mt-3 inline-block text-sm font-medium text-blue-600 hover:underline">
            + Add your first pet
          </Link>
        )}
        <p className="mt-3 text-xs text-slate-500">
          We compare listed ingredients against your pet’s recorded allergies. Always check the
          label and consult your vet about dietary restrictions.
        </p>
      </Card>

      <h2 className="mb-3 text-lg font-semibold text-slate-900">Recommendation History</h2>
      {history.length === 0 ? (
        <EmptyState
          title="No recommendations saved yet"
          description="Choose a pet to find food suggestions based on their profile."
        />
      ) : (
        <div className="space-y-5">
          {history.map((rec) => {
            const res = rec.recommendation_result
            const recItems = Array.isArray(res?.recommendations) ? res.recommendations : []
            return (
              <Card key={rec.id}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {rec.pets?.name ?? 'Pet'} {rec.pets?.species ? `(${rec.pets.species})` : ''}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(rec.created_at).toLocaleString()}
                      {res?.model && ` · ${res.model === 'catalog-filter' ? 'Catalog filters' : res.model}`}
                    </p>
                  </div>
                  {res?.pet_allergies_checked?.length > 0 && (
                    <Badge tone="amber">
                      Checked allergies: {res.pet_allergies_checked.join(', ')}
                    </Badge>
                  )}
                </div>
                {res?.summary && <p className="mt-3 text-sm text-slate-700">{res.summary}</p>}
                <RecommendationItems items={recItems} onAdd={handleAddItem} />
                <p className="mt-4 border-t border-slate-100 pt-2 text-xs text-slate-500">
                  {rec.disclaimer}
                </p>
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}

export function ProfilePage() {
  const { user, profile, refreshProfile } = useAuth()
  const [fullName, setFullName] = useState(profile?.full_name ?? '')
  const [phone, setPhone] = useState(profile?.phone ?? '')
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setFullName(profile?.full_name ?? '')
    setPhone(profile?.phone ?? '')
  }, [profile])

  const handleSave = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    if (!fullName.trim()) return setError('Enter your name.')
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await updateProfile(user.id, { full_name: fullName, phone: phone || null })
      await refreshProfile()
      setNotice('Profile updated.')
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update profile.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="My Profile" subtitle="Manage your account details." />
      <Card>
        <form onSubmit={handleSave} className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
          <Field label="Email">
            <Input value={profile?.email ?? ''} disabled />
          </Field>
          <Field label="Role">
            <Input value={profile?.role ?? ''} disabled className="capitalize" />
          </Field>
          <Field label="Full name" required>
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
          <Field label="Phone">
            <Input type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+92 300 0000000" />
          </Field>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </Button>
        </form>
      </Card>
    </div>
  )
}
