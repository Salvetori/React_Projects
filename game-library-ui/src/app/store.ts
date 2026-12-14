import { configureStore } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import { setupListeners } from '@reduxjs/toolkit/query'
import { libraryApi } from './libraryApi'
import { savedGamesReducer, type SavedGamesByAccount } from './savedGamesSlice'

const SAVED_GAMES_KEY = 'game-library.saved-games-by-account'
const LEGACY_SAVED_GAMES_KEY = 'game-library.saved-games'

function readSavedGames(): SavedGamesByAccount {
  try {
    const storedAccounts: string | null = window.localStorage.getItem(SAVED_GAMES_KEY)

    if (storedAccounts === null) {
      const legacyIds: string | null = window.localStorage.getItem(LEGACY_SAVED_GAMES_KEY)

      if (legacyIds === null)
        return {}

      const ids: unknown = JSON.parse(legacyIds)

      if (!Array.isArray(ids))
        throw new TypeError('Saved games must be a list of game IDs.')

      return { 'user:client': ids.filter((id: unknown): id is string => typeof id === 'string') }
    }

    const accounts: unknown = JSON.parse(storedAccounts)

    if (typeof accounts !== 'object' || accounts === null || Array.isArray(accounts))
      throw new TypeError('Saved games must be grouped by account.')

    const byAccount: SavedGamesByAccount = {}
    for (const [accountKey, ids] of Object.entries(accounts)) {
      if (accountKey.startsWith('user:') && Array.isArray(ids))
        byAccount[accountKey] = ids.filter((id: unknown): id is string => typeof id === 'string')
    }

    return byAccount
  } catch (error: unknown) {
    console.warn('Game Library could not read saved games from browser storage.', error)
    return {}
  }
}

export const store = configureStore({
  reducer: {
    savedGames: savedGamesReducer,
    [libraryApi.reducerPath]: libraryApi.reducer,
  },
  preloadedState: { savedGames: { byAccount: readSavedGames() } },
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(libraryApi.middleware),
})

setupListeners(store.dispatch)

let storedAccounts: SavedGamesByAccount = store.getState().savedGames.byAccount
store.subscribe(() => {
  const savedAccounts: SavedGamesByAccount = store.getState().savedGames.byAccount

  if (savedAccounts === storedAccounts)
    return

  try {
    window.localStorage.setItem(SAVED_GAMES_KEY, JSON.stringify(savedAccounts))
    storedAccounts = savedAccounts
  } catch (error: unknown) {
    console.warn('Game Library could not persist saved games in browser storage.', error)
  }
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
