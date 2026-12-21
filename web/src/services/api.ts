import { supabase } from './supabase'
import type {
  AdminStats,
  AiRecommendation,
  ApprovalStatus,
  Category,
  Order,
  OrderStatus,
  Pet,
  PetGender,
  Product,
  Profile,
  Species,
  VendorProfile,
} from '../types'

// ---- Profiles ----

export async function fetchProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, avatar_url, created_at, updated_at')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data as Profile | null
}

export async function updateProfile(
  userId: string,
  payload: { full_name: string; phone: string | null },
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update({
      full_name: payload.full_name.trim(),
      phone: payload.phone?.trim() || null,
    })
    .eq('id', userId)
    .select('id, full_name, email, phone, role, avatar_url, created_at, updated_at')
    .single()

  if (error) throw error
  return data as Profile
}

export async function fetchAllProfiles(): Promise<Profile[]> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, full_name, email, phone, role, avatar_url, created_at, updated_at')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as Profile[]
}

// ---- Pets ----

export interface PetInput {
  name: string
  species: Species
  breed: string
  age: number
  weight: number
  gender: PetGender
  allergies: string
  dietary_preferences: string | null
  image_url: string | null
}

export async function fetchMyPets(ownerId: string): Promise<Pet[]> {
  const { data, error } = await supabase
    .from('pets')
    .select('id, owner_id, name, species, breed, age, weight, gender, allergies, dietary_preferences, image_url, created_at, updated_at')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as Pet[]
}

export async function savePet(ownerId: string, input: PetInput, petId?: string): Promise<Pet> {
  const row = {
    name: input.name.trim(),
    species: input.species,
    breed: input.breed.trim(),
    age: Number(input.age),
    weight: Number(input.weight),
    gender: input.gender,
    allergies: input.allergies.trim(),
    dietary_preferences: input.dietary_preferences?.trim() || null,
    image_url: input.image_url,
  }

  const query = petId
    ? supabase.from('pets').update(row).eq('id', petId).eq('owner_id', ownerId)
    : supabase.from('pets').insert({ ...row, owner_id: ownerId })

  const { data, error } = await query
    .select('id, owner_id, name, species, breed, age, weight, gender, allergies, dietary_preferences, image_url, created_at, updated_at')
    .single()

  if (error) throw error
  return data as Pet
}

export async function deletePet(ownerId: string, petId: string): Promise<void> {
  const { error } = await supabase.from('pets').delete().eq('id', petId).eq('owner_id', ownerId)
  if (error) throw error
}

// ---- Categories ----

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, description, created_at')
    .order('name', { ascending: true })

  if (error) throw error
  return (data ?? []) as Category[]
}

export async function saveCategory(
  input: { name: string; description: string },
  categoryId?: string,
): Promise<Category> {
  const row = {
    name: input.name.trim(),
    description: input.description.trim(),
  }

  const query = categoryId
    ? supabase.from('categories').update(row).eq('id', categoryId)
    : supabase.from('categories').insert(row)

  const { data, error } = await query
    .select('id, name, description, created_at')
    .single()

  if (error) throw error
  return data as Category
}

export async function deleteCategory(categoryId: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', categoryId)
  if (error) throw error
}

// ---- Vendors ----

export async function fetchMyVendorProfile(userId: string): Promise<VendorProfile | null> {
  const { data, error } = await supabase
    .from('vendor_profiles')
    .select('id, user_id, business_name, business_description, contact_information, approval_status, created_at')
    .eq('user_id', userId)
    .maybeSingle()

  if (error) throw error
  return data as VendorProfile | null
}

export async function saveVendorProfile(
  userId: string,
  input: {
    business_name: string
    business_description: string
    contact_information: string
  },
  existingId?: string,
): Promise<VendorProfile> {
  const row = {
    business_name: input.business_name.trim(),
    business_description: input.business_description.trim(),
    contact_information: input.contact_information.trim(),
  }

  const query = existingId
    ? supabase.from('vendor_profiles').update(row).eq('id', existingId).eq('user_id', userId)
    : supabase.from('vendor_profiles').insert({ ...row, user_id: userId, approval_status: 'pending' })

  const { data, error } = await query
    .select('id, user_id, business_name, business_description, contact_information, approval_status, created_at')
    .single()

  if (error) throw error
  return data as VendorProfile
}

export async function fetchAllVendors(): Promise<VendorProfile[]> {
  const { data, error } = await supabase
    .from('vendor_profiles')
    .select('id, user_id, business_name, business_description, contact_information, approval_status, created_at, profiles(full_name, email)')
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as VendorProfile[]
}

export async function reviewVendor(vendorId: string, status: ApprovalStatus): Promise<void> {
  const { error } = await supabase
    .from('vendor_profiles')
    .update({ approval_status: status })
    .eq('id', vendorId)

  if (error) throw error
}

// ---- Products ----

const PRODUCT_SELECT =
  'id, species, expires_on, pack_grams, gallery, vendor_id, category_id, name, description, ingredients, nutritional_information, price, stock_quantity, image_url, approval_status, rejection_reason, created_at, updated_at, categories(id, name), vendor_profiles(id, business_name, approval_status)'

export async function fetchApprovedProducts(options?: {
  search?: string
  categoryId?: string
  limit?: number
}): Promise<Product[]> {
  let query = supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('approval_status', 'approved')
    .order('created_at', { ascending: false })

  if (options?.categoryId) {
    query = query.eq('category_id', options.categoryId)
  }

  // Match each word independently so ingredient separators don't become PostgREST operators.
  const words = options?.search?.match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  for (const term of new Set(words.slice(0, 10))) {
    query = query.or(`name.ilike.%${term}%,description.ilike.%${term}%,ingredients.ilike.%${term}%`)
  }

  if (options?.limit) {
    query = query.limit(options.limit)
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as unknown as Product[]
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('id', productId)
    .eq('approval_status', 'approved')
    .maybeSingle()

  if (error) throw error
  return data as unknown as Product | null
}

export async function fetchVendorProducts(vendorId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('vendor_id', vendorId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as Product[]
}

export async function fetchAllProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as Product[]
}

export interface ProductInput {
 species:string
 pack_grams:number|null
 expires_on:string|null
 gallery:string[]
  category_id: string
  name: string
  description: string
  ingredients: string
  nutritional_information: string
  price: number
  stock_quantity: number
  image_url: string | null
}

export async function saveProduct(
  vendorId: string,
  input: ProductInput,
  productId?: string,
): Promise<Product> {
  const row = {
    category_id: input.category_id,
    species:input.species || null,expires_on:input.expires_on,pack_grams:input.pack_grams,gallery:input.gallery,
    name: input.name.trim(),
    description: input.description.trim(),
    ingredients: input.ingredients.trim(),
    nutritional_information: input.nutritional_information.trim(),
    price: Number(input.price),
    stock_quantity: Number(input.stock_quantity),
    image_url: input.image_url,
    // Reset to pending on vendor edit so admins re-review updated claims/ingredients
    approval_status: 'pending' as const,
    rejection_reason: null,
  }

  const query = productId
    ? supabase.from('products').update(row).eq('id', productId).eq('vendor_id', vendorId)
    : supabase.from('products').insert({ ...row, vendor_id: vendorId })

  const { data, error } = await query.select(PRODUCT_SELECT).single()
  if (error) throw error
  return data as unknown as Product
}

export async function deleteProduct(productId: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', productId)
  if (error) throw error
}

export async function reviewProduct(
  productId: string,
  status: ApprovalStatus,
  rejectionReason?: string,
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .update({
      approval_status: status,
      rejection_reason: status === 'rejected' ? rejectionReason?.trim() || 'Rejected by admin.' : null,
    })
    .eq('id', productId)

  if (error) throw error
}

// ---- Orders ----

const ORDER_SELECT =
  'id, checkout_id, discount, order_events(status,created_at), return_requests(reason,status), owner_id, total_amount, delivery_address, payment_method, payment_status, order_status, created_at, profiles(full_name, email), order_items(id, order_id, product_id, quantity, unit_price_snapshot, subtotal, products(id, name, image_url, vendor_id))'

export async function fetchMyOrders(ownerId: string): Promise<Order[]> {
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as Order[]
}

export async function fetchVisibleOrders(): Promise<Order[]> {
  // RLS scopes rows automatically: vendors see only orders containing their products; admins see all.
  const { data, error } = await supabase
    .from('orders')
    .select(ORDER_SELECT)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as Order[]
}

export async function placeOrderCod(
  deliveryAddress: string,
  items: { product_id: string; quantity: number }[],
  coupon='',
): Promise<string> {
  const { data, error } = await supabase.rpc('checkout_v2', {
    p_coupon:coupon,
    p_delivery_address: deliveryAddress.trim(),
    p_items: items,
  })
  if (error) throw error
  return data as string
}

export async function updateOrderStatus(orderId: string, newStatus: OrderStatus): Promise<void> {
  const { error } = await supabase.rpc('update_order_status_by_vendor', {
    p_order_id: orderId,
    p_new_status: newStatus,
  })
  if (error) throw error
}

// ---- AI Recommendations History ----

export async function fetchMyRecommendations(ownerId: string): Promise<AiRecommendation[]> {
  const { data, error } = await supabase
    .from('ai_recommendations')
    .select('id, owner_id, pet_id, recommendation_result, recommended_product_ids, disclaimer, created_at, pets(id, name, species)')
    .eq('owner_id', ownerId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []) as unknown as AiRecommendation[]
}

export async function generateAiRecommendation(petId: string): Promise<AiRecommendation> {
  const { data, error } = await supabase.functions.invoke<{
    recommendation?: AiRecommendation
    error?: string
  }>('ai-recommendation', {
    body: { pet_id: petId },
  })

  if (error) {
    // Attempt to read JSON error body from Edge Function response
    let message = error.message
    const ctx = (error as { context?: Response }).context
    if (ctx && typeof ctx.json === 'function') {
      try {
        const body = (await ctx.json()) as { error?: string }
        if (body.error) message = body.error
      } catch {
        // Keep default message
      }
    }
    throw new Error(message)
  }

  if (data?.error) throw new Error(data.error)
  if (!data?.recommendation) throw new Error('No recommendation returned by AI service.')
  return data.recommendation
}

// ---- Admin Dashboard Stats ----

export async function fetchAdminStats(): Promise<AdminStats> {
  const [usersRes, pendingVendorsRes, pendingProductsRes, approvedProductsRes, ordersRes] =
    await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }),
      supabase
        .from('vendor_profiles')
        .select('id', { count: 'exact', head: true })
        .eq('approval_status', 'pending'),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('approval_status', 'pending'),
      supabase
        .from('products')
        .select('id', { count: 'exact', head: true })
        .eq('approval_status', 'approved'),
      supabase.from('orders').select('total_amount, order_status'),
    ])

  const firstError =
    usersRes.error ||
    pendingVendorsRes.error ||
    pendingProductsRes.error ||
    approvedProductsRes.error ||
    ordersRes.error
  if (firstError) throw firstError

  const orders = (ordersRes.data ?? []) as { total_amount: number; order_status: OrderStatus }[]
  const totalRevenue = orders
    .filter((o) => o.order_status !== 'Cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0)

  return {
    totalUsers: usersRes.count ?? 0,
    pendingVendors: pendingVendorsRes.count ?? 0,
    pendingProducts: pendingProductsRes.count ?? 0,
    approvedProducts: approvedProductsRes.count ?? 0,
    totalOrders: orders.length,
    totalRevenue,
  }
}
