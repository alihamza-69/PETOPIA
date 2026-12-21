export type UserRole = 'owner' | 'vendor' | 'admin'
export type ApprovalStatus = 'pending' | 'approved' | 'rejected'
export type Species = 'Cat' | 'Dog'
export type PetGender = 'Male' | 'Female' | 'Unknown'
export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'

export interface Profile {
  id: string
  full_name: string
  email: string
  phone: string | null
  role: UserRole
  avatar_url: string | null
  created_at: string
  updated_at: string
}

export interface VendorProfile {
  id: string
  user_id: string
  business_name: string
  business_description: string
  contact_information: string
  approval_status: ApprovalStatus
  created_at: string
  profiles?: Pick<Profile, 'full_name' | 'email'> | null
}

export interface Pet {
  id: string
  owner_id: string
  name: string
  species: Species
  breed: string
  age: number
  weight: number
  gender: PetGender
  allergies: string
  dietary_preferences: string | null
  image_url: string | null
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  name: string
  description: string
  created_at: string
}

export interface Product {
 species?: Species | null
 expires_on?: string|null
 pack_grams?:number|null
 gallery?:string[]
  id: string
  vendor_id: string
  category_id: string
  name: string
  description: string
  ingredients: string
  nutritional_information: string
  price: number
  stock_quantity: number
  image_url: string | null
  approval_status: ApprovalStatus
  rejection_reason: string | null
  created_at: string
  updated_at: string
  categories?: Pick<Category, 'id' | 'name'> | null
  vendor_profiles?: Pick<VendorProfile, 'id' | 'business_name' | 'approval_status'> | null
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string
  quantity: number
  unit_price_snapshot: number
  subtotal: number
  products?: Pick<Product, 'id' | 'name' | 'image_url' | 'vendor_id'> | null
}

export interface Order {
 checkout_id?:string
 discount?:number
 order_events?:{created_at:string,status:string}[]
 return_requests?:{reason:string,status:string}|null
  id: string
  owner_id: string
  total_amount: number
  delivery_address: string
  payment_method: 'COD'
  payment_status: 'unpaid' | 'paid' | 'refunded'
  order_status: OrderStatus
  created_at: string
  order_items?: OrderItem[]
  profiles?: Pick<Profile, 'full_name' | 'email'> | null
}

export interface ValidatedRecommendationItem {
  match_score?: number
  product_id: string
  name: string
  category: string | null
  image_url: string | null
  price: number
  stock_quantity: number
  ingredients: string
  nutritional_information: string
  reason: string
  limitations: string
  allergy_warnings: string[]
  has_allergy_conflict: boolean
  ingredients_unknown: boolean
}

export interface AiRecommendationResult {
  summary: string
  pet_allergies_checked: string[]
  recommendations: ValidatedRecommendationItem[]
  model?: string
  generated_at?: string
}

export interface AiRecommendation {
  id: string
  owner_id: string
  pet_id: string
  recommendation_result: AiRecommendationResult
  recommended_product_ids: string[]
  disclaimer: string
  created_at: string
  pets?: Pick<Pet, 'id' | 'name' | 'species'> | null
}

export interface CartItem {
  productId: string
  name: string
  price: number
  imageUrl: string | null
  stockQuantity: number
  quantity: number
}

export interface AdminStats {
  totalUsers: number
  pendingVendors: number
  pendingProducts: number
  approvedProducts: number
  totalOrders: number
  totalRevenue: number
}
