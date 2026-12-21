import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  deleteCategory,
  fetchAdminStats,
  fetchAllProducts,
  fetchAllProfiles,
  fetchAllVendors,
  fetchCategories,
  fetchVisibleOrders,
  reviewProduct,
  reviewVendor,
  saveCategory,
  updateOrderStatus,
} from '../../services/api'
import { formatPrice, getErrorMessage } from '../../services/supabase'
import type {
  AdminStats,
  Category,
  Order,
  OrderStatus,
  Product,
  Profile,
  VendorProfile,
} from '../../types'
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

export function AdminDashboard() {
  const [stats, setStats] = useState<AdminStats | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchAdminStats()
      .then(setStats)
      .catch((err) => setError(getErrorMessage(err, 'Failed to load stats.')))
  }, [])

  return (
    <div>
      <PageHeader
        title="Admin Dashboard"
        subtitle="Platform overview verified securely via PostgreSQL Row Level Security."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {!stats ? (
        <Spinner label="Loading platform stats..." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <StatCard label="Registered Users" value={stats.totalUsers} />
          <StatCard label="Pending Vendors" value={stats.pendingVendors} />
          <StatCard label="Pending Products" value={stats.pendingProducts} />
          <StatCard label="Approved Products" value={stats.approvedProducts} />
          <StatCard label="Total Orders" value={stats.totalOrders} />
          <StatCard label="Order Volume (excl. cancelled)" value={formatPrice(stats.totalRevenue)} />
        </div>
      )}
    </div>
  )
}

export function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([])
  const [filter, setFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('pending')
  const [reasons, setReasons] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      setProducts(await fetchAllProducts())
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load products.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleApprove = async (id: string) => {
    setError(null)
    setNotice(null)
    try {
      await reviewProduct(id, 'approved')
      setNotice('Product approved and published to marketplace.')
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not approve product.'))
    }
  }

  const handleReject = async (id: string) => {
    const reason = reasons[id]?.trim()
    if (!reason) {
      setError('Please enter a rejection reason before rejecting a product.')
      return
    }
    setError(null)
    setNotice(null)
    try {
      await reviewProduct(id, 'rejected', reason)
      setNotice('Product rejected with feedback saved for vendor.')
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not reject product.'))
    }
  }

  const filtered = filter === 'all' ? products : products.filter((p) => p.approval_status === filter)

  return (
    <div>
      <PageHeader
        title="Product Approvals"
        subtitle="Review ingredients, claims, and pricing before publishing listings."
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {(['pending', 'approved', 'rejected', 'all'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium capitalize ${
              filter === tab
                ? 'border-blue-600 bg-blue-600 text-white'
                : 'border-slate-300 bg-white text-slate-700'
            }`}
          >
            {tab} ({tab === 'all' ? products.length : products.filter((p) => p.approval_status === tab).length})
          </button>
        ))}
      </div>

      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}

      {loading ? (
        <Spinner label="Loading products..." />
      ) : filtered.length === 0 ? (
        <EmptyState title="No products in this queue" description="Switch tabs to view other listings." />
      ) : (
        <div className="space-y-4">
          {filtered.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-col gap-4 sm:flex-row">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} className="h-full w-full object-cover" />
                  ) : (
                    <ProductImagePlaceholder name={p.name} />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-slate-900">{p.name}</h3>
                    <StatusBadge status={p.approval_status} />
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {p.vendor_profiles?.business_name ?? 'Vendor'} · {p.categories?.name} ·{' '}
                    {formatPrice(p.price)} · Stock: {p.stock_quantity}
                  </p>
                  <p className="mt-2 text-sm text-slate-700">{p.description}</p>
                  <p className="mt-1 text-xs text-slate-600">
                    <strong>Ingredients:</strong> {p.ingredients || 'Not provided'}
                  </p>
                  {p.rejection_reason && (
                    <p className="mt-2 rounded bg-red-50 px-2.5 py-1 text-xs text-red-700">
                      <strong>Rejection reason:</strong> {p.rejection_reason}
                    </p>
                  )}

                  <div className="mt-4 flex flex-col gap-2 sm:flex-row">
                    <Input
                      placeholder="Rejection reason (required to reject)"
                      value={reasons[p.id] ?? ''}
                      onChange={(e) => setReasons({ ...reasons, [p.id]: e.target.value })}
                      className="flex-1 text-xs"
                    />
                    <div className="flex gap-2">
                      <Button className="px-3 py-1.5 text-xs" onClick={() => handleApprove(p.id)}>
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        className="px-3 py-1.5 text-xs"
                        onClick={() => handleReject(p.id)}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export function AdminVendorsPage() {
  const [vendors, setVendors] = useState<VendorProfile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      setVendors(await fetchAllVendors())
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load vendors.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleReview = async (id: string, status: 'approved' | 'rejected') => {
    setError(null)
    setNotice(null)
    try {
      await reviewVendor(id, status)
      setNotice(`Vendor marked as ${status}.`)
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update vendor status.'))
    }
  }

  return (
    <div>
      <PageHeader title="Vendors" subtitle="Review and approve vendor store submissions." />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {loading ? (
        <Spinner label="Loading vendors..." />
      ) : vendors.length === 0 ? (
        <EmptyState title="No vendor profiles yet" description="Vendors will appear here once they submit their business details." />
      ) : (
        <div className="space-y-3">
          {vendors.map((v) => (
            <Card key={v.id} className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-slate-900">{v.business_name}</h3>
                  <StatusBadge status={v.approval_status} />
                </div>
                <p className="mt-1 text-sm text-slate-600">{v.business_description}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {v.profiles?.email} · {v.contact_information}
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <Button className="px-3 py-1.5 text-xs" onClick={() => handleReview(v.id, 'approved')}>
                  Approve
                </Button>
                <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => handleReview(v.id, 'rejected')}>
                  Reject
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [editingId, setEditingId] = useState<string | undefined>()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    try {
      setCategories(await fetchCategories())
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load categories.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    setNotice(null)
    try {
      await saveCategory({ name, description }, editingId)
      setName('')
      setDescription('')
      setEditingId(undefined)
      setNotice('Category saved.')
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not save category.'))
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (c: Category) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return
    setError(null)
    try {
      await deleteCategory(c.id)
      setNotice('Category deleted.')
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Cannot delete a category that has linked products.'))
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <Card className="h-fit">
        <h2 className="text-lg font-semibold text-slate-900">
          {editingId ? 'Edit Category' : 'Add Category'}
        </h2>
        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {error && <Alert tone="error">{error}</Alert>}
          {notice && <Alert tone="success">{notice}</Alert>}
          <Field label="Name" required>
            <Input required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Field label="Description">
            <Textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Update' : 'Add'}
            </Button>
            {editingId && (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setEditingId(undefined)
                  setName('')
                  setDescription('')
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </form>
      </Card>

      <div className="space-y-3 lg:col-span-2">
        <PageHeader title="Categories" subtitle="Manage product categories shown in the marketplace." />
        {loading ? (
          <Spinner label="Loading categories..." />
        ) : categories.length === 0 ? (
          <EmptyState title="No categories yet" description="Add your first product category using the form." />
        ) : categories.map((c) => (
          <Card key={c.id} className="flex items-center justify-between gap-4">
            <div>
              <h3 className="font-semibold text-slate-900">{c.name}</h3>
              <p className="text-xs text-slate-600">{c.description}</p>
            </div>
            <div className="flex shrink-0 gap-2">
              <Button
                variant="secondary"
                className="px-3 py-1.5 text-xs"
                onClick={() => {
                  setEditingId(c.id)
                  setName(c.name)
                  setDescription(c.description)
                }}
              >
                Edit
              </Button>
              <Button variant="danger" className="px-3 py-1.5 text-xs" onClick={() => handleDelete(c)}>
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
]

export function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = async () => {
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
    void load()
  }, [])

  const handleStatus = async (orderId: string, status: OrderStatus) => {
    setError(null)
    setNotice(null)
    try {
      await updateOrderStatus(orderId, status)
      setNotice(`Order updated to ${status}.`)
      await load()
    } catch (err) {
      setError(getErrorMessage(err, 'Could not update order.'))
    }
  }

  return (
    <div>
      <PageHeader title="All Orders" subtitle="Monitor and manage customer orders across Petopia." />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {notice && <Alert tone="success" className="mb-4">{notice}</Alert>}
      {loading ? (
        <Spinner label="Loading orders..." />
      ) : orders.length === 0 ? (
        <EmptyState title="No orders yet" description="Orders placed by pet owners will appear here." />
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <Card key={order.id}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-slate-900">
                    Order #{order.id.slice(0, 8)} — {formatPrice(order.total_amount)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {order.profiles?.full_name || order.profiles?.email} ·{' '}
                    {new Date(order.created_at).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={order.order_status} />
                  <Select
                    aria-label="Order status"
                    className="w-36 py-1.5 text-xs"
                    value={order.order_status}
                    onChange={(e) => void handleStatus(order.id, e.target.value as OrderStatus)}
                  >
                    {ALL_ORDER_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>
              <p className="mt-2 text-xs text-slate-600">{order.delivery_address}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

export function AdminUsersPage() {
  const [users, setUsers] = useState<Profile[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetchAllProfiles()
      .then(setUsers)
      .catch((err) => setError(getErrorMessage(err, 'Failed to load users.')))
      .finally(() => setLoading(false))
  }, [])

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase()
    if (!q) return true
    return (
      u.email.toLowerCase().includes(q) ||
      u.full_name.toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    )
  })

  return (
    <div>
      <PageHeader
        title="Users"
        subtitle="Registered accounts across Web and Flutter mobile."
        action={
          <Input
            type="search"
            placeholder="Search name, email, or role..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64"
          />
        }
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      {loading ? (
        <Spinner label="Loading users..." />
      ) : (
        <Card className="overflow-x-auto p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Joined</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filtered.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-medium text-slate-900">{u.full_name || '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={u.role} />
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500">
                    {new Date(u.created_at).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  )
}
