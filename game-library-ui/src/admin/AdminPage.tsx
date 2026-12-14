import { useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from 'react'
import { ArrowRight, Building2, Gamepad2, LibraryBig, Plus, UsersRound } from 'lucide-react'
import {
  apiErrorMessage,
  useAddStockMutation,
  useCreateGameMutation,
  useCreateLibraryMutation,
  useGetAdminGamesQuery,
  useGetLibrariesQuery,
  useGetLibraryStockQuery,
  type AdminLibrary,
} from '../app/libraryApi'
import { PLATFORMS, type Platform } from '../catalog/games'
import { UsersPanel } from './UsersPanel'
import './AdminPage.scss'

type AdminTab = 'libraries' | 'stock' | 'users'
type StockMode = 'existing' | 'new'
type Feedback = { message: string; tone: 'success' | 'error' }

const MAX_COPIES = 500
const MAX_PHOTO_BYTES = 2 * 1024 * 1024
const PHOTO_FORMATS: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']
const ADMIN_TABS: readonly AdminTab[] = ['libraries', 'stock', 'users']

function readPhotoData(photo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader: FileReader = new FileReader()

    reader.addEventListener('load', () => {
      const dataUrl: string | ArrayBuffer | null = reader.result

      if (typeof dataUrl !== 'string') {
        reject(new Error('The photo did not return image data.'))
        return
      }

      const separator: number = dataUrl.indexOf(',')

      if (separator < 0) {
        reject(new Error('The photo did not return a data URL.'))
        return
      }

      resolve(dataUrl.slice(separator + 1))
    }, { once: true })
    reader.addEventListener('error', () => reject(reader.error), { once: true })
    reader.readAsDataURL(photo)
  })
}

function LibrariesPanel({ libraries, onOpenStock }: {
  libraries: readonly AdminLibrary[]
  onOpenStock: (libraryId: string) => void
}) {
  const [createLibrary, { isLoading }] = useCreateLibraryMutation()
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  async function handleCreateLibrary(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const form: HTMLFormElement = event.currentTarget
    const fields: FormData = new FormData(form)
    const name: string = String(fields.get('name') ?? '').trim()

    if (name === '') {
      setFeedback({ message: 'Enter a library name.', tone: 'error' })
      return
    }

    setFeedback(null)

    try {
      await createLibrary({ name }).unwrap()
      form.reset()
      setFeedback({ message: `${name} was created.`, tone: 'success' })
    } catch (error: unknown) {
      setFeedback({ message: apiErrorMessage(error, 'The library could not be created.'), tone: 'error' })
    }
  }

  return (
    <div className="admin-grid">
      <section className="admin-card" aria-labelledby="library-list-title">
        <div className="admin-card__header">
          <h2 id="library-list-title">Libraries</h2>
          <p>{libraries.length} {libraries.length === 1 ? 'location' : 'locations'}</p>
        </div>
        {libraries.length === 0 ? (
          <p className="admin-empty">Create your first library to start tracking stock.</p>
        ) : (
          <ul className="admin-library-list">
            {libraries.map((library) => (
              <li key={library.id}>
                <span className="admin-library-list__icon" aria-hidden="true"><Building2 size={19} /></span>
                <div>
                  <h3>{library.name}</h3>
                  <p>{library.copyCount} {library.copyCount === 1 ? 'copy' : 'copies'}</p>
                  <p>{library.userCount} {library.userCount === 1 ? 'user' : 'users'} · {library.adminCount} {library.adminCount === 1 ? 'admin' : 'admins'}</p>
                </div>
                <button
                  className="admin-text-button"
                  type="button"
                  aria-label={`View stock for ${library.name}`}
                  onClick={() => onOpenStock(library.id)}
                >
                  View stock <ArrowRight size={15} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-card" aria-labelledby="create-library-title">
        <div className="admin-card__header"><h2 id="create-library-title">Create a library</h2></div>
        <form className="admin-form" onSubmit={handleCreateLibrary}>
          <label>
            Library name
            <input name="name" placeholder="e.g. North Branch" autoComplete="off" required maxLength={120} />
          </label>
          <button className="action-link" type="submit" disabled={isLoading}>
            <Plus size={17} aria-hidden="true" />
            {isLoading ? 'Creating…' : 'Create library'}
          </button>
          {feedback && <p className={`admin-feedback admin-feedback--${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}
        </form>
      </section>
    </div>
  )
}

function StockPanel({ library }: { library: AdminLibrary }) {
  const [mode, setMode] = useState<StockMode>('existing')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [isReadingPhoto, setIsReadingPhoto] = useState<boolean>(false)
  const { currentData: stock, isError: stockFailed, error: stockError, refetch: reloadStock } = useGetLibraryStockQuery(library.id)
  const { data: games, isError: gamesFailed, error: gamesError, refetch: reloadGames } = useGetAdminGamesQuery(undefined, { skip: mode !== 'existing' })
  const [addStock, { isLoading: isAddingStock }] = useAddStockMutation()
  const [createGame, { isLoading: isCreatingGame }] = useCreateGameMutation()
  const isSaving: boolean = isAddingStock || isReadingPhoto || isCreatingGame
  let gamePlaceholder: string = 'Choose a game'

  if (gamesFailed)
    gamePlaceholder = 'Games unavailable'
  else if (!games)
    gamePlaceholder = 'Loading games…'

  async function handleSaveStock(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const form: HTMLFormElement = event.currentTarget
    const fields: FormData = new FormData(form)
    const quantity: number = Number(fields.get('quantity'))

    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_COPIES) {
      setFeedback({ message: `Enter a whole number from 1 to ${MAX_COPIES}.`, tone: 'error' })
      return
    }

    setFeedback(null)

    if (mode === 'existing') {
      const gameId: string = String(fields.get('gameId') ?? '')

      if (!gameId) {
        setFeedback({ message: 'Choose a game to stock.', tone: 'error' })
        return
      }

      try {
        await addStock({ libraryId: library.id, gameId, quantity }).unwrap()
        form.reset()
        setFeedback({ message: `Added ${quantity} ${quantity === 1 ? 'copy' : 'copies'} to ${library.name}.`, tone: 'success' })
      } catch (error: unknown) {
        setFeedback({ message: apiErrorMessage(error, 'The copies could not be added.'), tone: 'error' })
      }

      return
    }

    const title: string = String(fields.get('title') ?? '').trim()
    const platform: Platform | undefined = PLATFORMS.find((option) => option === fields.get('platform'))
    const genre: string = String(fields.get('genre') ?? '').trim()
    const description: string = String(fields.get('description') ?? '').trim()
    const photo: FormDataEntryValue | null = fields.get('photo')

    if (!title || !platform || !genre || !description) {
      setFeedback({ message: 'Enter a title, platform, genre, and description.', tone: 'error' })
      return
    }

    if (!(photo instanceof File) || photo.size === 0) {
      setFeedback({ message: 'Choose a photo for this game.', tone: 'error' })
      return
    }

    if (!PHOTO_FORMATS.includes(photo.type)) {
      setFeedback({ message: 'Choose a JPEG, PNG, or WebP photo.', tone: 'error' })
      return
    }

    if (photo.size > MAX_PHOTO_BYTES) {
      setFeedback({ message: 'Choose a photo no larger than 2 MiB.', tone: 'error' })
      return
    }

    let photoData: string
    setIsReadingPhoto(true)

    try {
      photoData = await readPhotoData(photo)
    } catch {
      setFeedback({ message: 'The photo could not be read. Choose another file and try again.', tone: 'error' })
      return
    } finally {
      setIsReadingPhoto(false)
    }

    try {
      await createGame({ libraryId: library.id, title, platform, genre, description, quantity, photo: { contentType: photo.type, data: photoData } }).unwrap()
      form.reset()
      setFeedback({ message: `${title} was added to the catalog with ${quantity} ${quantity === 1 ? 'copy' : 'copies'} at ${library.name}.`, tone: 'success' })
    } catch (error: unknown) {
      setFeedback({ message: apiErrorMessage(error, 'The game could not be created.'), tone: 'error' })
    }
  }

  function changeMode(nextMode: StockMode): void {
    if (nextMode === mode)
      return

    setMode(nextMode)
    setFeedback(null)
  }

  return (
    <div className="admin-grid">
      <section className="admin-card" aria-labelledby="stock-list-title">
        <div className="admin-card__header">
          <h2 id="stock-list-title">Current stock</h2>
          <p>{library.name}</p>
        </div>
        {stockFailed && (
          <div className="admin-query-error">
            <p role="alert">{apiErrorMessage(stockError, 'Stock could not be loaded.')}</p>
            <button className="admin-text-button" type="button" onClick={() => void reloadStock()}>Try again</button>
          </div>
        )}
        {!stockFailed && !stock && <p className="admin-empty" role="status">Loading stock…</p>}
        {stock && stock.length === 0 && <p className="admin-empty">This library has no game stock yet.</p>}
        {stock && stock.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table" aria-label={`Game stock at ${library.name}`}>
              <thead><tr><th scope="col">Game</th><th scope="col">Copies</th><th scope="col">Available</th></tr></thead>
              <tbody>{stock.map((item) => (
                <tr key={item.gameId}>
                  <th scope="row">{item.title}<span>{item.platform}</span></th>
                  <td>{item.copyCount}</td>
                  <td>{item.availableCopies}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>

      <section className="admin-card" aria-labelledby="add-stock-title">
        <div className="admin-card__header">
          <h2 id="add-stock-title">Add game stock</h2>
          <p>Stock copies at {library.name}.</p>
        </div>
        <div className="admin-stock-modes" role="group" aria-label="Choose how to add stock">
          <button type="button" aria-pressed={mode === 'existing'} disabled={isSaving} onClick={() => changeMode('existing')}>Existing game</button>
          <button type="button" aria-pressed={mode === 'new'} disabled={isSaving} onClick={() => changeMode('new')}>New game</button>
        </div>
        <form className="admin-form" key={mode} onSubmit={handleSaveStock}>
          {mode === 'existing' ? (
            <>
              {gamesFailed && (
                <div className="admin-query-error">
                  <p role="alert">{apiErrorMessage(gamesError, 'Games could not be loaded.')}</p>
                  <button className="admin-text-button" type="button" onClick={() => void reloadGames()}>Try again</button>
                </div>
              )}
              <div className="admin-field">
                <label htmlFor="admin-stock-game">Game</label>
                <select id="admin-stock-game" name="gameId" defaultValue="" required disabled={!games?.length}>
                  <option value="" disabled>{gamePlaceholder}</option>
                  {games?.map((game) => <option key={game.id} value={game.id}>{game.title} · {game.platform}</option>)}
                </select>
              </div>
              {games?.length === 0 && <p className="admin-form__hint">Create a new game to start stocking copies.</p>}
            </>
          ) : (
            <>
              <label>Title <input name="title" required maxLength={160} /></label>
              <div className="admin-field">
                <label htmlFor="admin-stock-platform">Platform</label>
                <select id="admin-stock-platform" name="platform" defaultValue="" required>
                  <option value="" disabled>Choose a platform</option>
                  {PLATFORMS.map((platform) => <option key={platform} value={platform}>{platform}</option>)}
                </select>
              </div>
              <label>Genre <input name="genre" required maxLength={80} /></label>
              <label>Description <textarea name="description" rows={3} required maxLength={1000} /></label>
              <div className="admin-field">
                <label htmlFor="new-game-photo">Photo</label>
                <input id="new-game-photo" type="file" name="photo" required accept={PHOTO_FORMATS.join(',')} aria-describedby="game-photo-hint" />
                <span className="admin-field-hint" id="game-photo-hint">JPEG, PNG, or WebP. Up to 2 MiB.</span>
              </div>
            </>
          )}

          <label className="admin-form__quantity">
            Number of copies
            <input name="quantity" type="number" min={1} max={MAX_COPIES} step={1} defaultValue={1} required />
          </label>
          <button className="action-link" type="submit" disabled={isSaving || (mode === 'existing' && !games?.length)}>
            <Plus size={17} aria-hidden="true" />
            {isSaving ? 'Saving…' : mode === 'existing' ? 'Add copies' : 'Create game and add copies'}
          </button>
          {feedback && <p className={`admin-feedback admin-feedback--${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}
        </form>
      </section>
    </div>
  )
}

export function AdminPage({ currentUserId }: { currentUserId: string }) {
  const [tab, setTab] = useState<AdminTab>('libraries')
  const [libraryId, setLibraryId] = useState<string>('')
  const librariesTab: RefObject<HTMLButtonElement | null> = useRef(null)
  const stockTab: RefObject<HTMLButtonElement | null> = useRef(null)
  const usersTab: RefObject<HTMLButtonElement | null> = useRef(null)
  const { data: libraries, isError, error, refetch: reloadLibraries } = useGetLibrariesQuery()
  const currentLibrary: AdminLibrary | undefined = libraries?.find((library) => library.id === libraryId) ?? libraries?.[0]

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>): void {
    const index: number = ADMIN_TABS.indexOf(tab)
    let nextTab: AdminTab

    switch (event.key) {
      case 'ArrowLeft':
        nextTab = ADMIN_TABS[(index + ADMIN_TABS.length - 1) % ADMIN_TABS.length]
        break
      case 'ArrowRight':
        nextTab = ADMIN_TABS[(index + 1) % ADMIN_TABS.length]
        break
      case 'Home':
        nextTab = 'libraries'
        break
      case 'End':
        nextTab = 'users'
        break
      default:
        return
    }

    event.preventDefault()
    setTab(nextTab)

    switch (nextTab) {
      case 'libraries':
        librariesTab.current?.focus()
        break
      case 'stock':
        stockTab.current?.focus()
        break
      case 'users':
        usersTab.current?.focus()
        break
    }
  }

  function openLibraryStock(nextLibraryId: string): void {
    setLibraryId(nextLibraryId)
    setTab('stock')
    stockTab.current?.focus()
  }

  return (
    <div className="admin-page">
      <header className="admin-heading">
        <h1>Library administration</h1>
        <p>Manage your library locations, game stock, and accounts.</p>
      </header>

      <div className="admin-tabs" role="tablist" aria-label="Administration">
        <button
          ref={librariesTab} id="libraries-tab" role="tab" aria-selected={tab === 'libraries'}
          aria-controls="libraries-panel" tabIndex={tab === 'libraries' ? 0 : -1} type="button"
          onClick={() => setTab('libraries')} onKeyDown={handleTabKey}
        >
          <LibraryBig size={18} aria-hidden="true" /> Libraries
        </button>
        <button
          ref={stockTab} id="stock-tab" role="tab" aria-selected={tab === 'stock'}
          aria-controls="stock-panel" tabIndex={tab === 'stock' ? 0 : -1} type="button"
          onClick={() => setTab('stock')} onKeyDown={handleTabKey}
        >
          <Gamepad2 size={19} aria-hidden="true" /> Game stock
        </button>
        <button
          ref={usersTab} id="users-tab" role="tab" aria-selected={tab === 'users'}
          aria-controls="users-panel" tabIndex={tab === 'users' ? 0 : -1} type="button"
          onClick={() => setTab('users')} onKeyDown={handleTabKey}
        >
          <UsersRound size={18} aria-hidden="true" /> Users
        </button>
      </div>

      {isError && (
        <div className="admin-query-error">
          <p role="alert">{apiErrorMessage(error, 'Libraries could not be loaded.')}</p>
          <button className="admin-text-button" type="button" onClick={() => void reloadLibraries()}>Try again</button>
        </div>
      )}
      {!isError && !libraries && <p className="admin-empty" role="status">Loading libraries…</p>}

      <div id="libraries-panel" role="tabpanel" aria-labelledby="libraries-tab" hidden={tab !== 'libraries'}>
        {tab === 'libraries' && libraries && <LibrariesPanel libraries={libraries} onOpenStock={openLibraryStock} />}
      </div>
      <div id="stock-panel" role="tabpanel" aria-labelledby="stock-tab" hidden={tab !== 'stock'}>
        {tab === 'stock' && currentLibrary && (
          <>
            <div className="admin-library-select">
              <label htmlFor="admin-stock-library">Library location</label>
              <select id="admin-stock-library" value={currentLibrary.id} onChange={(event) => setLibraryId(event.target.value)}>
                {libraries?.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}
              </select>
            </div>
            <StockPanel key={currentLibrary.id} library={currentLibrary} />
          </>
        )}
        {tab === 'stock' && libraries?.length === 0 && (
          <p className="admin-empty">Create a library in the Libraries tab to start tracking stock.</p>
        )}
      </div>
      <div id="users-panel" role="tabpanel" aria-labelledby="users-tab" hidden={tab !== 'users'}>
        {tab === 'users' && libraries && <UsersPanel currentUserId={currentUserId} libraries={libraries} />}
      </div>
    </div>
  )
}
