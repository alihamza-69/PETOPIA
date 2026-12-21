// Binary term frequencies with smoothed inverse document frequencies.
// Score the entire eligible catalog without one model call per item.
export function textSimilarities(query: string, documents: string[]) {
  const words = (value: string) => new Set(value.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
  const docs = documents.map(words)
  const terms = words(query)
  const counts = new Map<string, number>()
  for (const doc of docs) for (const w of doc) counts.set(w, (counts.get(w) || 0) + 1)
  const weight = (w: string) => (1 + Math.log((1 + docs.length) / (1 + (counts.get(w) || 0)))) ** 2
  const norm = (set: Set<string>) => Math.sqrt(Array.from(set).reduce((s, t) => s + weight(t), 0))
  const q = norm(terms)
  return docs.map((doc) => {
    const dot = Array.from(terms).reduce((s, t) => s + (doc.has(t) ? weight(t) : 0), 0)
    return dot / (q * norm(doc) || 1)
  })
}

// Pure ranking helpers also used by the offline benchmark.
export function preferenceScore(preferences: string | null | undefined, label: string) {
  const terms = Array.from(new Set((preferences || '').toLowerCase().match(/[\p{L}\p{N}]+/gu) || []))
  const words = new Set(label.toLowerCase().match(/[\p{L}\p{N}]+/gu) || [])
  return terms.length ? terms.filter((t) => words.has(t)).length / terms.length : 0.5
}
export function hybridScore(
  similarity: number | null,
  preference: number,
  feedback: string | undefined,
) {
  const semantic = similarity === null ? 0 : Math.max(0, Math.min(1, similarity))
  const vote = feedback === 'helpful' ? 1 : 0
  const weighted =
    (semantic * 55 + preference * 35 + vote * 10) /
    ((similarity === null ? 0 : 55) + 35 + (feedback ? 10 : 0))
  return Math.round(weighted * 100)
}
export function speciesMatch(species: string, declared: string | null, label: string) {
  const dog = /\b(dogs?|pupp(?:y|ies)|canine)\b/i.test(label)
  const cat = /\b(cats?|kittens?|feline)\b/i.test(label)
  return (
    (!declared || declared === species) &&
    (species === 'Dog' ? !cat && (!!declared || dog) : !dog && (!!declared || cat))
  )
}
