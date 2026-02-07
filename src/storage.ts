import type { ClothingItem, Person, FavoritePlace, Outfit, WishlistItem, BoothPhoto, SavedWeatherLocation } from './types'

const KEYS = {
  clothes: 'd-wardrobe-clothes',
  people: 'd-wardrobe-people',
  favorites: 'd-wardrobe-favorites',
  outfits: 'd-wardrobe-outfits',
  wishlist: 'd-wardrobe-wishlist',
  boothPhotos: 'd-wardrobe-booth-photos',
  weatherLocations: 'd-wardrobe-weather-locations',
} as const

function get<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function set(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value))
}

export function getClothes(): ClothingItem[] {
  return get(KEYS.clothes, [])
}

export function setClothes(items: ClothingItem[]): void {
  set(KEYS.clothes, items)
}

export function addClothing(item: Omit<ClothingItem, 'id' | 'createdAt'>): ClothingItem {
  const items = getClothes()
  const newItem: ClothingItem = {
    ...item,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  setClothes([...items, newItem])
  return newItem
}

export function updateClothing(id: string, patch: Partial<ClothingItem>): void {
  const items = getClothes().map((i) => (i.id === id ? { ...i, ...patch } : i))
  setClothes(items)
}

export function removeClothing(id: string): void {
  setClothes(getClothes().filter((i) => i.id !== id))
}

export function getPeople(): Person[] {
  return get(KEYS.people, [])
}

export function setPeople(list: Person[]): void {
  set(KEYS.people, list)
}

export function addPerson(name: string): Person {
  const list = getPeople()
  const person: Person = { id: crypto.randomUUID(), name, createdAt: Date.now() }
  setPeople([...list, person])
  return person
}

export function removePerson(id: string): void {
  const list = getPeople().filter((p) => p.id !== id)
  setPeople(list)
  const clothes = getClothes().map((c) => (c.personId === id ? { ...c, personId: undefined } : c))
  setClothes(clothes)
}

export function getFavorites(): FavoritePlace[] {
  return get(KEYS.favorites, [])
}

export function setFavorites(list: FavoritePlace[]): void {
  set(KEYS.favorites, list)
}

export function addFavorite(place: Omit<FavoritePlace, 'id' | 'createdAt'>): FavoritePlace {
  const list = getFavorites()
  const newPlace: FavoritePlace = {
    ...place,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  setFavorites([...list, newPlace])
  return newPlace
}

export function removeFavorite(id: string): void {
  setFavorites(getFavorites().filter((f) => f.id !== id))
}

export function getOutfits(): Outfit[] {
  return get(KEYS.outfits, [])
}

export function setOutfits(list: Outfit[]): void {
  set(KEYS.outfits, list)
}

export function addOutfit(outfit: Omit<Outfit, 'id' | 'createdAt'>): Outfit {
  const list = getOutfits()
  const newOutfit: Outfit = {
    ...outfit,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  setOutfits([...list, newOutfit])
  return newOutfit
}

export function removeOutfit(id: string): void {
  setOutfits(getOutfits().filter((o) => o.id !== id))
}

export function getWishlist(): WishlistItem[] {
  return get(KEYS.wishlist, [])
}

export function setWishlist(list: WishlistItem[]): void {
  set(KEYS.wishlist, list)
}

export function addWishlistItem(item: Omit<WishlistItem, 'id' | 'createdAt'>): WishlistItem {
  const list = getWishlist()
  const newItem: WishlistItem = {
    ...item,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  setWishlist([...list, newItem])
  return newItem
}

export function updateWishlistItem(id: string, patch: Partial<WishlistItem>): void {
  const list = getWishlist().map((w) => (w.id === id ? { ...w, ...patch } : w))
  setWishlist(list)
}

export function removeWishlistItem(id: string): void {
  setWishlist(getWishlist().filter((w) => w.id !== id))
}

export function getBoothPhotos(): BoothPhoto[] {
  return get(KEYS.boothPhotos, [])
}

export function setBoothPhotos(list: BoothPhoto[]): void {
  set(KEYS.boothPhotos, list)
}

export function addBoothPhoto(photo: Omit<BoothPhoto, 'id' | 'createdAt'>): BoothPhoto {
  const list = getBoothPhotos()
  const newPhoto: BoothPhoto = {
    ...photo,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  setBoothPhotos([...list, newPhoto])
  return newPhoto
}

export function removeBoothPhoto(id: string): void {
  setBoothPhotos(getBoothPhotos().filter((p) => p.id !== id))
}

export function updateBoothPhoto(id: string, patch: Partial<Pick<BoothPhoto, 'type'>>): void {
  const list = getBoothPhotos().map((p) => (p.id === id ? { ...p, ...patch } : p))
  setBoothPhotos(list)
}

export function restoreBoothPhoto(photo: BoothPhoto): void {
  setBoothPhotos([...getBoothPhotos(), photo])
}

export function getWeatherLocations(): SavedWeatherLocation[] {
  return get(KEYS.weatherLocations, [])
}

export function setWeatherLocations(list: SavedWeatherLocation[]): void {
  set(KEYS.weatherLocations, list)
}

export function addWeatherLocation(loc: Omit<SavedWeatherLocation, 'id' | 'createdAt'>): SavedWeatherLocation {
  const list = getWeatherLocations()
  const newLoc: SavedWeatherLocation = {
    ...loc,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  }
  setWeatherLocations([...list, newLoc])
  return newLoc
}

export function removeWeatherLocation(id: string): void {
  setWeatherLocations(getWeatherLocations().filter((l) => l.id !== id))
}
