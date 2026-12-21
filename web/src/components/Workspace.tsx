import { useState, useEffect, useCallback, type ReactNode } from 'react'
import { supabase as db } from '../services/supabase'
import { useAuth } from '../context/AuthContext'
import { Bell, RefreshCw } from 'lucide-react'
import { Alert } from './UI'
export { db }
export function day(d = new Date()) {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export function field(f: FormData, k: string) {
  return String(f.get(k) ?? '').trim()
}
export async function read<T>(q: PromiseLike<{ data: T | null; error: { message: string } | null }>) {
  const r = await q
  if (r.error) throw Error(r.error.message)
  return r.data
}
export function useWorkspace<T>(initial: T, load: (id: string) => Promise<T>, key = '') {
  const { user } = useAuth()
  const [data, set] = useState(initial),
    [busy, wait] = useState(true),
    [error, fail] = useState('')
  const [version, bump] = useState(0)
  const reload = useCallback(() => bump((n) => n + 1), [])
  useEffect(() => {
    let active = true
    wait(true)
    fail('')
    load(user?.id || '')
      .then((x) => {
        if (active) set(x)
      })
      .catch((e) => {
        if (active) fail(e.message)
      })
      .finally(() => {
        if (active) wait(false)
      })
    return () => {
      active = false
    }
  }, [version, user?.id, key])
  async function act(task: () => Promise<unknown>) {
    if (busy) return
    wait(true)
    fail('')
    try {
      await task()
      reload()
    } catch (e) {
      fail(e instanceof Error ? e.message : 'Please retry')
      wait(false)
    }
  }
  const status = error ? (
    <Alert tone="error">
      {error} <button onClick={reload}>Retry</button>
    </Alert>
  ) : busy ? (
    <div role="status" aria-label="Loading" className="h-2 rounded-full bg-slate-200 animate-pulse" />
  ) : null
  return { data, act, busy, status, reload, uid: user?.id || '' }
}
export function Form({
  children,
  submit,
  label,
  busy = false,
}: {
  children: ReactNode
  submit: (data: FormData, form: HTMLFormElement) => void
  label: string
  busy?: boolean
}) {
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        submit(new FormData(e.currentTarget), e.currentTarget)
      }}
    >
      {children}
      <button disabled={busy}>{label}</button>
    </form>
  )
}
type Notice = { id: string; message: string; seen: boolean; created_at: string }
export function Bulletin() {
  const { data } = useWorkspace<string>(
    '',
    async () =>
      (
        await read<{ announcement: string }>(
          db.from('platform_settings').select('announcement').single(),
        )
      )?.announcement || '',
  )
  return data ? <p className="panel mb-4">{data}</p> : null
}
export function CareSummary() {
  const { data, status } = useWorkspace<{ title: string; day: string; kind: string; at_time: string }[]>(
    [],
    async () =>
      (await read(
        db
          .from('care_entries')
          .select('title,day,kind,at_time')
          .in('kind', ['Meal', 'Refill', 'Visit', 'Medication', 'Grooming', 'Vaccination'])
          .eq('done', false)
          .order('day')
          .order('at_time')
          .limit(4),
      )) || [],
  )
  return (
    <section className="panel mt-5">
      <h2 className="font-bold text-lg">Care reminders</h2>
      {status}
      {data.length ? (
        data.map((e, i) => (
          <p key={i} className="py-2 text-sm">
            <strong>
              {e.day < day() ? 'Overdue · ' : e.day === day() ? 'Today · ' : ''}
              {e.kind}
            </strong>{' '}
            · {e.title} · {e.day} {e.at_time?.slice(0, 5)}
          </p>
        ))
      ) : (
        <p>Plan a meal, refill or vaccination in your care journal.</p>
      )}
    </section>
  )
}
export function Inbox() {
  const { user } = useAuth(),
    [open, toggle] = useState(false)
  const { data, reload, act, status, uid } = useWorkspace<Notice[]>(
    [],
    async () =>
      (await read(
        db.from('notifications').select('*').order('created_at', { ascending: false }).limit(25),
      )) || [],
  )
  useEffect(() => {
    if (!user) return
    const channel = db
      .channel('notices-' + uid)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'recipient=eq.' + uid },
        reload,
      )
      .subscribe()
    return () => {
      void db.removeChannel(channel)
    }
  }, [user, uid, reload])
  return (
    <div className="relative">
      <button
        aria-label="Notifications"
        onClick={() => {
          toggle(!open)
          reload()
        }}
        className="flex gap-1 p-2"
      >
        <Bell size={19} />
        {data.filter((n) => !n.seen).length || ''}
      </button>
      {open && (
        <section className="absolute left-0 top-full z-50 max-h-[55vh] w-56 overflow-auto rounded-xl border border-slate-200 bg-white p-3 shadow-lg text-sm">
          <div className="flow">
            <button
              onClick={() =>
                void act(() =>
                  read(db.from('notifications').update({ seen: true }).eq('recipient', uid)),
                )
              }
            >
              Mark all read
            </button>
            <button aria-label="Refresh notifications" onClick={reload}>
              <RefreshCw size={15} />
            </button>
          </div>
          {status}
          {!data.length && 'No recent updates'}
          {data.map((n) => (
            <p key={n.id} className={'py-2 ' + (n.seen ? '' : 'font-bold')}>
              {n.message}
            </p>
          ))}
        </section>
      )}
    </div>
  )
}
