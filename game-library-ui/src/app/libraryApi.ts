import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { Catalog, Platform } from '../catalog/games'

export type Role = 'user' | 'admin'
export type SessionUser = { id: string; username: string; role: Role; libraryId: string | null }

export type Session = { user: SessionUser | null; demoEnabled: boolean }
type Credentials = { username: string; password: string }

export type AdminLibrary = { id: string; name: string; copyCount: number; userCount: number; adminCount: number }
export type AdminGame = { id: string; title: string; platform: Platform }
export type Account = { id: string; username: string; role: Role; libraryIds: string[] }
export type LibraryStock = {
  gameId: string
  title: string
  platform: Platform
  copyCount: number
  availableCopies: number
}

type NewStock = { libraryId: string; gameId: string; quantity: number }
type NewGame = {
  libraryId: string
  title: string
  platform: Platform
  genre: string
  description: string
  quantity: number
  photo: { contentType: string; data: string }
}
type NewAccount = Credentials & { role: Role; libraryIds: string[] }
type AccountLibraries = { userId: string; libraryIds: string[] }

export function apiErrorMessage(error: unknown, fallback: string): string {
  if (typeof error !== 'object' || error === null || !('data' in error))
    return fallback

  const problem: unknown = error.data

  if (typeof problem !== 'object' || problem === null)
    return fallback

  if ('detail' in problem && typeof problem.detail === 'string')
    return problem.detail

  if ('errors' in problem && typeof problem.errors === 'object' && problem.errors !== null) {
    for (const errors of Object.values(problem.errors)) {
      if (Array.isArray(errors) && typeof errors[0] === 'string')
        return errors[0]
    }
  }

  return fallback
}

export const libraryApi = createApi({
  reducerPath: 'libraryApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api' }),
  tagTypes: ['Catalog', 'Libraries', 'Stock', 'AdminGames', 'Users'],
  endpoints: (builder) => ({
    getSession: builder.query<Session, void>({
      query: () => '/auth/session',
    }),
    login: builder.mutation<Session, Credentials>({
      query: (body) => ({ url: '/auth/login', method: 'POST', body }),
    }),
    logout: builder.mutation<void, void>({
      query: () => ({ url: '/auth/logout', method: 'POST' }),
    }),
    getCatalog: builder.query<Catalog, { userId: string; libraryId: string | null }>({
      query: () => '/catalog',
      providesTags: ['Catalog'],
    }),
    getLibraries: builder.query<AdminLibrary[], void>({
      query: () => '/admin/libraries',
      providesTags: ['Libraries'],
    }),
    createLibrary: builder.mutation<AdminLibrary, { name: string }>({
      query: (body) => ({ url: '/admin/libraries', method: 'POST', body }),
      invalidatesTags: (_library, error) => error ? [] : ['Libraries', 'Catalog', 'Users'],
    }),
    getUsers: builder.query<Account[], void>({
      query: () => '/admin/users',
      providesTags: ['Users'],
    }),
    createUser: builder.mutation<Account, NewAccount>({
      query: (body) => ({ url: '/admin/users', method: 'POST', body }),
      invalidatesTags: (_user, error) => error ? [] : ['Users', 'Libraries'],
    }),
    updateUserLibraries: builder.mutation<Account, AccountLibraries>({
      query: ({ userId, libraryIds }) => ({
        url: `/admin/users/${encodeURIComponent(userId)}/libraries`,
        method: 'PUT',
        body: { libraryIds },
      }),
      invalidatesTags: (_user, error) => error ? [] : ['Users', 'Libraries'],
    }),
    getAdminGames: builder.query<AdminGame[], void>({
      query: () => '/admin/games',
      providesTags: ['AdminGames'],
    }),
    getLibraryStock: builder.query<LibraryStock[], string>({
      query: (libraryId) => `/admin/libraries/${encodeURIComponent(libraryId)}/stock`,
      providesTags: (_rows, _error, libraryId) => [{ type: 'Stock', id: libraryId }],
    }),
    addStock: builder.mutation<void, NewStock>({
      query: ({ libraryId, ...body }) => ({
        url: `/admin/libraries/${encodeURIComponent(libraryId)}/stock`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error, { libraryId }) => (
        error ? [] : ['Catalog', 'Libraries', { type: 'Stock', id: libraryId }]
      ),
    }),
    createGame: builder.mutation<void, NewGame>({
      query: ({ libraryId, ...body }) => ({
        url: `/admin/libraries/${encodeURIComponent(libraryId)}/games`,
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error, { libraryId }) => (
        error ? [] : ['Catalog', 'Libraries', 'AdminGames', { type: 'Stock', id: libraryId }]
      ),
    }),
  }),
})

export const {
  useGetSessionQuery, useLoginMutation, useLogoutMutation, useGetCatalogQuery,
  useGetLibrariesQuery, useCreateLibraryMutation, useGetAdminGamesQuery,
  useGetLibraryStockQuery, useAddStockMutation, useCreateGameMutation,
  useGetUsersQuery, useCreateUserMutation, useUpdateUserLibrariesMutation,
} = libraryApi
