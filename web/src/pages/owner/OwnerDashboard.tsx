import {CareSummary} from '../../components/Workspace'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { fetchMyOrders, fetchMyPets, fetchMyRecommendations } from '../../services/api'
import { formatPrice, getErrorMessage } from '../../services/supabase'
import type { Order } from '../../types'
import { Alert, Card, PageHeader, StatCard, StatusBadge } from '../../components/UI'

export function OwnerDashboard() {
  const { user, profile } = useAuth()
  const [petCount, setPetCount] = useState(0)
  const [recCount, setRecCount] = useState(0)
  const [orders, setOrders] = useState<Order[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    setError(null)
    Promise.all([
      fetchMyPets(user.id),
      fetchMyOrders(user.id),
      fetchMyRecommendations(user.id),
    ])
      .then(([pets, myOrders, recs]) => {
        setPetCount(pets.length)
        setOrders(myOrders)
        setRecCount(recs.length)
      })
      .catch((err) => setError(getErrorMessage(err, 'Failed to load dashboard summary.')))
  }, [user])

  return (
    <div>
      <PageHeader
        title={`Welcome, ${profile?.full_name || 'Pet Owner'}`}
        subtitle="Manage your pets, browse organic food, and track your orders."
      />
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="My Pets" value={petCount} />
        <StatCard label="Orders Placed" value={orders.length} />
        <StatCard label="AI Recommendations" value={recCount} />
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Link to="/owner/pets">
          <Card className="h-full transition hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">Manage Pets</h2>
            <p className="mt-1 text-sm text-slate-600">Add profiles, allergies, and photos.</p>
          </Card>
        </Link>
        <Link to="/owner/recommendations">
          <Card className="h-full transition hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">AI Nutrition</h2>
            <p className="mt-1 text-sm text-slate-600">Select a pet for allergy-checked picks.</p>
          </Card>
        </Link>
        <Link to="/marketplace">
          <Card className="h-full transition hover:border-blue-300">
            <h2 className="font-semibold text-slate-900">Shop Marketplace</h2>
            <p className="mt-1 text-sm text-slate-600">Browse approved organic pet food.</p>
          </Card>
        </Link>
      </div>

      <Link to="/owner/care"><CareSummary/></Link>
      {orders.length > 0 && (
        <Card className="mt-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Recent Orders</h2>
            <Link to="/owner/orders" className="text-sm font-medium text-blue-600 hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 divide-y divide-slate-200">
            {orders.slice(0, 3).map((order) => (
              <div key={order.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">Order #{order.id.slice(0, 8)}</p>
                  <p className="text-xs text-slate-500">
                    {new Date(order.created_at).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-slate-900">
                    {formatPrice(order.total_amount)}
                  </span>
                  <StatusBadge status={order.order_status} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  )
}
