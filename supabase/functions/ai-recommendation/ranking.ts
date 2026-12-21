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
