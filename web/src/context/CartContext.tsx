import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { supabase } from '../services/supabase'
import { useAuth } from './AuthContext'
import type { CartItem, Product } from '../types'

const STORAGE_KEY = 'petopia_cart_v2'

type CartProduct = Pick<Product, 'id' | 'name' | 'price' | 'image_url' | 'stock_quantity'>

interface CartContextValue {
  items: CartItem[]
  itemCount: number
  totalAmount: number
  addToCart: (product: CartProduct, quantity?: number) => boolean
  updateQuantity: (productId: string, quantity: number) => void
  removeFromCart: (productId: string) => void
  clearCart: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

function readInitialCart(userId: string | null): CartItem[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const { owner, items } = JSON.parse(raw)
    if ((owner && owner !== userId) || !Array.isArray(items)) return []
    return items.filter(
      (item) =>
        item &&
        typeof item.productId === 'string' &&
        typeof item.name === 'string' &&
        Number.isFinite(item.price) &&
        Number.isInteger(item.quantity) &&
        item.quantity > 0 &&
        Number.isInteger(item.stockQuantity) &&
        item.quantity <= item.stockQuantity,
    )
  } catch {
    return []
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { loading, user } = useAuth()
  if (loading) return null
  return <CartStore userId={user?.id ?? null}>{children}</CartStore>
}

function CartStore({ userId, children }: { userId: string | null; children: ReactNode }) {
  const { user } = useAuth()
  const demo = user?.user_metadata?.showcase === 'petopia-fyp-v1'
  const starter = demo ? user?.user_metadata?.demo_cart : null
  const [owner, setOwner] = useState(userId)
  const [items, setItems] = useState(() => readInitialCart(userId))

  // Preserve a guest basket on login, never carry it between signed-in users.
  if (owner !== userId) {
    setOwner(userId)
    if (owner) setItems([])
  }

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ owner, items }))
    } catch {
      // The cart still works in memory when browser storage is unavailable.
    }
  }, [owner, items])

  // Only start an empty demonstration session. Never overwrite a guest basket or a user's edits.
  useEffect(() => {
    if (!owner || !Array.isArray(starter) || !starter.length) return
    let active = true
    void supabase
      .from('products')
      .select('id,name,price,image_url,stock_quantity')
      .eq('approval_status', 'approved')
      .gt('stock_quantity', 1)
      .in(
        'id',
        starter
          .filter((id) => typeof id === 'string' && /^dec02126-0001-4000-8000-\d{12}$/.test(id))
          .slice(0, 3),
      )
      .then(({ data }) => {
        if (!active || !data?.length) return
        setItems((previous) =>
          previous.length
            ? previous
            : data.map((p, i) => ({
                productId: p.id,
                name: p.name,
                imageUrl: p.image_url,
                price: Number(p.price),
                stockQuantity: p.stock_quantity,
                quantity: i === 0 ? 2 : 1,
              })),
        )
      })
    return () => {
      active = false
    }
  }, [owner, starter])

  const addToCart = useCallback(
    (product: CartProduct, quantity = 1) => {
      const existing = items.find((item) => item.productId === product.id)
      const next = (existing?.quantity ?? 0) + quantity
      if (!Number.isInteger(quantity) || quantity < 1 || next > product.stock_quantity) return false
      const item = {
        productId: product.id,
        name: product.name,
        price: Number(product.price),
        imageUrl: product.image_url,
        stockQuantity: product.stock_quantity,
        quantity: next,
      }
      setItems(existing ? items.map((i) => (i === existing ? item : i)) : [...items, item])
      return true
    },
    [items],
  )

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item
          const clamped = Math.min(item.stockQuantity, Math.max(0, Math.floor(quantity)))
          return { ...item, quantity: clamped }
        })
        .filter((item) => item.quantity > 0),
    )
  }, [])

  const removeFromCart = useCallback((productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId))
  }, [])

  const clearCart = useCallback(() => setItems([]), [])

  const itemCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items])
  const totalAmount = useMemo(() => items.reduce((sum, i) => sum + i.price * i.quantity, 0), [items])

  return (
    <CartContext.Provider
      value={{ items, itemCount, totalAmount, addToCart, updateQuantity, removeFromCart, clearCart }}
    >
      {children}
    </CartContext.Provider>
  )
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used inside CartProvider')
  return ctx
}
