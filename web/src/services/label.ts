export function labelMatches(notes: string, text: string) {
  return notes
    .toLowerCase()
    .split(/[,;/\n]+/)
    .map((t) => t.trim())
    .filter(
      (t) =>
        t.length > 1 &&
        !['none', 'nil', 'no allergies'].includes(t) &&
        text.toLowerCase().includes(t),
    )
}
export async function extractLabel(file: Blob) {
  if (file.size > 8 * 1024 * 1024) throw Error('Choose an image under 8 MB.')
  const { createWorker } = await import('tesseract.js')
  const worker = await createWorker('eng')
  try {
    return (await worker.recognize(file)).data.text.slice(0, 4000)
  } finally {
    await worker.terminate()
  }
}
