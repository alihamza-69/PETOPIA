import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey)

export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseKey || 'placeholder-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
)

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Please select a JPEG, PNG, or WebP image.'
  }
  if (file.size > MAX_IMAGE_SIZE_BYTES) {
    return 'Image size must be 5 MB or smaller.'
  }
  return null
}

export function getErrorMessage(err: unknown, fallback = 'Something went wrong.'): string {
  if (err && typeof err === 'object' && 'message' in err && typeof err.message === 'string') {
    if (/failed to fetch|networkerror|load failed/i.test(err.message)) {
      return 'Couldn’t connect. Check your internet connection and try again.'
    }
    return err.message
  }
  if (typeof err === 'string' && err.trim()) {
    return err
  }
  return fallback
}

export async function uploadImage(
  bucket: 'pet-images' | 'product-images' | 'vendor-images',
  userId: string,
  file: File,
): Promise<string> {
  const validationError = validateImageFile(file)
  if (validationError) throw new Error(validationError)

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const safeExt = ['jpg', 'jpeg', 'png', 'webp'].includes(ext) ? ext : 'jpg'
  const path = `${userId}/${crypto.randomUUID()}.${safeExt}`

  const { error } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  })

  if (error) throw error

  if (bucket === 'pet-images') {
    // Store the object path for private buckets; generate signed URLs on read.
    return path
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

export async function getPetImageSignedUrl(pathOrUrl: string | null): Promise<string | null> {
  if (!pathOrUrl) return null
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) {
    return pathOrUrl
  }
  const { data, error } = await supabase.storage
    .from('pet-images')
    .createSignedUrl(pathOrUrl, 3600)
  if (error) return null
  return data.signedUrl
}

export function formatPrice(amount: number): string {
  return `PKR ${Number(amount || 0).toLocaleString('en-PK', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`
}
