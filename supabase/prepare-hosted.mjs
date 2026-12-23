// Map the local sequence to hosted migration IDs without rewriting production history.
import { mkdtempSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const root = mkdtempSync(join(tmpdir(), 'petopia-migrations-'))
const dest = join(root, 'supabase', 'migrations')
mkdirSync(dest, { recursive: true })
copyFileSync(new URL('config.toml', import.meta.url), join(root, 'supabase', 'config.toml'))
const ids = [
  '20261219191718',
  '20261219191744',
  '20261219191753',
  '20261219191805',
  '20261219192232',
  '20261221150100',
  '20261221150200',
  '20261221150300',
  '20261221234500',
  '20261222230000',
]
const input = new URL('migrations/', import.meta.url)
const files = readdirSync(input)
  .filter((s) => s.endsWith('.sql'))
  .sort()
if (files.length !== ids.length) throw Error('Check migration mapping')
files.forEach((f, i) => {
  if (!f.startsWith(String(i + 1).padStart(5, '0') + '_')) throw Error('Unexpected order')
  copyFileSync(new URL(f, input), join(dest, ids[i] + '_' + f))
})
console.log(root)
