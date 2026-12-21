import { useAuth } from '../context/AuthContext'
import { useState } from 'react'
import { db, read, useWorkspace, Form, field, day } from '../components/Workspace'
import { fetchMyPets, fetchMyOrders, generateAiRecommendation } from '../services/api'
import type { Pet } from '../types'
import { Link } from 'react-router-dom'
import { ScanLine } from 'lucide-react'
export function Scanner() {
  const uid = useAuth().user!.id
  const { data, status, busy, act } = useWorkspace<Pet[]>([], (uid) => fetchMyPets(uid))
  const [id, setPet] = useState(''),
    [text, setText] = useState(''),
    [checked, check] = useState(false),
    [feedback, say] = useState('')
  const [chat, talk] = useState<{ q: string; a: string }[]>([])
  const pet =
    data.find((p) => p.id === id) ||
    data.find((p) => p.name === 'Luna' && p.image_url?.includes('/showcase/')) ||
    data[0]
  if (!pet)
    return (
      <div className="kit">
        <h1>Label scanner</h1>
        {status}
        {!busy && (
          <Link className="action" to="/owner/pets">
            Create a pet profile first
          </Link>
        )}
      </div>
    )
  const allergies = pet.allergies
    .toLowerCase()
    .split(/[,;/\n]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 1 && !['none', 'nil', 'no allergies'].includes(t))
  const matches = allergies.filter((a) => text.toLowerCase().includes(a))
  async function scan(file: File) {
    check(false)
    setText('')
    say('')
    if (file.size > 8 * 1024 * 1024) throw Error('Choose an image under 8 MB.')
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('eng')
    try {
      const result = await worker.recognize(file)
      setText(result.data.text.slice(0, 4000))
      say('Review the extracted text and correct any errors.')
    } finally {
      await worker.terminate()
    }
  }
  async function answer(q: string) {
    if (/food|recommend|suggest|kibble/i.test(q)) {
      const result = await generateAiRecommendation(pet.id)
      return result.recommendation_result.recommendations
        .map((r) => r.name + ' — ' + r.reason)
        .join('\n')
    }
    if (/order|deliver/i.test(q)) {
      const orders = await fetchMyOrders(uid)
      return (
        orders
          .slice(0, 3)
          .map((o) => '#' + o.id.slice(0, 8) + ' · ' + o.order_status)
          .join('\n') || 'No orders yet.'
      )
    }
    if (/vaccin|due|care|meal|remind/i.test(q)) {
      const rows = await read(
        db
          .from('care_entries')
          .select('title,day,kind')
          .eq('pet_id', pet.id)
          .in(
            'kind',
            /vaccin/i.test(q)
              ? ['Vaccination']
              : ['Meal', 'Refill', 'Medication', 'Visit', 'Vaccination', 'Grooming'],
          )
          .eq('done', false)
          .order('day')
          .limit(4),
      )
      return rows?.map((r) => r.day + ' · ' + r.title).join('\n') || 'No upcoming reminders recorded.'
    }
    if (/allerg/i.test(q)) return 'Profile allergy notes · ' + (pet.allergies || 'Not recorded')
    return 'Ask about food suggestions, allergies, orders or care reminders. For health concerns, contact a veterinarian.'
  }
  return (
    <div className="kit">
      <h1>Label scanner & assistant</h1>
      <label>
        Pet
        <select
          disabled={busy}
          value={pet.id}
          onChange={(e) => {
            setPet(e.target.value)
            talk([])
            check(false)
            say('')
          }}
        >
          {data.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      {status}
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel grid gap-4 h-fit">
          <h2 className="flow">
            <ScanLine /> Read a food label
          </h2>
          <p>
            Upload a clear English label or type the ingredients. Image recognition runs in your browser.
          </p>
          <div className="flow rounded-xl border border-slate-200 p-3">
            <a href="/showcase/label-6.png" target="_blank" rel="noreferrer">
              <img
                className="w-24 rounded-lg"
                src="/showcase/label-6.png"
                alt="Sample chicken recipe label"
              />
            </a>
            <button
              className="secondary"
              disabled={busy}
              onClick={() =>
                act(async () => {
                  const res = await fetch('/showcase/label-6.png')
                  if (!res.ok) throw Error('Sample unavailable')
                  await scan(new File([await res.blob()], 'sample.png', { type: 'image/png' }))
                })
              }
            >
              Scan sample label
            </button>
          </div>
          <input
            type="file"
            disabled={busy}
            accept="image/*"
            aria-label="Label photo"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void act(() => scan(file))
            }}
          />
          <label>
            Review ingredients
            <textarea
              rows={7}
              disabled={busy}
              value={text}
              maxLength={4000}
              onChange={(e) => {
                setText(e.target.value)
                check(false)
                say('')
              }}
            />
          </label>
          {feedback && <p role="status">{feedback}</p>}
          <button disabled={busy || !text.trim()} onClick={() => check(true)}>
            Check listed allergies
          </button>
          {checked && (
            <>
              <strong>
                {!allergies.length
                  ? 'No allergies recorded'
                  : matches.length
                    ? 'Possible conflicts · ' + matches.join(', ')
                    : 'No exact allergy terms found'}
              </strong>
              <p>Text matching can miss aliases and incomplete labels. This does not confirm safety.</p>
              <button
                onClick={() =>
                  act(async () => {
                    await read(
                      db
                        .from('care_entries')
                        .insert({ kind: 'Scan', day: day(), title: text, pet_id: pet.id }),
                    )
                    say('Saved to your care journal')
                    check(false)
                  })
                }
              >
                Save reviewed text
              </button>
              <Link className="underline" to="/owner/recommendations">
                Find alternatives
              </Link>
            </>
          )}
        </section>
        <section className="panel grid gap-4 h-fit">
          <h2>Ask about {pet.name}</h2>
          <small>
            AI food picks and answers from your saved records. No diagnosis or prescriptions.
          </small>
          <div className="flow">
            {['Show care reminders', 'Check my orders', 'Suggest food', 'Show allergies'].map((q) => (
              <button
                key={q}
                className="secondary"
                disabled={busy}
                onClick={() =>
                  act(async () => {
                    const a = await answer(q)
                    talk((old) => [...old, { q, a }])
                  })
                }
              >
                {q}
              </button>
            ))}
          </div>
          {chat.map(({ q, a }, i) => (
            <div key={i}>
              <b>{q}</b>
              <p className="whitespace-pre-line mt-2">{a}</p>
            </div>
          ))}
          <Form
            label="Ask"
            busy={busy}
            submit={(f, form) =>
              act(async () => {
                const q = field(f, 'q')
                const a = await answer(q)
                talk((old) => [...old, { q, a }])
                form.reset()
              })
            }
          >
            <input
              name="q"
              required
              placeholder="Suggest food or show my reminders"
              aria-label="Question"
            />
          </Form>
        </section>
      </div>
    </div>
  )
}
