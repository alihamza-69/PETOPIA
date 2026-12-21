import { db, read, useWorkspace, Form, field, day } from '../components/Workspace'
import {
  fetchVisibleOrders,
  fetchMyVendorProfile,
  fetchAllProducts,
  fetchVendorProducts,
} from '../services/api'
import type { Product, Order } from '../types'
import { formatPrice } from '../services/supabase'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
type Data = {
  products: Product[]
  orders: Order[]
  models: string[]
  coupons: { code: string; percent: number; valid_until: string }[]
}
function Controls() {
  type Config = { announcement: string; community_open: boolean }
  type Audit = {
    id: string
    created_at: string
    action: string
    resource: string
    target: string
    actor: string
  }
  const { data, act, busy, status } = useWorkspace<{ config: Config | null; log: Audit[] }>(
    { config: null, log: [] },
    async () => ({
      config: await read<Config>(db.from('platform_settings').select('*').single()),
      log:
        (await read(
          db.from('audit_log').select('*').order('created_at', { ascending: false }).limit(30),
        )) || [],
    }),
  )
  return (
    <section className="panel">
      <h2>Platform settings</h2>
      {status}
      {data.config && (
        <Form
          label="Save settings"
          busy={busy}
          submit={(f) =>
            act(() =>
              read(
                db
                  .from('platform_settings')
                  .update({ announcement: field(f, 'announcement'), community_open: f.has('open') })
                  .eq('id', true),
              ),
            )
          }
        >
          <label>
            Dashboard announcement
            <input name="announcement" maxLength={250} defaultValue={data.config.announcement} />
          </label>
          <span>
            <input type="checkbox" name="open" defaultChecked={data.config.community_open} /> Allow
            members to post
          </span>
        </Form>
      )}
      <details className="mt-4">
        <summary>Latest 30 admin actions</summary>
        {data.log.map((l) => (
          <p key={l.id} className="py-2 text-sm">
            {new Date(l.created_at).toLocaleString()} · {l.resource} · {l.action} · {l.target} · Admin{' '}
            {l.actor}
          </p>
        ))}
      </details>
    </section>
  )
}
export function Operations() {
  const admin = useAuth().profile?.role === 'admin'
  const { data, status, busy, act } = useWorkspace<Data>(
    { orders: [], products: [], models: [], coupons: [] },
    async (uid) => {
      const vp = admin ? null : await fetchMyVendorProfile(uid)
      return {
        orders: await fetchVisibleOrders(),
        products: admin ? await fetchAllProducts() : vp ? await fetchVendorProducts(vp.id) : [],
        models: admin
          ? (
              (await read(
                db.from('ai_recommendations').select('model:recommendation_result->>model').limit(1000),
              )) || []
            ).map((x) => x.model || 'Legacy')
          : [],
        coupons: admin ? (await read(db.from('coupons').select('*'))) || [] : [],
      }
    },
  )
  const sales = data.orders.filter((o) => o.order_status === 'Delivered'),
    revenue = sales.reduce((n, o) => n + o.total_amount, 0)
  const sold = data.products
    .map((p) => ({
      ...p,
      units: sales
        .flatMap((o) => o.order_items || [])
        .filter((i) => i.product_id === p.id)
        .reduce((s, i) => s + i.quantity, 0),
    }))
    .sort((a, b) => b.units - a.units)
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const date = new Date()
    date.setDate(1)
    date.setMonth(date.getMonth() - 5 + i)
    const m = day(date).slice(0, 7)
    return {
      m,
      value: sales.filter((o) => o.created_at.startsWith(m)).reduce((s, o) => s + o.total_amount, 0),
    }
  })
  function download() {
    const file = new Blob(
      [
        [
          'Order ID,Created,Status,PKR',
          ...data.orders.map((o) => [o.id, o.created_at, o.order_status, o.total_amount].join(',')),
        ].join('\n'),
      ],
      { type: 'text/csv' },
    )
    const a = document.createElement('a')
    a.href = URL.createObjectURL(file)
    a.download = 'petopia-orders.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }
  return (
    <div className="kit">
      <div className="flow justify-between">
        <h1>Insights & operations</h1>
        <button onClick={download}>Export CSV</button>
        <button onClick={() => window.print()}>Print / PDF</button>
      </div>
      {status}
      <div className="tiles">
        <div className="panel">
          <small>Delivered sales</small>
          <h2>{formatPrice(revenue)}</h2>
        </div>
        <div className="panel">
          <small>Delivered orders</small>
          <h2>{sales.length}</h2>
        </div>
        <div className="panel">
          <small>Low stock · 5 or less</small>
          <h2>{sold.filter((p) => p.stock_quantity <= 5).length}</h2>
        </div>
      </div>
      <div className="tiles">
        <section className="panel">
          <h2>Delivered sales by order month</h2>
          {weeks.map((w) => (
            <div key={w.m} className="my-3">
              <small>
                {w.m} · {formatPrice(w.value)}
              </small>
              <div className="rounded-lg h-3 bg-slate-100">
                <div
                  className="h-full rounded-lg bg-blue-600"
                  style={{ width: (100 * w.value) / Math.max(1, ...weeks.map((x) => x.value)) + '%' }}
                />
              </div>
            </div>
          ))}
        </section>
        <section className="panel">
          <h2>Inventory & sales</h2>
          {!sold.length && 'No products yet.'}
          {sold.map((p) => (
            <p key={p.id} className="py-2 border-b border-slate-200">
              {p.name} · {p.units} sold · {p.stock_quantity <= 5 ? 'Low stock · ' : ''}
              {p.stock_quantity} left{' '}
              {p.expires_on && (
                <strong>
                  {p.expires_on < day()
                    ? 'Expired'
                    : Date.parse(p.expires_on) < Date.now() + 30 * 86400000
                      ? 'Expiring soon'
                      : 'Expires'}{' '}
                  {p.expires_on}
                </strong>
              )}
            </p>
          ))}
        </section>
      </div>
      {admin && (
        <div className="tiles">
          <section className="panel">
            <h2>AI usage</h2>
            <small>Up to 1,000 saved results</small>
            {Array.from(new Set(data.models)).map((m) => (
              <p key={m}>
                {m} · {data.models.filter((x) => x === m).length}
              </p>
            ))}
            <p>{data.models.length} results</p>
            <Link className="underline" to="/admin/community">
              Moderate community
            </Link>
          </section>
          <section className="panel">
            <h2>Coupons</h2>
            <Form
              label="Publish code"
              busy={busy}
              submit={(f, form) =>
                act(async () => {
                  await read(
                    db
                      .from('coupons')
                      .insert({
                        code: field(f, 'code').toUpperCase(),
                        percent: Number(field(f, 'percent')),
                        valid_until: field(f, 'until'),
                      }),
                  )
                  form.reset()
                })
              }
            >
              <label>
                Code
                <input name="code" required pattern="[A-Za-z0-9]{3,24}" />
              </label>
              <label>
                Percent off
                <input required type="number" min={1} max={80} name="percent" />
              </label>
              <label>
                Valid through
                <input type="date" required min={day()} name="until" />
              </label>
            </Form>
            {data.coupons.map((c) => (
              <div key={c.code} className="flow mt-3">
                {c.code} · {c.percent}% · {c.valid_until}
                <button
                  className="secondary"
                  onClick={() => act(() => read(db.from('coupons').delete().eq('code', c.code)))}
                >
                  Remove
                </button>
              </div>
            ))}
          </section>
        </div>
      )}
      {admin && <Controls />}
      <section className="panel">
        <h2>Return requests</h2>
        {!data.orders.some((o) => o.return_requests) && 'No requests.'}
        {data.orders
          .filter((o) => o.return_requests)
          .map((o) => (
            <div className="flow" key={o.id}>
              #{o.id.slice(0, 8)} · {o.return_requests?.reason} · {o.return_requests?.status}
              {admin &&
                o.return_requests?.status === 'Requested' &&
                ['Accepted', 'Declined'].map((s) => (
                  <button
                    key={s}
                    onClick={() =>
                      act(() =>
                        read(db.from('return_requests').update({ status: s }).eq('order_id', o.id)),
                      )
                    }
                  >
                    {s}
                  </button>
                ))}
            </div>
          ))}
      </section>
    </div>
  )
}
