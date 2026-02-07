export const CLOSET_CATEGORIES = [
  'Tops',
  'Bottoms',
  'Dresses & Jumpsuits',
  'Outerwear',
  'Shoes',
  'Accessories',
  'Active & Lounge',
  'Sleep & Under',
] as const

export type ClosetCategory = (typeof CLOSET_CATEGORIES)[number]

export type ListingStatus = 'available' | 'for_sale' | 'sold'

export interface ClothingItem {
  id: string
  /** Item name (e.g. Blue denim jacket) */
  name?: string
  category: ClosetCategory
  imageData: string
  note?: string
  personId?: string
  listingStatus?: ListingStatus
  whereFrom?: string
  price?: string
  /** Size(s) — e.g. M, 10, 32x30 */
  sizes?: string
  /** Important details — fit, material, care, etc. */
  importantInfo?: string
  /** Shown in Favorites when true */
  isFavorite?: boolean
  createdAt: number
}

export interface WishlistItem {
  id: string
  name: string
  imageData?: string
  link?: string
  note?: string
  /** Where to get it (store or link) */
  whereFrom?: string
  /** Price or budget */
  price?: string
  /** Size(s) to remember */
  sizes?: string
  /** Important factors — fit, material, care, etc. */
  importantInfo?: string
  /** Shown in Favorites when true */
  isFavorite?: boolean
  createdAt: number
}

export interface Person {
  id: string
  name: string
  createdAt: number
}

export interface FavoritePlace {
  id: string
  name: string
  location: string
  type: 'store' | 'location'
  note?: string
  createdAt: number
}

export interface Outfit {
  id: string
  name?: string
  itemIds: string[]
  date?: string
  createdAt: number
}

export type BoothPhotoType = 'polaroid' | 'strip'

export interface BoothPhoto {
  id: string
  imageData: string
  type: BoothPhotoType
  createdAt: number
}

export interface SavedWeatherLocation {
  id: string
  name: string
  lat: number
  lon: number
  createdAt: number
}
