export const THEME_STORAGE_KEY = 'd-wardrobe-theme'

export const THEMES = [
  { id: 'pink', label: 'Pink', swatch: '#ff7aa2' },
  { id: 'blue', label: 'Blue', swatch: '#6b8cae' },
  { id: 'green', label: 'Green', swatch: '#6bae8c' },
  { id: 'orange', label: 'Orange', swatch: '#ffc067' },
  { id: 'yellow', label: 'Yellow', swatch: '#fdfd96' },
  { id: 'purple', label: 'Purple', swatch: '#9e7cb8' },
] as const

export type ThemeId = (typeof THEMES)[number]['id']

export const DEFAULT_THEME: ThemeId = 'pink'

export function getStoredTheme(): ThemeId {
  if (typeof window === 'undefined') return DEFAULT_THEME
  const raw = localStorage.getItem(THEME_STORAGE_KEY)
  const found = THEMES.some((t) => t.id === raw)
  return found ? (raw as ThemeId) : DEFAULT_THEME
}

export function setStoredTheme(id: ThemeId): void {
  localStorage.setItem(THEME_STORAGE_KEY, id)
  document.documentElement.setAttribute('data-theme', id)
}

export function applyStoredTheme(): void {
  document.documentElement.setAttribute('data-theme', getStoredTheme())
}
