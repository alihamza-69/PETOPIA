import { useState } from 'react'
import { db, read, useWorkspace, Form, field } from '../components/Workspace'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../services/supabase'
import { Link } from 'react-router-dom'
type Vet = {
  id: string
  clinic: string
  specialty: string
  city: string
  approved: boolean
  fee: number
}
type Slot = { id: string; vet_id: string; starts_at: string }
type Visit = {
  id: string
  reason: string
  status: string
  slot_id: string
  owner_id: string
  appointment_slots: Slot
}
type Directory = { vets: Vet[]; slots: Slot[]; history: Visit[]; pets: { id: string; name: string }[] }
export function Visits() {
  const admin = useAuth().profile?.role === 'admin'
  const { uid, data, act, busy, status, reload } = useWorkspace<Directory>(
    { vets: [], slots: [], history: [], pets: [] },
    async (uid) => ({
      vets: (await read(db.from('vet_profiles').select('*'))) || [],
      slots: (await read(db.rpc('available_slots'))) || [],
      history: (await read(db.from('appointments').select('*,appointment_slots(*)'))) || [],
      pets: (await read(db.from('pets').select('id,name').eq('owner_id', uid))) || [],
    }),
  )
  const mine = data.vets.find((v) => v.id === uid)
  const change = (id: string, status: string) =>
    act(() => read(db.from('appointments').update({ status }).eq('id', id).select().single()))
  return (
    <div className="kit">
      <div className="flow justify-between">
        <h1>Vet appointments</h1>
        <button className="secondary" onClick={reload}>
          Refresh
        </button>
      </div>
      <p>Demo schedules only. These bookings do not reserve a real consultation.</p>
      {status}
      {admin &&
        data.vets
          .filter((v) => !v.approved)
          .map((v) => (
            <section className="panel flow" key={v.id}>
              {v.clinic} · {v.city} · {v.specialty} · {v.id}
              <button
                onClick={() =>
                  act(() => read(db.from('vet_profiles').update({ approved: true }).eq('id', v.id)))
                }
              >
                Approve clinic
              </button>
            </section>
          ))}
      {mine?.approved ? (
        <section className="panel">
          <h2>{mine.clinic}</h2>
          <Form
            busy={busy}
            label="Publish available slot"
            submit={(f) =>
              act(() =>
                read(
                  db
                    .from('appointment_slots')
                    .insert({ starts_at: new Date(field(f, 'time')).toISOString() }),
                ),
              )
            }
          >
            <label>
              Local appointment time
              <input required type="datetime-local" name="time" />
            </label>
          </Form>
        </section>
      ) : mine ? (
        <p>Clinic approval pending</p>
      ) : (
        <details className="panel">
          <summary>Register as a veterinarian</summary>
          <Form
            busy={busy}
            label="Submit for approval"
            submit={(f) =>
              act(() =>
                read(
                  db.from('vet_profiles').insert({
                    clinic: field(f, 'clinic'),
                    city: field(f, 'city'),
                    specialty: field(f, 'specialty'),
                    fee: Number(field(f, 'fee')),
                  }),
                ),
              )
            }
          >
            {['clinic', 'city', 'specialty', 'fee'].map((k) => (
              <label className="capitalize" key={k}>
                {k}
                <input
                  name={k}
                  type={k === 'fee' ? 'number' : 'text'}
                  required
                  min={0}
                  maxLength={100}
                />
              </label>
            ))}
          </Form>
        </details>
      )}
      <div className="tiles">
        {data.vets
          .filter((v) => v.approved)
          .map((v) => {
            const slots = data.slots.filter((s) => s.vet_id === v.id)
            return (
              <section className="panel" key={v.id}>
                <h2>{v.clinic}</h2>
                <p>
                  {v.city} · {v.specialty} · {formatPrice(v.fee)}
                </p>
                {!slots.length ? (
                  <small>No open slots</small>
                ) : v.id === uid ? (
                  slots.map((s) => <p key={s.id}>{new Date(s.starts_at).toLocaleString()}</p>)
                ) : !data.pets.length ? (
                  <Link to="/owner/pets">Add a pet to book</Link>
                ) : (
                  <Form
                    busy={busy}
                    label="Request appointment"
                    submit={(f) =>
                      act(() =>
                        read(
                          db.from('appointments').insert({
                            pet_id: field(f, 'pet'),
                            slot_id: field(f, 'slot'),
                            reason: field(f, 'reason'),
                          }),
                        ),
                      )
                    }
                  >
                    <label>
                      Pet
                      <select name="pet">
                        {data.pets.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Time
                      <select name="slot">
                        {slots.map((s) => (
                          <option key={s.id} value={s.id}>
                            {new Date(s.starts_at).toLocaleString()}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Reason shared with clinic
                      <input name="reason" required maxLength={500} />
                    </label>
                  </Form>
                )}
              </section>
            )
          })}
      </div>
      {!data.vets.some((v) => v.approved) && <p>No clinics have been approved yet.</p>}
      <h2>Appointment history</h2>
      {data.history.map((a) => (
        <section className="panel" key={a.id}>
          <strong>
            {data.vets.find((v) => v.id === a.appointment_slots?.vet_id)?.clinic} ·{' '}
            {new Date(a.appointment_slots?.starts_at).toLocaleString()}
          </strong>
          <p>
            {a.reason} · {a.status}
          </p>
          {['Requested', 'Confirmed'].includes(a.status) && (
            <div className="flow mt-2">
              {a.owner_id !== uid && (
                <button
                  onClick={() => change(a.id, a.status === 'Requested' ? 'Confirmed' : 'Completed')}
                >
                  {a.status === 'Requested' ? 'Accept' : 'Complete'}
                </button>
              )}
              <button className="secondary" onClick={() => change(a.id, 'Cancelled')}>
                Cancel
              </button>
            </div>
          )}
        </section>
      ))}
    </div>
  )
}
type Post = {
  area?: string
  id: string
  body: string
  author: string
  category: string
  parent_id: string
  created_at: string
  post_likes: { user_id: string }[]
  post_reports: { post_id: string }[]
}
export function Community() {
  const admin = useAuth().profile?.role === 'admin'
  const [filter, set] = useState('')
  const { data, act, busy, status, uid, reload } = useWorkspace<Post[]>(
    [],
    async () =>
      (await read(
        db
          .from('posts')
          .select('*,post_likes(user_id),post_reports(post_id)')
          .order('created_at', { ascending: false }),
      )) || [],
  )
  const compose = (parent_id?: string) => (
    <Form
      busy={busy}
      label={parent_id ? 'Reply' : 'Publish'}
      submit={(f, form) =>
        act(async () => {
          await read(
            db.from('posts').insert({
              body: field(f, 'body'),
              area: field(f, 'area') || null,
              category: field(f, 'category') || 'Reply',
              parent_id,
            }),
          )
          form.reset()
        })
      }
    >
      {!parent_id && (
        <select aria-label="Topic" name="category">
          {[
            'Story',
            'Nutrition',
            'Grooming',
            'Training',
            'Lost',
            'Found',
            ...(admin ? ['Article'] : []),
          ].map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      )}
      {!parent_id && (
        <input
          name="area"
          placeholder="Optional area for lost & found · never a home address"
          maxLength={90}
        />
      )}
      <textarea
        aria-label="Message"
        name="body"
        required
        maxLength={1500}
        placeholder="Share a tip or story. Keep private details out of public posts."
      />
    </Form>
  )
  function actions(p: Post) {
    const liked = p.post_likes.some((l) => l.user_id === uid)
    return (
      <div className="flow my-2">
        <button
          className="secondary"
          onClick={() =>
            act(() =>
              read(
                liked
                  ? db.from('post_likes').delete().eq('post_id', p.id).eq('user_id', uid)
                  : db.from('post_likes').insert({ post_id: p.id }),
              ),
            )
          }
        >
          {liked ? 'Unlike' : 'Like'} · {p.post_likes.length}
        </button>
        {(admin || p.author === uid) && (
          <button
            className="secondary"
            onClick={() =>
              confirm('Remove this message and its replies?') &&
              act(() => read(db.from('posts').delete().eq('id', p.id)))
            }
          >
            Remove
          </button>
        )}
        {admin ? (
          p.post_reports.length > 0 && (
            <button
              onClick={() => act(() => read(db.from('post_reports').delete().eq('post_id', p.id)))}
            >
              Dismiss {p.post_reports.length} reports
            </button>
          )
        ) : (
          <button
            className="secondary"
            onClick={() =>
              act(async () => {
                await read(db.from('post_reports').insert({ post_id: p.id }))
                alert('Sent for review')
              })
            }
          >
            Report
          </button>
        )}
      </div>
    )
  }
  return (
    <div className="kit max-w-3xl mx-auto">
      <div className="flow justify-between">
        <h1>Community</h1>
        <button onClick={reload}>Refresh</button>
      </div>
      {status}
      <section className="panel">{compose()}</section>
      <input
        aria-label="Search posts"
        placeholder="Search posts or topics"
        value={filter}
        onChange={(e) => set(e.target.value)}
      />
      {data
        .filter(
          (p) =>
            !p.parent_id && (p.category + ' ' + p.body).toLowerCase().includes(filter.toLowerCase()),
        )
        .map((p) => (
          <article className="panel" key={p.id}>
            {p.id.startsWith('dec02126-0004-') && (
              <div className="flow mb-3">
                <img
                  className="rounded-full size-12 object-cover"
                  src={'/showcase/pet-' + (1 + ((Number(p.id.slice(-4)) - 1) % 8)) + '.jpg'}
                  alt=""
                />
                <b>
                  {
                    ['Luna', 'Bruno', 'Milo', 'Koda', 'Oreo', 'Maple', 'Misty', 'Shadow'][
                      (Number(p.id.slice(-4)) - 1) % 8
                    ]
                  }
                  ’s family
                </b>
                <small>Demo</small>
              </div>
            )}
            <small>
              {p.category} · {new Date(p.created_at).toLocaleString()} {p.author === uid ? ' · You' : ''}
            </small>
            <p className="my-3 whitespace-pre-wrap">{p.body}</p>
            {p.area && (
              <a
                className="underline"
                href={'https://www.openstreetmap.org/search?query=' + encodeURIComponent(p.area)}
                target="_blank"
                rel="noreferrer"
              >
                Map · {p.area}
              </a>
            )}
            {actions(p)}
            {data
              .filter((r) => r.parent_id === p.id)
              .reverse()
              .map((r) => (
                <div key={r.id} className="pl-4 border-l border-slate-200">
                  {r.body}
                  {actions(r)}
                </div>
              ))}
            <details>
              <summary>Write a comment</summary>
              {compose(p.id)}
            </details>
          </article>
        ))}
    </div>
  )
}
