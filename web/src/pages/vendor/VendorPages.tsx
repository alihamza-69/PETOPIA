import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import {
  deleteProduct,
  fetchCategories,
  fetchMyVendorProfile,
  fetchVendorProducts,
  fetchVisibleOrders,
  saveProduct,
  saveVendorProfile,
  updateOrderStatus,
} from '../../services/api'
import { formatPrice, getErrorMessage, uploadImage } from '../../services/supabase'
import type { Category, Order, OrderStatus, Product, VendorProfile } from '../../types'
import {
  Alert,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  ProductImagePlaceholder,
  Select,
  Spinner,
  StatCard,
  StatusBadge,
  Textarea,
} from '../../components/UI'

export function VendorDashboard() {
  const { user } = useAuth()
  const [vendor, setVendor] = useState<VendorProfile | null>(null)
  const [products, setProducts] = useState<Product[]>([])
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    setError(null)
    fetchMyVendorProfile(user.id)
      .then(async (vp) => {
        setVendor(vp)
        if (vp) {
          const [prods, visOrders] = await Promise.all([
            fetchVendorProducts(vp.id),
            fetchVisibleOrders(),
          ])
          setProducts(prods)
          setOrders(visOrders)
        }
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load vendor dashboard.')))
      .finally(() => setLoading(false))
  }, [user])

  if (loading) return <Spinner label="Loading vendor dashboard..." />

  const approved = products.filter((p) => p.approval_status === 'approved').length
  const pending = products.filter((p) => p.approval_status === 'pending').length

  return (
    <div>
      <PageHeader
        title="Vendor Dashboard"
        subtitle="Manage your store profile, organic products, and customer orders."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      {!vendor ? (
        <Alert tone="warning" className="mb-6">
          Please complete your{' '}
          <Link to="/vendor/profile" className="font-semibold underline">
            Vendor Profile
          </Link>{' '}
          before submitting products.
        </Alert>
      ) : vendor.approval_status !== 'approved' ? (
        <Alert tone="warning" className="mb-6">
          Your vendor profile status is <strong className="capitalize">{vendor.approval_status}</strong>.
          Products will appear publicly only after administrator approval.
        </Alert>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Products" value={products.length} />
        <StatCard label="Approved" value={approved} />
        <StatCard label="Pending Review" value={pending} />
        <StatCard label="Relevant Orders" value={orders.length} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link to="/vendor/profile">
          <Card className="h-full transition hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">Vendor Profile</h2>
            <p className="mt-1 text-sm text-slate-600">Business details and approval status.</p>
          </Card>
        </Link>
        <Link to="/vendor/products">
          <Card className="h-full transition hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">My Products</h2>
            <p className="mt-1 text-sm text-slate-600">Submit listings, ingredients, and prices.</p>
          </Card>
        </Link>
        <Link to="/vendor/orders">
          <Card className="h-full transition hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">Customer Orders</h2>
            <p className="mt-1 text-sm text-slate-600">Track and update permitted order statuses.</p>
          </Card>
        </Link>
      </div>
    </div>
  )
}

export function VendorProfilePage() {
  const { user } = useAuth()
  const [vendor, setVendor] = useState<VendorProfile | null>(null)
  const [businessName, setBusinessName] = useState('')
  const [description, setDescription] = useState('')
  const [contactInfo, setContactInfo] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    fetchMyVendorProfile(user.id)
      .then((vp) => {
        setVendor(vp)
        if (vp) {
          setBusinessName(vp.business_name)
          setDescription(vp.business_description)
          setContactInfo(vp.contact_information)
        }
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load vendor profile.')))
      .finally(() => setLoading(false))
  }, [user])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await saveVendorProfile(
        user.id,
        {
          business_name: businessName,
          business_description: description,
          contact_information: contactInfo,
        },
        vendor?.id,
      )
      setVendor(updated)
      setNotice('Vendor profile saved.')
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save vendor profile.'))
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Spinner label="Loading vendor profile..." />

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="Vendor Profile"
        subtitle="Only administrators can approve vendor profiles."
        action={vendor ? <StatusBadge status={vendor.approval_status} /> : undefined}
      />

      <Card>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
          <Field label="Business name" required>
            <Input
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="PurePaws Organic Foods"
            />
          </Field>
          <Field label="Business description" required>
            <Textarea
              required
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe your organic sourcing and food preparation standards."
            />
          </Field>
          <Field label="Contact information" required>
            <Input
              required
              value={contactInfo}
              onChange={(e) => setContactInfo(e.target.value)}
              placeholder="Phone, email, or city"
            />
          </Field>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : vendor ? 'Update Profile' : 'Create Vendor Profile'}
          </Button>
        </form>
      </Card>
    </div>
  )
}

const EMPTY_PRODUCT_FORM = {
 species:'',expires_on:'',pack_grams:'',gallery:[] as string[],
  category_id: '',
  name: '',
  description: '',
  ingredients: '',
  nutritional_information: '',
  price: '',
  stock_quantity: '10',
  image_url: null as string | null,
}

export function VendorProductsPage() {
  const { user } = useAuth()
  const [vendor, setVendor] = useState<VendorProfile | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | undefined>()
  const [form, setForm] = useState(EMPTY_PRODUCT_FORM)
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadData = async () => {
    if (!user) return
    setLoading(true)
    try {
      const [vp, cats] = await Promise.all([fetchMyVendorProfile(user.id), fetchCategories()])
      setVendor(vp)
      setCategories(cats)
      if (vp) {
        const list = await fetchVendorProducts(vp.id)
        setProducts(list)
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load vendor products.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [user?.id])

  const openAdd = () => {
    setEditingId(undefined)
    setForm({ ...EMPTY_PRODUCT_FORM, category_id: categories[0]?.id ?? '' })
    setImageFile(null)
    setError(null)
    setShowForm(true)
  }

  const openEdit = (p: Product) => {
    setEditingId(p.id)
    setForm({
      category_id: p.category_id,
      species:p.species||'',expires_on:p.expires_on||'',pack_grams:p.pack_grams?.toString()||'',gallery:p.gallery||[],
      name: p.name,
      description: p.description,
      ingredients: p.ingredients,
      nutritional_information: p.nutritional_information,
      price: String(p.price),
      stock_quantity: String(p.stock_quantity),
      image_url: p.image_url,
    })
    setImageFile(null)
    setError(null)
    setShowForm(true)
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (!user || !vendor) return
    setError(null)
    setNotice(null)
    setSaving(true)
    try {
      const extras=Array.from(((e.currentTarget as HTMLFormElement).elements.namedItem('extras') as HTMLInputElement).files||[])
      if(extras.length>4)throw Error('Choose up to four extra images.')
      const gallery=extras.length?await Promise.all(extras.map(file=>uploadImage('product-images',user.id,file))):form.gallery
      let imageUrl = form.image_url
      if (imageFile) {
        imageUrl = await uploadImage('product-images', user.id, imageFile)
      }
      await saveProduct(
        vendor.id,
        {
          category_id: form.category_id,
          species:form.species,expires_on:form.expires_on||null,pack_grams:Number(form.pack_grams)||null,gallery,
          name: form.name,
          description: form.description,
          ingredients: form.ingredients,
          nutritional_information: form.nutritional_information,
          price: Number(form.price),
          stock_quantity: Number(form.stock_quantity),
          image_url: imageUrl,
        },
        editingId,
      )
      setShowForm(false)
      setNotice('Product submitted for admin review.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to save product.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return
    setError(null)
    setNotice(null)
    try {
      await deleteProduct(p.id)
      setNotice('Product deleted.')
      await loadData()
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete product.'))
    }
  }

  if (loading) return <Spinner label="Loading products..." />

  if (!vendor) {
    return (
      <div>
        <PageHeader title="My Products" />
        <EmptyState
          title="Vendor profile required"
          description="Create your vendor profile first so products can be linked to your store."
          action={
            <Link to="/vendor/profile" className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white">
              Create Vendor Profile
            </Link>
          }
        />
      </div>
    )
  }

  return (
    <div>
      <PageHeader
        title="My Products"
        subtitle="New and edited products are reviewed by an admin before appearing publicly."
        action={!showForm && <Button onClick={openAdd}>+ Add Product</Button>}
      />

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}

      {showForm && (
        <Card className="mb-6">
          <h2 className="text-lg font-semibold text-slate-900">
            {editingId ? 'Edit Product (re-submits for review)' : 'Submit New Product'}
          </h2>
          <form onSubmit={handleSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Species" required><Select required value={form.species} onChange={e=>setForm({...form,species:e.target.value})}><option value="">Choose species</option><option>Cat</option><option>Dog</option></Select></Field>
<Field label="Pack weight (g)"><Input type="number" min={1} value={form.pack_grams} onChange={e=>setForm({...form,pack_grams:e.target.value})}/></Field>
<Field label="Expiry date"><Input type="date" value={form.expires_on} onChange={e=>setForm({...form,expires_on:e.target.value})}/></Field>
<Field label="Replace gallery (up to 4 photos)"><Input type="file" name="extras" multiple accept="image/png,image/jpeg,image/webp"/></Field>
<Field label="Product name" required>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field label="Category" required>
              <Select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Price (PKR)" required>
              <Input
                type="number"
                min="1"
                step="0.01"
                required
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </Field>
            <Field label="Stock quantity" required>
              <Input
                type="number"
                min="0"
                step="1"
                required
                value={form.stock_quantity}
                onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Description" required>
                <Textarea
                  required
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Ingredients (used for allergy conflict checks)" required>
                <Textarea
                  required
                  rows={2}
                  value={form.ingredients}
                  onChange={(e) => setForm({ ...form, ingredients: e.target.value })}
                  placeholder="e.g., salmon, brown rice, sweet potato, peas, salmon oil"
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Nutritional information">
                <Textarea
                  rows={2}
                  value={form.nutritional_information}
                  onChange={(e) => setForm({ ...form, nutritional_information: e.target.value })}
                  placeholder="e.g., Protein 28%, Fat 14%, Fiber 4%, Moisture 10%"
                />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Product image (JPEG, PNG, or WebP, max 5 MB)">
                <Input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
                />
              </Field>
            </div>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="submit" disabled={saving}>
                {saving ? 'Submitting...' : 'Submit for Approval'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

      {products.length === 0 ? (
        <EmptyState
          title="No products submitted yet"
          description="Add your first organic pet food listing to submit it for admin approval."
          action={<Button onClick={openAdd}>+ Add Product</Button>}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <Card key={p.id} className="flex flex-col overflow-hidden p-0">
              <div className="aspect-[4/3] w-full bg-slate-100">
                {p.image_url ? (
                  <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                ) : (
                  <ProductImagePlaceholder name={p.name} />
                )}
              </div>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-slate-500">{p.categories?.name}</span>
                  <StatusBadge status={p.approval_status} />
                </div>
                <h3 className="mt-1 font-semibold text-slate-900">{p.name}</h3>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  {formatPrice(p.price)} · {p.stock_quantity} in stock
                </p>
                {p.rejection_reason && (
                  <p className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700">
                    <strong>Reason:</strong> {p.rejection_reason}
                  </p>
                )}
                <div className="mt-auto flex gap-2 pt-4">
                  <Button variant="secondary" className="flex-1 px-3 py-1.5 text-xs" onClick={() => openEdit(p)}>
                    Edit
                  </Button>
                  <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => handleDelete(p)}>
                    Delete
                  </Button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: 'Confirmed',
  Confirmed: 'Processing',
  Processing: 'Shipped',
  Shipped: 'Delivered',
}

export function VendorOrdersPage() {
  const [updating, setUpdating] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const loadOrders = async () => {
    setLoading(true)
    try {
      setOrders(await fetchVisibleOrders())
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load orders.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOrders()
  }, [])

  const handleStatusChange = async (orderId: string, status?: OrderStatus) => {
    if (updating || !status) return
    setUpdating(true)
    setError(null)
    setNotice(null)
    try {
      await updateOrderStatus(orderId, status)
      setNotice(`Order updated to ${status}.`)
      await loadOrders()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update order status.'))
    } finally {
      setUpdating(false)
    }
  }

  return (
    <div>
      <PageHeader
        title="Customer Orders"
        subtitle="Review items and update each order as you prepare and deliver it."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}

      {loading ? (
        <Spinner label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState
          title="No customer orders yet"
          description="Orders containing your products will appear here."
        />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div>
                  <p className="font-semibold text-slate-900">Order #{order.id.slice(0, 8)}</p>
                  <p className="text-xs text-slate-500">
                    {order.profiles?.full_name || order.profiles?.email} ·{' '}
                    {new Date(order.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={order.order_status} />
                  {NEXT_STATUS[order.order_status] && (
                    <Button disabled={updating}
                      onClick={() => handleStatusChange(order.id, NEXT_STATUS[order.order_status])}>
                      Mark as {NEXT_STATUS[order.order_status]?.toLowerCase()}
                    </Button>
                  )}
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-600">
                <strong>Address:</strong> {order.delivery_address}
              </p>
              <div className="mt-3 divide-y divide-slate-100">
                {(order.order_items ?? []).map((item) => (
                  <div key={item.id} className="flex justify-between py-1.5 text-sm">
                    <span>
                      {item.products?.name ?? 'Product'} × {item.quantity}
                    </span>
                    <span className="font-medium">{formatPrice(item.subtotal)}</span>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
