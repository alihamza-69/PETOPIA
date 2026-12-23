import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { House, Store, Stethoscope } from 'lucide-react'
import { Form, db, field, read, useWorkspace } from '../components/Workspace'
import { formatPrice } from '../services/supabase'
import './stays.css'

export type Application = {
  id: string
  kind: 'host' | 'vet'
  title: string
  city: string
  summary: string
  fee: number
  capacity: number
  species: string
  status: string
  reason: string
  details: Record<string, string>
  documents: Record<string, string>
}
const files = db.storage.from('service-files')
export async function upload(uid: string, folder: string, file: File) {
  const ext: Record<string, string> = {
    'image/png': 'png',
    'image/jpeg': 'jpg',
    'application/pdf': 'pdf',
  }
  if (
    !file?.size ||
    file.size > 5242880 ||
    !ext[file.type] ||
    (folder !== 'documents' && file.type === 'application/pdf')
  )
    throw Error('Use a JPG or PNG up to 5 MB. PDFs are accepted for documents.')
  const path = uid + '/' + folder + '/' + crypto.randomUUID() + '.' + ext[file.type]
  await read(files.upload(path, file))
  return path
}
export function PrivateFile({
  path,
  label,
  image = false,
}: {
  path: string
  label: string
  image?: boolean
}) {
  const local = /^\/showcase\/(stay-[0-3]|pet-[1-8])\.jpg$/.test(path)
  const [url, set] = useState(local ? path : '')
  const [error, fail] = useState(false)
  useEffect(() => {
    if (local) {
      set(path)
      return
    }
    let active = true
    set('')
    fail(false)
    const load = () =>
      files.createSignedUrl(path, 120).then(({ data }) => {
        if (active) {
          set(data?.signedUrl || '')
          fail(!data)
        }
      })
    void load()
    const timer = setInterval(load, 105000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [path, local])
  if (!url)
    return (
      <small>
        {label} · {error ? 'Unavailable' : 'Loading…'}
      </small>
    )
  return (
    <a className={image ? '' : 'underline'} href={url} target="_blank" rel="noreferrer">
      {image ? <img className="stay-photo" src={url} alt={label} /> : label}
    </a>
  )
}
const applications = async () =>
  (await read<Application[]>(
    db.from('service_applications').select('*').order('updated_at', { ascending: false }),
  )) || []
const common = ['ID front', 'ID back', 'Selfie', 'Address proof']
const documents = {
  host: [...common, 'Room photo'],
  vet: [...common, 'Qualification', 'Registration'],
}
const names = { host: 'Pet hosting', vet: 'Vet clinic' }
export function Services() {
  const { data, uid, reload, busy, act, status } = useWorkspace<{
    shop: string
    apps: Application[]
  }>({ shop: '', apps: [] }, async (id) => ({
    shop:
      (
        await read<{ approval_status: string }>(
          db.from('vendor_profiles').select('approval_status').eq('user_id', id).maybeSingle(),
        )
      )?.approval_status || '',
    apps: await applications(),
  }))
  const [kind, select] = useState<'host' | 'vet' | null>(null)
  const current = data.apps.find((a) => a.kind === kind)
  const host = kind === 'host'
  return (
    <div className="kit stays">
      <div className="flow justify-between">
        <h1>My services</h1>
        <button className="secondary" onClick={reload}>
          Refresh
        </button>
      </div>
      <p>One vendor account, three services. Each application is reviewed separately.</p>
      {status}
      <div className="tiles">
        <section className="panel service-card">
          <Store />
          <h2>Pet store</h2>
          <span className="stay-tag">{data.shop || 'Not started'}</span>
          <p>List food, manage stock and track customer orders.</p>
          <Link
            className="action"
            to={data.shop === 'approved' ? '/vendor/store' : '/vendor/profile'}
          >
            {data.shop === 'approved'
              ? 'Open store'
              : data.shop
                ? 'Review profile'
                : 'Apply for store'}
          </Link>
        </section>
        {(['vet', 'host'] as const).map((k) => {
          const a = data.apps.find((row) => row.kind === k)
          return (
            <section className="panel service-card" key={k}>
              {k === 'vet' ? <Stethoscope /> : <House />}
              <h2>{names[k]}</h2>
              <span className="stay-tag">{a?.status || 'Not started'}</span>
              <p>
                {a?.title ||
                  (k === 'vet'
                    ? 'Offer consultations and publish appointment slots.'
                    : 'Host pets overnight and share care updates.')}
              </p>
              {a?.reason && <p className="stay-alert">{a.reason}</p>}
              {a?.status === 'Approved' ? (
                <Link className="action" to={k === 'host' ? '/vendor/stays' : '/vendor/visits'}>
                  {k === 'host' ? 'Manage stays' : 'Manage clinic'}
                </Link>
              ) : (
                <button
                  disabled={busy || a?.status === 'Pending' || a?.status === 'Suspended'}
                  onClick={() => select(k)}
                >
                  {a?.status === 'Pending'
                    ? 'In review'
                    : a?.status === 'Suspended'
                      ? 'Suspended'
                      : a
                        ? 'Revise application'
                        : 'Apply now'}
                </button>
              )}
            </section>
          )
        })}
      </div>
      {kind && (
        <section className="panel" key={kind}>
          <div className="flow justify-between">
            <h2>{names[kind]} application</h2>
            <button className="secondary" onClick={() => select(null)}>
              Close
            </button>
          </div>
          <p className="stay-alert">
            FYP demonstration. Use fictional details and sample documents only. Do not upload real
            identity documents.
          </p>
          <Form
            busy={busy}
            label="Submit for admin review"
            submit={(f) =>
              act(async () => {
                const info: Record<string, string> = {},
                  docs: Record<string, string> = {}
                f.forEach((v, k) => {
                  if (typeof v === 'string') info[k] = v.trim()
                })
                await Promise.all(
                  documents[kind].map(async (k) => {
                    const file = f.get(k) as File
                    docs[k] = file.size
                      ? await upload(uid, k === 'Room photo' ? 'rooms' : 'documents', file)
                      : current!.documents[k]
                  }),
                )
                await read(db.rpc('submit_service', { p_kind: kind, p_info: info, p_docs: docs }))
                select(null)
              })
            }
          >
            <h3>1 · Private contact details</h3>
            <div className="tiles">
              {[
                ['name', 'Full name'],
                ['phone', 'Contact number'],
                ['address', 'Full address'],
              ].map(([k, l]) => (
                <label key={k}>
                  {l}
                  <input
                    name={k}
                    defaultValue={current?.details[k]}
                    required
                    minLength={k === 'phone' ? 7 : k === 'address' ? 4 : 2}
                    maxLength={140}
                  />
                </label>
              ))}
            </div>
            <h3>2 · Public listing</h3>
            <div className="tiles">
              <label>
                {host ? 'Hosting name' : 'Clinic name'}
                <input
                  name="title"
                  required
                  minLength={2}
                  maxLength={90}
                  defaultValue={current?.title}
                />
              </label>
              <label>
                City
                <input
                  name="city"
                  required
                  minLength={2}
                  maxLength={60}
                  defaultValue={current?.city}
                />
              </label>
              <label>
                {host ? 'Nightly price' : 'Consultation fee'} (PKR)
                <input
                  name="fee"
                  required
                  type="number"
                  min={1}
                  max={1000000}
                  defaultValue={current?.fee}
                />
              </label>
              {host && (
                <>
                  <label>
                    Capacity
                    <input
                      name="capacity"
                      required
                      type="number"
                      min={1}
                      max={20}
                      defaultValue={current?.capacity || 1}
                    />
                  </label>
                  <label>
                    Accepted pets
                    <select name="species" defaultValue={current?.species}>
                      <option>Both</option>
                      <option>Cat</option>
                      <option>Dog</option>
                    </select>
                  </label>
                </>
              )}
            </div>
            <label>
              {host ? 'Hosting experience, facilities and daily routine' : 'Specialty'}
              <textarea
                name="summary"
                required
                minLength={2}
                maxLength={host ? 300 : 100}
                defaultValue={current?.summary}
              />
            </label>
            <h3>3 · Review files</h3>
            <small>
              JPG, PNG or document PDF up to 5 MB. Only the room photo appears on the host listing.
            </small>
            <div className="tiles">
              {documents[kind].map((k) => (
                <label key={k}>
                  {k}
                  {current?.documents[k] ? ' · leave blank to keep existing file' : ''}
                  <input
                    type="file"
                    required={!current?.documents[k]}
                    name={k}
                    accept={'image/jpeg,image/png' + (k === 'Room photo' ? '' : ',application/pdf')}
                  />
                </label>
              ))}
            </div>
          </Form>
        </section>
      )}
    </div>
  )
}

export function Applications() {
  const { data, busy, act, status, reload } = useWorkspace<Application[]>([], applications)
  const [filter, set] = useState('All')
  return (
    <div className="kit stays">
      <h1>Service applications</h1>
      <div className="flow">
        <Link className="action" to="/admin/vendors">
          Store approvals
        </Link>
        <button className="secondary" onClick={reload}>
          Refresh
        </button>
        <label>
          Show
          <select value={filter} onChange={(e) => set(e.target.value)}>
            {['All', 'Pending', 'Approved', 'Changes requested', 'Suspended', 'Rejected'].map(
              (x) => (
                <option key={x}>{x}</option>
              ),
            )}
          </select>
        </label>
      </div>
      {status}
      {data
        .filter((a) => filter === 'All' || a.status === filter)
        .sort((a, b) => Number(b.status === 'Pending') - Number(a.status === 'Pending'))
        .map((a) => (
          <details className="panel" key={a.id}>
            <summary>
              {a.title} · {names[a.kind]} · {a.city} <span className="stay-tag">{a.status}</span>
            </summary>
            <p>
              {a.summary} · {formatPrice(a.fee)}{' '}
              {a.kind === 'host' && ' · ' + a.species + ' · Capacity ' + a.capacity}
            </p>
            <p>
              {a.details.name} · {a.details.phone} · {a.details.address}
            </p>
            {a.reason && <p>{a.reason}</p>}
            <div className="flow">
              {Object.entries(a.documents).map(([k, path]) => (
                <PrivateFile key={k} label={k} path={path} />
              ))}
            </div>
            {['Pending', 'Approved', 'Suspended'].includes(a.status) && (
              <Form
                busy={busy}
                label="Save decision"
                submit={(f) =>
                  act(() =>
                    read(
                      db.rpc('review_service', {
                        p_id: a.id,
                        p_status: field(f, 'decision'),
                        p_reason: field(f, 'reason'),
                      }),
                    ),
                  )
                }
              >
                <label>
                  Decision
                  <select name="decision" required defaultValue="">
                    <option value="">Choose decision</option>
                    {(a.status === 'Pending'
                      ? ['Approved', 'Changes requested', 'Rejected']
                      : a.status === 'Approved'
                        ? ['Suspended']
                        : ['Approved']
                    ).map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Reason (required except for approval)
                  <input name="reason" maxLength={500} />
                </label>
              </Form>
            )}
          </details>
        ))}
      {!busy && !data.length && <p>No service applications yet.</p>}
    </div>
  )
}
