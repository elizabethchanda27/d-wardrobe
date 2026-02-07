/**
 * Validation for add/edit closet item forms.
 * Each field must match the right format or the item cannot be added/saved.
 */

const NAME_MIN = 1
const NAME_MAX = 200
const STORE_MAX = 200
const PRICE_MAX = 50
const SIZES_MIN = 1
const SIZES_MAX = 100

/** Price must contain at least one digit; allow currency symbols (£$€), digits, one decimal, spaces */
export function validatePrice(value: string): string | null {
  const t = value.trim()
  if (t.length === 0) return 'Price is required.'
  if (t.length > PRICE_MAX) return `Price must be ${PRICE_MAX} characters or less.`
  if (!/\d/.test(t)) return 'Price must include at least one number (e.g. 20 or £20).'
  return null
}

/** Sizes: letters, numbers, x (for dimensions), / - , and spaces. At least one alphanumeric. */
export function validateSizes(value: string): string | null {
  const t = value.trim()
  if (t.length < SIZES_MIN) return 'Sizes is required.'
  if (t.length > SIZES_MAX) return `Sizes must be ${SIZES_MAX} characters or less.`
  if (!/[a-zA-Z0-9]/.test(t)) return 'Sizes must include at least one letter or number (e.g. M, 10, 32x30).'
  return null
}

export function validateName(value: string): string | null {
  const t = value.trim()
  if (t.length < NAME_MIN) return 'Name is required.'
  if (t.length > NAME_MAX) return `Name must be ${NAME_MAX} characters or less.`
  return null
}

export function validateStoreOrLocation(value: string): string | null {
  const t = value.trim()
  if (t.length < 1) return 'Store or location is required.'
  if (t.length > STORE_MAX) return `Store or location must be ${STORE_MAX} characters or less.`
  return null
}

export interface ClosetFormErrors {
  name: string | null
  whereFrom: string | null
  price: string | null
  sizes: string | null
}

export function validateClosetForm(values: {
  name: string
  whereFrom: string
  price: string
  sizes: string
}): ClosetFormErrors {
  return {
    name: validateName(values.name),
    whereFrom: validateStoreOrLocation(values.whereFrom),
    price: validatePrice(values.price),
    sizes: validateSizes(values.sizes),
  }
}

export function isClosetFormValid(errors: ClosetFormErrors): boolean {
  return !errors.name && !errors.whereFrom && !errors.price && !errors.sizes
}
