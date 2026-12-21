import { db, read, Form, field, useWorkspace } from './Workspace'
import type { Order, Product } from '../types'
import { formatPrice } from '../services/supabase'
import { updateOrderStatus } from '../services/api'
import { useAuth } from '../context/AuthContext'
import { Link } from 'react-router-dom'
import { useState } from 'react'
export function Vote({ id }: { id: string }) {
  const { data, act, status, uid } = useWorkspace<string>(
    '',
    async () =>
      (
        await read<{ kind: string }>(
          db
            .from('personal_products')
            .select('kind')
            .eq('product_id', id)
            .neq('kind', 'saved')
            .maybeSingle(),
        )
      )?.kind || '',
    id,
  )
  return (
    <div className="flow mt-2 text-sm">
      {status}
      {['helpful', 'unhelpful'].map((k) => (
        <button
          className="capitalize rounded-lg p-1 border border-slate-200"
          aria-pressed={k === data}
          key={k}
          onClick={() =>
            act(async () => {
              if (data)
                await read(
                  db
                    .from('personal_products')
                    .delete()
                    .eq('product_id', id)
                    .eq('user_id', uid)
                    .eq('kind', data),
                )
              if (k !== data)
                await read(db.from('personal_products').insert({ product_id: id, kind: k }))
            })
          }
        >
          {data === k ? '✓ ' : ''}
          {k}
        </button>
      ))}
    </div>
  )
}
export function Reviews({ product: p }: { product: Product }) {
  const { profile } = useAuth()
  const { data, act, status, busy, uid } = useWorkspace<
    { rating: number; body: string; user_id: string }[]
  >(
    [],
    async (uid) =>
      uid ? (await read(db.from('product_reviews').select('*').eq('product_id', p.id))) || [] : [],
    p.id,
  )
  return (
    <div className="kit mt-6">
      <section className="panel">
        <h2>
          Verified reviews{' '}
          {data.length > 0 &&
            ' · ' + (data.reduce((s, x) => s + x.rating, 0) / data.length).toFixed(1) + ' / 5'}
        </h2>
        {status}
        {data.map((r) => (
          <p className="py-3" key={r.user_id}>
            {'★'.repeat(r.rating)} · {r.body}{' '}
            {(profile?.role === 'admin' || uid === r.user_id) && (
              <button
                className="secondary"
                onClick={() =>
                  act(() =>
                    read(
                      db
                        .from('product_reviews')
                        .delete()
                        .eq('product_id', p.id)
                        .eq('user_id', r.user_id),
                    ),
                  )
                }
              >
                Remove
              </button>
            )}
          </p>
        ))}
        {!uid ? (
          <Link to="/login">Log in to see reviews</Link>
        ) : (
          !data.some((x) => x.user_id === uid) && (
            <details>
              <summary>Review after delivery</summary>
              <Form
                busy={busy}
                label="Publish review"
                submit={(f) =>
                  act(() =>
                    read(
                      db
                        .from('product_reviews')
                        .insert({
                          product_id: p.id,
                          rating: Number(field(f, 'rating')),
                          body: field(f, 'body'),
                        }),
                    ),
                  )
                }
              >
                <select name="rating" aria-label="Stars">
                  {[5, 4, 3, 2, 1].map((r) => (
                    <option key={r} value={r}>
                      {r} stars
                    </option>
                  ))}
                </select>
                <textarea name="body" required maxLength={500} aria-label="Review" />
              </Form>
            </details>
          )
        )}
      </section>
    </div>
  )
}
export function OrderActions({ order: o, refresh }: { order: Order; refresh: () => void }) {
  const [error, set] = useState('')
  async function run(task: () => Promise<unknown>) {
    try {
      await task()
      refresh()
    } catch (e) {
      set(e instanceof Error ? e.message : 'Could not update order')
    }
  }
  return (
    <div className="kit mt-4">
      <small>
        {o.checkout_id && 'Checkout #' + o.checkout_id.slice(0, 8)}{' '}
        {o.discount ? ' · Saved ' + formatPrice(o.discount) : ''}
      </small>
      <ol className="flow text-sm">
        {[...(o.order_events || [])]
          .sort((a, b) => a.created_at.localeCompare(b.created_at))
          .map((e) => (
            <li key={e.created_at}>
              ● {e.status} · {new Date(e.created_at).toLocaleDateString()}
            </li>
          ))}
      </ol>
      <div className="flow">
        {o.order_status === 'Pending' && (
          <button
            className="secondary"
            onClick={() =>
              confirm('Cancel this order?') && run(() => updateOrderStatus(o.id, 'Cancelled'))
            }
          >
            Cancel order
          </button>
        )}
        <button
          onClick={() => {
            const doc = new Blob(
              [
                [
                  'Petopia · COD invoice #' + o.id,
                  new Date(o.created_at).toLocaleString(),
                  o.delivery_address,
                  ...(o.order_items || []).map(
                    (i) =>
                      (i.products?.name || i.product_id) +
                      ' × ' +
                      i.quantity +
                      ' · ' +
                      formatPrice(i.subtotal),
                  ),
                  'Discount ' + formatPrice(o.discount || 0),
                  'Total ' + formatPrice(o.total_amount),
                  o.payment_status,
                ].join('\n'),
              ],
              { type: 'text/plain' },
            )
            const link = document.createElement('a')
            link.href = URL.createObjectURL(doc)
            link.download = 'invoice-' + o.id + '.txt'
            link.click()
            URL.revokeObjectURL(link.href)
          }}
        >
          Download invoice
        </button>
      </div>
      {o.return_requests ? (
        <p>Return · {o.return_requests.status}</p>
      ) : (
        o.order_status === 'Delivered' && (
          <details>
            <summary>Request a return</summary>
            <Form
              label="Send request"
              submit={(f) =>
                run(() =>
                  read(
                    db.from('return_requests').insert({ order_id: o.id, reason: field(f, 'reason') }),
                  ),
                )
              }
            >
              <input required name="reason" maxLength={500} placeholder="Reason for return" />
            </Form>
          </details>
        )
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
