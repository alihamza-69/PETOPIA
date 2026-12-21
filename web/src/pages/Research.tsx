import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
type Dataset = {
  products: { species: string; code: string; terms: string[] }[]
  source: string
  credit: string
  license: string
}
import { FlaskConical, ArrowUpRight } from 'lucide-react'

export default function Research() {
  const [species, choose] = useState('Cat'),
    [term, search] = useState(''),
    [avoid, exclude] = useState(''),
    [page, go] = useState(0)
  const [labels, load] = useState<Dataset>(),
    [error, fail] = useState(false)
  useEffect(() => {
    fetch('/label-features.json')
      .then((r) => r.json())
      .then(load)
      .catch(() => fail(true))
  }, [])
  if (!labels) return <p className="p-10">{error ? 'Dataset unavailable' : 'Loading labels…'}</p>
  const words = Array.from(new Set(labels.products.flatMap((p) => p.terms))).sort()
  const subset = labels.products.filter(
    (p) => p.species === species && (!term || p.terms.includes(term)),
  )
  const result = subset.filter((p) => !p.terms.includes(avoid))
  const top = words
    .map((w) => ({ w, count: result.filter((p) => p.terms.includes(w)).length }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)
  return (
    <div className="kit mx-auto max-w-6xl px-6 py-10">
      <span className="eyebrow justify-self-start">
        <FlaskConical size={18} /> Research demo
      </span>
      <h1>Explore {labels.products.length} food labels</h1>
      <p>
        Try ingredient filters on a separate dataset. These are partial text matches from multilingual
        labels. They cannot establish dietary suitability or confirm the absence of allergens.
      </p>
      <div className="tiles">
        <label>
          Species
          <select
            value={species}
            onChange={(e) => {
              choose(e.target.value)
              go(0)
            }}
          >
            <option>Cat</option>
            <option>Dog</option>
          </select>
        </label>
        <label>
          Include this term
          <select
            value={term}
            onChange={(e) => {
              search(e.target.value)
              go(0)
            }}
          >
            <option value="">Any ingredient</option>
            {words.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
        <label>
          Exclude this term
          <select
            value={avoid}
            onChange={(e) => {
              exclude(e.target.value)
              go(0)
            }}
          >
            <option value="">None</option>
            {words.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </select>
        </label>
      </div>
      <section className="panel">
        <h2>
          {result.length} matching records · {subset.length - result.length} excluded
        </h2>
        <p className="mb-3 text-sm">Most frequent terms · select a bar to filter</p>
        {top
          .filter((x) => x.count)
          .map((x) => (
            <button
              key={x.w}
              className="flow mb-1"
              style={{
                width: '100%',
                justifyContent: 'start',
                background: 'transparent',
                color: 'inherit',
              }}
              onClick={() => {
                search(x.w)
                go(0)
              }}
            >
              <span className="w-20 text-left">{x.w}</span>
              <span
                className="h-3 rounded-full bg-blue-600"
                style={{ width: (60 * x.count) / top[0].count + '%' }}
              />
              {x.count}
            </button>
          ))}
      </section>
      <div className="tiles">
        {result.slice(page * 8, page * 8 + 8).map((p) => (
          <a
            key={p.code}
            className="shortcut"
            href={'https://world.openpetfoodfacts.org/product/' + p.code}
            target="_blank"
            rel="noreferrer"
          >
            <small className="flow">
              {p.species} · {p.code} <ArrowUpRight size={14} />
            </small>
            <p className="mt-3 font-semibold">{p.terms.join(', ')}</p>
          </a>
        ))}
      </div>
      <div className="flow">
        <button disabled={!page} onClick={() => go(page - 1)}>
          Previous
        </button>
        <button disabled={(page + 1) * 8 >= result.length} onClick={() => go(page + 1)}>
          Next
        </button>
        <Link to="/marketplace">Back to marketplace</Link>
      </div>
      <small>
        Derived from{' '}
        <a className="underline" href={labels.source}>
          {labels.credit}
        </a>{' '}
        ·{' '}
        <a className="underline" href={labels.license}>
          ODbL 1.0
        </a>{' '}
        ·{' '}
        <a className="underline" href="/label-features.json" download>
          Download feature data
        </a>
      </small>
    </div>
  )
}
