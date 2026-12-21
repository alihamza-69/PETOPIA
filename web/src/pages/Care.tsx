import { useState } from 'react'
import { Link } from 'react-router-dom'
import { QRCodeSVG } from 'qrcode.react'
import { db, read, useWorkspace, Form, field, day } from '../components/Workspace'
import { fetchMyPets } from '../services/api'
import { formatPrice } from '../services/supabase'
import type { Pet } from '../types'
type Entry = {
  id: string
  pet_id: string
  kind: string
  day: string
  at_time: string
  title: string
  amount: number
  document_path: string
  done: boolean
}
const kinds = [
  'Meal',
  'Vaccination',
  'Medication',
  'Weight',
  'Expense',
  'Grooming',
  'Visit',
  'Refill',
  'Record',
]
const scheduled = (e: Entry) => !['Weight', 'Expense', 'Record', 'Scan'].includes(e.kind)
export function Care() {
  const [selected, select] = useState(new URLSearchParams(location.search).get('pet') || ''),
    [kind, choose] = useState('Meal'),
    [filter, filterBy] = useState(''),
    [month, setMonth] = useState(day().slice(0, 7))
  const { uid, data, status, act, busy } = useWorkspace<{ pets: Pet[]; entries: Entry[] }>(
    { pets: [], entries: [] },
    async (uid) => ({
      pets: await fetchMyPets(uid),
      entries: (await read(db.from('care_entries').select('*').order('day').order('at_time'))) || [],
    }),
  )
  const pet = data.pets.find((p) => p.id === selected) || data.pets[0]
  if (!pet)
    return (
      <div className="kit">
        <h1>Care journal</h1>
        {status}
        {!busy && (
          <Link className="action" to="/owner/pets">
            Add a pet first
          </Link>
        )}
      </div>
    )
  const entries = data.entries.filter((e) => e.pet_id === pet.id),
    weights = entries.filter((e) => e.kind === 'Weight').slice(-8),
    due = entries.filter((e) => scheduled(e) && !e.done && e.day <= day())
  const amount = entries
    .filter((e) => e.kind === 'Expense' && e.day.startsWith(month))
    .reduce((s, e) => s + e.amount, 0)
  const records = db.storage.from('pet-records')
  return (
    <div className="kit">
      <div className="flow justify-between">
        <h1>Care journal</h1>
        <select
          style={{ width: 'auto' }}
          aria-label="Active pet"
          value={pet.id}
          onChange={(e) => select(e.target.value)}
        >
          {data.pets.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      {status}
      <div className="tiles">
        <section className="panel">
          <h2>Pet passport</h2>
          <div className="flow mt-3">
            <QRCodeSVG
              size={90}
              marginSize={3}
              value={JSON.stringify({ id: pet.id, name: pet.name, species: pet.species })}
            />
            <div>
              <b>{pet.name}</b>
              <p>
                {pet.species} · {pet.breed}
              </p>
              <p>
                {pet.age} yr · {weights[weights.length - 1]?.amount || pet.weight} kg
              </p>
            </div>
          </div>
          <p className="my-2">Allergies · {pet.allergies || 'Unspecified'}</p>
          <small>QR includes ID, name and species only.</small>
          <p>
            <button className="secondary mt-2" onClick={() => window.print()}>
              Print / PDF
            </button>
          </p>
        </section>
        <section className="panel">
          <h2>Weight · kg</h2>
          <div className="flex items-end gap-2 h-36">
            {weights.length
              ? weights.map((e) => (
                  <div key={e.id} className="flex-1 text-center text-xs" title={e.day}>
                    {e.amount}
                    <div
                      className="rounded-t bg-blue-600"
                      style={{ height: (90 * e.amount) / Math.max(...weights.map((x) => x.amount)) }}
                    />
                    {e.day.slice(5)}
                  </div>
                ))
              : 'Log a weight to start your chart.'}
          </div>
        </section>
        <section className="panel">
          <h2>Monthly expenses</h2>
          <p className="text-2xl my-3 font-bold">{formatPrice(amount)}</p>
          <input
            type="month"
            aria-label="Expense month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <p className="mt-4">{due.length} tasks due today or overdue</p>
        </section>
      </div>
      {due.map((e) => (
        <div key={e.id} className="panel flow justify-between">
          <b>
            {e.day} · {e.kind} · {e.title}
          </b>
          <button
            onClick={() =>
              act(() => read(db.from('care_entries').update({ done: true }).eq('id', e.id)))
            }
          >
            Mark done
          </button>
        </div>
      ))}
      <div className="grid gap-4 lg:grid-cols-[minmax(260px,1fr)_2fr]">
        <section className="panel h-fit no-print">
          <h2 className="mb-3">Add an entry</h2>
          <Form
            busy={busy}
            label="Save entry"
            submit={(f, form) =>
              act(async () => {
                const title = field(f, 'title')
                if (!title) throw Error('Add a short description.')
                const file = f.get('file') as File
                let path = null
                if (file?.size) {
                  path = uid + '/' + crypto.randomUUID()
                  await read(records.upload(path, file))
                }
                const row = {
                  pet_id: pet.id,
                  kind,
                  title,
                  day: field(f, 'day'),
                  at_time: field(f, 'time') || null,
                  amount: Number(field(f, 'amount')) || null,
                  document_path: path,
                }
                const repeat = Number(field(f, 'repeat')) || 1
                const rows = Array.from({ length: repeat }, (_, i) => ({
                  ...row,
                  day: new Date(Date.parse(row.day) + i * 86400000).toISOString().slice(0, 10),
                }))
                try {
                  await read(db.from('care_entries').insert(rows))
                } catch (e) {
                  if (path) await records.remove([path])
                  throw e
                }
                form.reset()
                choose('Meal')
                filterBy('')
              })
            }
          >
            <label>
              Type
              <select value={kind} onChange={(e) => choose(e.target.value)}>
                {kinds.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Details
              <input
                name="title"
                maxLength={300}
                required
                placeholder={kind === 'Meal' ? 'Food and planned portion' : 'Description'}
              />
            </label>
            <label>
              Date
              <input type="date" required name="day" defaultValue={day()} />
            </label>
            {['Weight', 'Expense'].includes(kind) ? (
              <label>
                {kind === 'Weight' ? 'Weight in kg' : 'Amount in PKR'}
                <input required name="amount" type="number" min=".01" step=".01" />
              </label>
            ) : kind === 'Record' ? (
              <label>
                Private file · PDF, JPG or PNG up to 5 MB
                <input name="file" type="file" accept="application/pdf,image/jpeg,image/png" />
              </label>
            ) : (
              <label>
                Reminder time
                <input name="time" type="time" />
              </label>
            )}
            {kind === 'Meal' && (
              <label>
                Repeat daily for
                <select name="repeat">
                  {[1, 7, 14, 30].map((n) => (
                    <option key={n} value={n}>
                      {n} days
                    </option>
                  ))}
                </select>
              </label>
            )}
          </Form>
        </section>
        <section className="panel">
          <h2>Schedule & history</h2>
          <select
            aria-label="Filter entries"
            className="my-3"
            value={filter}
            onChange={(e) => filterBy(e.target.value)}
          >
            <option value="">All activities</option>
            {[...kinds, 'Scan'].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          {!entries.length && <p>Your first record will appear here.</p>}
          {entries
            .filter((e) => !filter || e.kind === filter)
            .map((e) => (
              <div key={e.id} className="py-3 border-t border-slate-200">
                <small>
                  {e.day} {e.at_time?.slice(0, 5)} · {e.kind} {e.done ? '✓' : ''}
                </small>
                <p>
                  {e.title}{' '}
                  {e.amount ? (e.kind === 'Expense' ? formatPrice(e.amount) : e.amount + ' kg') : ''}
                </p>
                <div className="flow mt-2 no-print">
                  {e.document_path && (
                    <button
                      onClick={() =>
                        act(async () => {
                          const r = await read(records.createSignedUrl(e.document_path, 90))
                          if (r) window.location.assign(r.signedUrl)
                        })
                      }
                    >
                      View file
                    </button>
                  )}
                  <button
                    className="secondary"
                    onClick={() =>
                      confirm('Remove this entry?') &&
                      act(async () => {
                        if (e.document_path) await read(records.remove([e.document_path]))
                        await read(db.from('care_entries').delete().eq('id', e.id))
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
        </section>
      </div>
    </div>
  )
}
