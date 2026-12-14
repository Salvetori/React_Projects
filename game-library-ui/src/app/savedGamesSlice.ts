import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export type SavedGamesByAccount = Record<string, string[]>
type SavedGamesState = { byAccount: SavedGamesByAccount }
type SavedGame = { accountKey: string; gameId: string }

const INITIAL_STATE: SavedGamesState = { byAccount: {} }

const savedGamesSlice = createSlice({
  name: 'savedGames',
  initialState: INITIAL_STATE,
  reducers: {
    gameSaved(state, action: PayloadAction<SavedGame>) {
      const { accountKey, gameId } = action.payload
      const ids: string[] | undefined = state.byAccount[accountKey]

      if (ids === undefined) {
        state.byAccount[accountKey] = [gameId]
        return
      }

      if (ids.includes(gameId))
        return

      ids.push(gameId)
    },
    savedGameRemoved(state, action: PayloadAction<SavedGame>) {
      const { accountKey, gameId } = action.payload
      const ids: string[] | undefined = state.byAccount[accountKey]

      if (ids === undefined)
        return

      const index: number = ids.indexOf(gameId)

      if (index === -1)
        return

      ids.splice(index, 1)
    },
  },
})

export const { gameSaved, savedGameRemoved } = savedGamesSlice.actions
export const savedGamesReducer = savedGamesSlice.reducer
