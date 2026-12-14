export const PLATFORMS = ['Nintendo Switch', 'PlayStation 5', 'Xbox Series X'] as const

export type Platform = (typeof PLATFORMS)[number]
export type Library = { id: string; name: string }
export type GameStock = { libraryId: string; availableCopies: number }

export type Game = {
  id: string
  slug: string
  title: string
  platform: Platform
  genre: string
  availableCopies: number
  description: string
  coverIndex: number | null
  photoUrl: string | null
  stock: readonly GameStock[]
}

export type Catalog = { libraries: readonly Library[]; games: readonly Game[] }
