import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  textSimilarities,
  hybridScore,
  preferenceScore,
  speciesMatch,
} from '../../supabase/functions/ai-recommendation/ranking.ts'
const sim = textSimilarities('salmon rice', ['salmon rice', 'beef', ''])
assert.ok(sim[0] > 0.99 && sim[1] === 0 && sim[2] === 0)
const { products } = JSON.parse(readFileSync(new URL('../public/label-features.json', import.meta.url)))
assert.ok(products.length >= 200)
const synonyms = {
  poulet: 'chicken',
  huhn: 'chicken',
  pollo: 'chicken',
  riz: 'rice',
  reis: 'rice',
  arroz: 'rice',
  saumon: 'salmon',
  lachs: 'salmon',
  maize: 'corn',
}
const normalize = (t) => synonyms[t] || t
const vocabulary = [
  'chicken',
  'salmon',
  'beef',
  'rice',
  'tuna',
  'poultry',
  'turkey',
  'lamb',
  'fish',
  'wheat',
]
const normalized = products.map((p) => ({ ...p, words: [...new Set(p.terms.map(normalize))] }))
const weights = new Map(normalized.flatMap((p) => p.words).map((t) => [t, 0]))
for (const [t] of weights)
  weights.set(
    t,
    1 + Math.log((products.length + 1) / (normalized.filter((p) => p.words.includes(t)).length + 1)),
  )
const dot = (a, b) => a.reduce((n, t) => n + (b.includes(t) ? (weights.get(t) || 1) ** 2 : 0), 0)
const totals = [0, 0, 0]
let n = 0
for (const species of ['Cat', 'Dog'])
  for (const want of vocabulary)
    for (const exclude of vocabulary) {
      if (want === exclude) continue
      const eligible = normalized.filter(
        (p) => speciesMatch(species, p.species, '') && !p.words.includes(exclude),
      )
      if (eligible.filter((p) => p.words.includes(want)).length < 5) continue
      n++
      const ranked = eligible.map((p) => {
        const exact = preferenceScore(want, p.terms.join(' '))
        const cosine = dot([want], p.words) / Math.sqrt(dot([want], [want]) * dot(p.words, p.words))
        return { ...p, scores: [exact, cosine, hybridScore(cosine, exact, undefined)] }
      })
      for (let i = 0; i < 3; i++) {
        const top = ranked
          .slice()
          .sort((a, b) => b.scores[i] - a.scores[i] || a.code.localeCompare(b.code))
          .slice(0, 5)
        assert.ok(top.every((p) => p.species === species && !p.words.includes(exclude)))
        totals[i] += top.filter((p) => p.words.includes(want)).length / 5
      }
    }
assert.ok(n >= 100)
assert.equal(speciesMatch('Cat', 'Dog', 'Cat food'), false)
assert.ok(hybridScore(0.5, 0.5, 'helpful') > hybridScore(0.5, 0.5, 'unhelpful'))
console.log({
  records: products.length,
  syntheticQueries: n,
  proxyPrecisionAtFive: Object.fromEntries(
    ['keyword', 'normalized TF-IDF', 'hybrid TF-IDF'].map((k, i) => [
      k,
      Number((totals[i] / n).toFixed(4)),
    ]),
  ),
})
