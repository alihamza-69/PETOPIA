import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Form, db, read, field, useWorkspace } from '../components/Workspace'
import { useAuth } from '../context/AuthContext'
import { formatPrice } from '../services/supabase'
import { type Application, PrivateFile, upload } from './Services'
import { extractLabel, labelMatches } from '../services/label'
type Pet = { id: string; name: string; species: string }
type Host = Pick<
  Application,
  'id' | 'title' | 'summary' | 'city' | 'capacity' | 'fee' | 'species'
> & { room: string; spaces: number; reviews: { stars: number; body: string }[] }
type Task = {
  id: string
  task: string
  due_at: string
  done_at: string
  photo: string
  note: string
}
type Stay = {
  id: string
  pet_name: string
  host_name: string
  status: string
  payment: string
  starts: string
  ends: string
  nightly: number
  total: number
  extra_until: string
  issue: string
  resolution: string
  rating: number
  review: string
  stay_notes: { instructions: string } | null
  stay_events: { action: string; at_time: string }[]
  stay_tasks: Task[]
}
type Break = { id: string; starts: string; ends: string }
const date = (ms = Date.now()) => new Date(ms + 5 * 3600000).toISOString().slice(0, 10)
const today = () => date()
const next = (d: string) => (d ? new Date(Date.parse(d) + 86400000).toISOString().slice(0, 10) : '')
const stamp = (t: string) =>
  new Date(t).toLocaleString('en-PK', {
    timeZone: 'Asia/Karachi',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
const active = ['Confirmed', 'Received', 'Active', 'Ready']
function FindHost({
  pets,
  book,
  busy,
}: {
  pets: Pet[]
  book: (data: FormData) => void
  busy: boolean
}) {
  const [start, setStart] = useState(today),
    [end, setEnd] = useState(next(today())),
    [id, setPet] = useState(''),
    [city, setCity] = useState(''),
    [limit, setLimit] = useState(''),
    [pref, setPref] = useState(''),
    [stars, setStars] = useState(0)
  const pet = pets.find((p) => p.id === id) || pets[0]
  const nights = (Date.parse(end) - Date.parse(start)) / 86400000
  const valid = start >= today() && nights >= 1 && nights <= 90
  const {
    data,
    status,
    busy: loading,
  } = useWorkspace<Host[]>(
    [],
    async () =>
      valid
        ? (await read<Host[]>(db.rpc('host_directory', { p_start: start, p_end: end }))) || []
        : [],
    start + end,
  )
  const words = [
    ...new Set(
      pref
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((t) => t.length > 2),
    ),
  ]
  const results = data
    .map((h) => {
      const average = h.reviews.reduce((t, r) => t + r.stars, 0) / (h.reviews.length || 1)
      const matched = words.filter((w) => h.summary.toLowerCase().includes(w))
      const score = Math.round(
        (100 *
          ((h.species === 'Both' ? 25 : 30) +
            (words.length ? (40 * matched.length) / words.length : 0) +
            (average ? 6 * average : 0))) /
          (30 + (words.length ? 40 : 0) + (average ? 30 : 0)),
      )
      return { h, average, matched, score }
    })
    .filter(
      ({ h, average }) =>
        h.spaces > 0 &&
        (!pet || h.species === 'Both' || h.species === pet.species) &&
        h.city.toLowerCase().includes(city.trim().toLowerCase()) &&
        (!limit || h.fee <= Number(limit)) &&
        average >= stars,
    )
    .sort((a, b) => b.score - a.score || a.h.fee - b.h.fee)
  return (
    <>
      <div className="panel grid gap-3">
        <div className="tiles">
          <label>
            Your pet
            <select value={pet?.id || ''} onChange={(e) => setPet(e.target.value)}>
              {pets.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.species}
                </option>
              ))}
            </select>
          </label>
          <label>
            Drop-off
            <input
              type="date"
              min={today()}
              value={start}
              onChange={(e) => {
                setStart(e.target.value)
                if (end <= e.target.value) setEnd(next(e.target.value))
              }}
            />
          </label>
          <label>
            Pickup
            <input
              type="date"
              min={next(start)}
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          <label>
            City
            <input placeholder="Any city" value={city} onChange={(e) => setCity(e.target.value)} />
          </label>
          <label>
            Max PKR per night
            <input
              type="number"
              min={1}
              placeholder="Any price"
              value={limit}
              onChange={(e) => setLimit(e.target.value)}
            />
          </label>
          <label>
            Minimum rating
            <select value={stars} onChange={(e) => setStars(Number(e.target.value))}>
              <option value={0}>Any rating</option>
              <option value={4}>4+ stars</option>
              <option value={5}>5 stars</option>
            </select>
          </label>
        </div>
        <label>
          Routine & facilities you prefer
          <input
            placeholder="Quiet room, playtime, garden…"
            value={pref}
            onChange={(e) => setPref(e.target.value)}
          />
        </label>
        <small>
          Matches consider species, words in the host’s description and available reviews. Confirm
          care needs directly before drop-off.
        </small>
      </div>
      {status}
      {!valid ? (
        <p>Choose 1–90 nights starting today or later.</p>
      ) : (
        !loading && (
          <>
            {!pet && (
              <Link className="action" to="/owner/pets">
                Add a pet to request a stay
              </Link>
            )}
            <h2>
              {results.length} available homes · {nights} night{nights === 1 ? '' : 's'}
            </h2>
            <div className="stay-grid">
              {results.map(({ h, average, score, matched }) => (
                <article className="panel service-card" key={h.id}>
                  <PrivateFile path={h.room} label={h.title + ' accommodation'} image />
                  <div className="flow justify-between">
                    <span className="stay-tag">Admin reviewed</span>
                    <b>{average ? '★ ' + average.toFixed(1) : 'New host'}</b>
                  </div>
                  <h2>{h.title}</h2>
                  <p>
                    {h.city} · {h.species === 'Both' ? 'Cats & dogs' : h.species + 's'} · {h.spaces}{' '}
                    open
                  </p>
                  <p>{h.summary}</p>
                  {pet && (
                    <small>
                      {score}% match for {pet.name}
                      {matched.length ? ' · ' + matched.join(', ') : ''}
                    </small>
                  )}
                  <b>
                    {formatPrice(h.fee)} / night · {formatPrice(nights * h.fee)} total
                  </b>
                  <details>
                    <summary>Reviews ({h.reviews.length})</summary>
                    {h.reviews.map((r, i) => (
                      <p key={i}>
                        {r.stars} ★ {r.body}
                      </p>
                    ))}
                  </details>
                  {pet && (
                    <details key={pet.id + start + end}>
                      <summary>Request a stay →</summary>
                      <Form busy={busy} label="Send booking request" submit={book}>
                        <input type="hidden" name="p_host" value={h.id} />
                        <input type="hidden" name="p_pet" value={pet.id} />
                        <input type="hidden" name="p_start" value={start} />
                        <input type="hidden" name="p_end" value={end} />
                        <label>
                          Feeding routine, belongings and pickup instructions
                          <textarea name="p_notes" required minLength={2} maxLength={800} />
                        </label>
                        <small>
                          After acceptance the host can see these instructions and {pet.name}’s
                          allergy notes until return.
                        </small>
                      </Form>
                    </details>
                  )}
                </article>
              ))}
            </div>
          </>
        )
      )}
    </>
  )
}
function LabelCheck({ allergies }: { allergies: string }) {
  const [text, set] = useState(''),
    [busy, wait] = useState(false),
    [warning, say] = useState('')
  async function scan(file?: File) {
    wait(true)
    set('')
    say('')
    try {
      set(await extractLabel(file || (await (await fetch('/showcase/label-6.png')).blob())))
    } catch {
      say('Unable to scan. Enter the ingredients below.')
    } finally {
      wait(false)
    }
  }
  const matches = labelMatches(allergies, text)
  return (
    <details>
      <summary>Check a food label</summary>
      <label>
        Label photo
        <input
          type="file"
          accept="image/*"
          disabled={busy}
          onChange={(e) => {
            if (e.target.files?.[0]) void scan(e.target.files[0])
          }}
        />
      </label>
      <button disabled={busy} className="secondary" onClick={() => void scan()}>
        {busy ? 'Scanning…' : 'Scan sample label'}
      </button>
      <label>
        Review ingredients
        <textarea value={text} onChange={(e) => set(e.target.value)} />
      </label>
      {warning}
      {text && (
        <p className="stay-alert">
          {matches.length
            ? 'Possible conflict · ' + matches.join(', ')
            : 'No recorded match. Check the original label and owner instructions.'}
        </p>
      )}
    </details>
  )
}
function Contact({ s, host }: { s: Stay; host: boolean }) {
  const { data, status } = useWorkspace<{
    address: string
    phone: string
    allergies: string
  } | null>(
    null,
    async () => await read(db.rpc('stay_contact', { p_stay: s.id }).maybeSingle()),
    s.status,
  )
  return (
    <div>
      {status}
      {data && (
        <>
          <p>
            Drop-off · {data.address} · {data.phone}
          </p>
          <p>Instructions · {s.stay_notes?.instructions}</p>
          <p>Recorded allergies · {data.allergies || 'None listed'}</p>
          {host && <LabelCheck allergies={data.allergies} />}
        </>
      )}
    </div>
  )
}

export function Boarding() {
  const role = useAuth().profile?.role,
    owner = role === 'owner',
    host = role === 'vendor',
    admin = role === 'admin'
  const [search, show] = useState(owner)
  const { uid, data, act, busy, status, reload } = useWorkspace<{
    stays: Stay[]
    pets: Pet[]
    app?: Application
    blocks: Break[]
  }>({ stays: [], pets: [], blocks: [] }, async (id) => {
    const apps = host
      ? await read<Application[]>(
          db.from('service_applications').select('*').eq('kind', 'host').eq('provider', id),
        )
      : []
    return {
      app: apps?.[0],
      stays:
        (await read<Stay[]>(
          db
            .from('stays')
            .select('*,stay_events(*),stay_tasks(*),stay_notes(instructions)')
            .order('created_at', { ascending: false }),
        )) || [],
      pets: owner
        ? (await read<Pet[]>(db.from('pets').select('id,name,species').eq('owner_id', id))) || []
        : [],
      blocks: host ? (await read<Break[]>(db.from('host_breaks').select('*'))) || [] : [],
    }
  })
  useEffect(() => {
    const timer = setInterval(() => {
      if (!document.hidden && !busy) reload()
    }, 60000)
    return () => clearInterval(timer)
  }, [reload, busy])
  const approved = data.app?.status === 'Approved'
  function calendar(start: string, end: string, remove?: string) {
    return act(() =>
      read(
        db.rpc('host_calendar', {
          p_host: data.app?.id,
          p_start: start,
          p_end: end,
          p_remove: remove || null,
        }),
      ),
    )
  }
  const sorted = [...data.stays].sort(
    (a, b) =>
      Number(!!b.issue) - Number(!!a.issue) ||
      Number(['Cancelled', 'Completed'].includes(a.status)) -
        Number(['Cancelled', 'Completed'].includes(b.status)),
  )
  return (
    <div className="kit stays">
      <div className="flow justify-between">
        <h1>{owner ? 'Pet stays' : admin ? 'Boarding & reports' : 'Pet hosting'}</h1>
        <button onClick={reload} className="secondary">
          Refresh
        </button>
      </div>
      <p>Overnight boarding · Pakistan time · All payments are simulated.</p>
      {owner && (
        <div className="flow">
          <button className={search ? '' : 'secondary'} onClick={() => show(true)}>
            Find a host
          </button>
          <button className={search ? 'secondary' : ''} onClick={() => show(false)}>
            My stays ({data.stays.length})
          </button>
        </div>
      )}
      {status}
      {host && !approved && !busy && (
        <Link to="/vendor" className="action">
          View hosting application
        </Link>
      )}
      {host && approved && (
        <>
          <div className="panel">
            <h2>{data.app?.title}</h2>
            <p>
              {data.app?.capacity} spaces · {formatPrice(data.app!.fee)} / night
            </p>
            <p>
              Released earnings ·{' '}
              {formatPrice(
                data.stays.filter((s) => s.payment === 'Released').reduce((n, s) => n + s.total, 0),
              )}
            </p>
            <details>
              <summary>Availability calendar</summary>
              <p>Block dates when you cannot host. The end date is open for new arrivals.</p>
              <Form
                busy={busy}
                label="Block nights"
                submit={(f) => calendar(field(f, 'start'), field(f, 'end'))}
              >
                <div className="tiles">
                  <label>
                    First night
                    <input type="date" min={today()} name="start" required />
                  </label>
                  <label>
                    Available again
                    <input type="date" min={next(today())} name="end" required />
                  </label>
                </div>
              </Form>
              {data.blocks.map((b) => (
                <div className="flow" key={b.id}>
                  Closed {b.starts} → {b.ends}
                  <button
                    disabled={busy}
                    className="secondary"
                    onClick={() => calendar(b.starts, b.ends, b.id)}
                  >
                    Reopen
                  </button>
                </div>
              ))}
              {data.stays
                .filter((s) => active.includes(s.status))
                .map((s) => (
                  <p key={s.id}>
                    {s.pet_name} · {s.starts} → {s.ends}
                  </p>
                ))}
            </details>
          </div>
        </>
      )}
      {owner && search ? (
        <FindHost
          pets={data.pets}
          busy={busy}
          book={(f) =>
            act(async () => {
              await read(db.rpc('request_stay', Object.fromEntries(f)))
              show(false)
              window.scrollTo(0, 0)
            })
          }
        />
      ) : (
        <>
          {admin && (
            <h2>
              {sorted.filter((s) => s.issue).length} open reports · {sorted.length} bookings
            </h2>
          )}
          {!busy && !sorted.length && <p className="panel">No stays yet.</p>}
          {sorted.map((s) => {
            const action = (name: string, f?: FormData) =>
              act(() =>
                read(
                  db.rpc('stay_action', {
                    p_id: s.id,
                    p_action: name,
                    p_note: f ? field(f, 'note') : '',
                    p_until: (f && field(f, 'until')) || null,
                    p_stars: (f && Number(field(f, 'stars'))) || null,
                  }),
                ),
              )
            const button = (name: string) => (
              <button disabled={busy} onClick={() => action(name)}>
                {name}
              </button>
            )
            const tasks = s.stay_tasks.sort((a, b) => a.due_at.localeCompare(b.due_at))
            const live = active.includes(s.status)
            return (
              <section className="panel grid gap-3" key={s.id}>
                <div className="flow justify-between">
                  <h2>
                    {s.pet_name} · {s.host_name}
                  </h2>
                  <span className="stay-tag">{s.status}</span>
                </div>
                <p>
                  {s.starts} → {s.ends} · {formatPrice(s.total)} · Payment {s.payment.toLowerCase()}
                </p>
                {live && !admin && <Contact s={s} host={host} />}
                {s.issue && (
                  <div className="stay-alert">
                    <b>Open report</b>
                    <p>{s.issue}</p>
                    {admin && (
                      <Form
                        label="Resolve report"
                        busy={busy}
                        submit={(f) => action(field(f, 'decision'), f)}
                      >
                        <label>
                          Decision
                          <select name="decision">
                            <option value="Resolve">
                              Close report · release only after return
                            </option>
                            <option value="Refund">Refund owner</option>
                          </select>
                        </label>
                        <label>
                          Resolution
                          <input name="note" required minLength={3} maxLength={600} />
                        </label>
                      </Form>
                    )}
                  </div>
                )}
                {s.resolution && <p>Admin response · {s.resolution}</p>}
                <div className="flow">
                  {host && approved && s.status === 'Requested' && button('Accept')}
                  {host &&
                    s.status === 'Confirmed' &&
                    s.starts <= today() &&
                    today() < s.ends &&
                    button('Pet received')}
                  {owner && s.status === 'Received' && button('Confirm handover')}
                  {host && s.status === 'Active' && button('Ready for pickup')}
                  {owner && s.status === 'Ready' && button('Pet received back')}
                  {!admin && !s.issue && ['Requested', 'Confirmed'].includes(s.status) && (
                    <button
                      disabled={busy}
                      className="secondary"
                      onClick={() => {
                        if (window.confirm('Cancel this reservation?')) void action('Cancel')
                      }}
                    >
                      Cancel
                    </button>
                  )}
                </div>
                {live && (
                  <small>
                    Confirm handover or return only after the physical exchange. Both accounts’
                    actions are recorded.
                  </small>
                )}
                {s.extra_until ? (
                  <div className="flow">
                    New pickup requested · {s.extra_until} ·{' '}
                    {formatPrice(
                      (s.nightly * (Date.parse(s.extra_until) - Date.parse(s.starts))) / 86400000,
                    )}{' '}
                    total
                    {host && (
                      <>
                        {approved && button('Approve extension')}
                        {button('Decline extension')}
                      </>
                    )}
                  </div>
                ) : (
                  owner &&
                  s.status === 'Active' && (
                    <details>
                      <summary>Extend stay · {formatPrice(s.nightly)} per night</summary>
                      <Form
                        busy={busy}
                        label="Request extension"
                        submit={(f) => action('Extend', f)}
                      >
                        <label>
                          New pickup
                          <input name="until" required type="date" min={next(s.ends)} />
                        </label>
                      </Form>
                    </details>
                  )
                )}
                {tasks.length > 0 && (
                  <details open={s.status === 'Active'}>
                    <summary>
                      Daily care · {tasks.filter((t) => t.done_at).length}/{tasks.length} updates
                    </summary>
                    {tasks.map((t) => (
                      <div key={t.id} className="stay-task">
                        <b>
                          {t.task} · {stamp(t.due_at)}
                        </b>
                        {t.done_at ? (
                          <>
                            <p>
                              ✓ {stamp(t.done_at)} · {t.note}
                            </p>
                            {t.photo && <PrivateFile path={t.photo} label="Care update" image />}
                          </>
                        ) : (
                          <>
                            {Date.parse(t.due_at) + 1800000 < Date.now() &&
                              s.status === 'Active' && <p className="stay-alert">Update overdue</p>}
                            {host &&
                              s.status === 'Active' &&
                              date(Date.parse(t.due_at)) <= today() && (
                                <Form
                                  label="Post update"
                                  busy={busy}
                                  submit={(f) =>
                                    act(async () => {
                                      const photo = f.get('photo') as File
                                      const path = photo.size
                                        ? await upload(uid, 'updates/' + s.id, photo)
                                        : null
                                      await read(
                                        db.rpc('complete_stay_task', {
                                          p_task: t.id,
                                          p_note: field(f, 'note'),
                                          p_photo: path,
                                        }),
                                      )
                                    })
                                  }
                                >
                                  <label>
                                    Activity or mood
                                    <input required name="note" maxLength={400} />
                                  </label>
                                  <label>
                                    Photo
                                    <input
                                      type="file"
                                      name="photo"
                                      accept="image/jpeg,image/png"
                                      required={t.task === 'Photo & mood'}
                                    />
                                  </label>
                                </Form>
                              )}
                          </>
                        )}
                      </div>
                    ))}
                  </details>
                )}
                <details>
                  <summary>Handover history</summary>
                  {s.stay_events
                    .sort((a, b) => a.at_time.localeCompare(b.at_time))
                    .map((e, i) => (
                      <p key={i}>
                        {stamp(e.at_time)} · {e.action}
                      </p>
                    ))}
                </details>
                {!admin && live && !s.issue && (
                  <details>
                    <summary>Report an issue</summary>
                    <p>In-app admin review only. This does not contact emergency services.</p>
                    <Form label="Report to admin" busy={busy} submit={(f) => action('Report', f)}>
                      <label>
                        What happened?
                        <textarea required minLength={3} maxLength={600} name="note" />
                      </label>
                    </Form>
                  </details>
                )}
                {s.rating ? (
                  <p>
                    {s.rating} ★ {s.review}
                  </p>
                ) : (
                  owner &&
                  s.status === 'Completed' && (
                    <Form label="Publish review" busy={busy} submit={(f) => action('Review', f)}>
                      <label>
                        Rating
                        <select name="stars">
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n}>{n}</option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Public review
                        <textarea name="note" maxLength={400} required />
                      </label>
                    </Form>
                  )
                )}
              </section>
            )
          })}
        </>
      )}
    </div>
  )
}
