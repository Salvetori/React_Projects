import { useState, type ReactNode } from 'react'
import { ArrowLeft, Bookmark, Gamepad2 } from 'lucide-react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { AdminPage } from './admin/AdminPage'
import { apiErrorMessage, libraryApi, useGetCatalogQuery, useGetSessionQuery, useLogoutMutation, type SessionUser } from './app/libraryApi'
import { LoginPage } from './app/LoginPage'
import { useAppDispatch, useAppSelector, type AppDispatch } from './app/store'
import { CatalogPage } from './catalog/CatalogPage'
import { GameAvailability, GameCard, GameCover, SaveGameButton } from './catalog/GameCard'
import type { Catalog, Game, Library } from './catalog/games'

function MissingPage() {
  return (
    <section className="empty-state secondary-page">
      <Gamepad2 size={36} aria-hidden="true" />
      <h1>Page not found</h1>
      <p>Try finding your game in the catalog.</p>
      <Link className="action-link" to="/">Back to catalog</Link>
    </section>
  )
}

const EMPTY_SAVED_IDS: readonly string[] = []

function GameDetails({ catalog, accountKey }: { catalog: Catalog; accountKey: string }) {
  const { slug } = useParams()
  const game: Game | undefined = catalog.games.find((entry) => entry.slug === slug)

  if (game === undefined)
    return <MissingPage />

  return (
    <section className="secondary-page">
      <Link className="back-link" to="/"><ArrowLeft size={18} aria-hidden="true" /> Back to catalog</Link>
      <div className="game-detail">
        <GameCover game={game} />
        <div className="game-detail__info">
          <p className="game-card__platform">{game.platform} <span aria-hidden="true">·</span> {game.genre}</p>
          <h1>{game.title}</h1>
          <p>{game.description}</p>
          <GameAvailability game={game} />
          <ul className="detail-stock" aria-label="Availability by library">
            {game.stock.map(({ libraryId, availableCopies }) => {
              const library: Library | undefined = catalog.libraries.find((entry) => entry.id === libraryId)

              if (library === undefined)
                return null

              return <li key={libraryId}><span>{library.name}</span><span>{availableCopies} available</span></li>
            })}
          </ul>
          <SaveGameButton game={game} accountKey={accountKey} withLabel />
        </div>
      </div>
    </section>
  )
}

function MyLibrary({ games, accountKey }: { games: readonly Game[]; accountKey: string }) {
  const savedIds: readonly string[] = useAppSelector((state) => state.savedGames.byAccount[accountKey] ?? EMPTY_SAVED_IDS)
  const savedGames: readonly Game[] = games.filter((game) => savedIds.includes(game.id))

  return (
    <section className="secondary-page">
      <h1>My Library</h1>
      <p className="secondary-page__intro">Your saved games</p>
      {savedGames.length > 0 ? (
        <div className="game-grid">
          {savedGames.map((game) => <GameCard key={game.id} game={game} accountKey={accountKey} />)}
        </div>
      ) : (
        <div className="empty-state">
          <Bookmark size={34} aria-hidden="true" />
          <h2>No saved games yet</h2>
          <p>Save a game from the catalog to find it here later.</p>
          <Link className="action-link" to="/">Browse games</Link>
        </div>
      )}
    </section>
  )
}

function UserPages({ user, loginReturn }: { user: SessionUser; loginReturn: string }) {
  const accountKey: string = `user:${user.username.toLowerCase()}`
  const { currentData: catalog, isError, refetch } = useGetCatalogQuery(
    { userId: user.id, libraryId: user.libraryId },
    { refetchOnFocus: true },
  )

  if (catalog === undefined) {
    if (isError) {
      return (
        <section className="empty-state" role="alert">
          <h1>Could not load the catalog</h1>
          <button type="button" className="action-link" onClick={() => void refetch()}>Retry</button>
        </section>
      )
    }

    return <p className="empty-state" role="status">Loading the catalog…</p>
  }

  return (
    <Routes>
      <Route path="/" element={<CatalogPage catalog={catalog} accountKey={accountKey} />} />
      <Route path="/games/:slug" element={<GameDetails catalog={catalog} accountKey={accountKey} />} />
      <Route path="/my-library" element={<MyLibrary games={catalog.games} accountKey={accountKey} />} />
      <Route path="/login" element={<Navigate to={loginReturn} replace />} />
      <Route path="/admin/*" element={<Navigate to="/" replace />} />
      <Route path="*" element={<MissingPage />} />
    </Routes>
  )
}

export default function App() {
  const location = useLocation()
  const dispatch: AppDispatch = useAppDispatch()
  const { data: session, isError, refetch } = useGetSessionQuery(undefined, { refetchOnFocus: true })
  const [logout, { isLoading: isSigningOut }] = useLogoutMutation()
  const [signOutError, setSignOutError] = useState<string>('')
  const returnTo: unknown = location.state?.returnTo
  const loginReturn: string = typeof returnTo === 'string' &&
    (returnTo === '/my-library' || returnTo.startsWith('/games/')) ? returnTo : '/'

  async function handleSignOut(): Promise<void> {
    setSignOutError('')

    try {
      await logout().unwrap()
      dispatch(libraryApi.util.resetApiState())
    } catch (error: unknown) {
      setSignOutError(apiErrorMessage(error, 'Could not sign out. Try again.'))
    }
  }

  let page: ReactNode

  if (session === undefined) {
    page = isError ? (
      <section className="empty-state" role="alert">
        <h1>Could not connect to Game Library</h1>
        <p>Check that the Game Library API is running, then try again.</p>
        <button className="action-link" type="button" onClick={() => void refetch()}>Retry</button>
      </section>
    ) : <p role="status" className="empty-state">Checking your session…</p>
  } else if (session.user === null) {
    page = (
      <Routes>
        <Route path="/login" element={<LoginPage demoEnabled={session.demoEnabled} />} />
        <Route path="*" element={<Navigate to="/login" replace state={{ returnTo: location.pathname }} />} />
      </Routes>
    )
  } else if (session.user.role === 'admin') {
    page = (
      <Routes>
        <Route path="/admin" element={<AdminPage key={session.user.id} currentUserId={session.user.id} />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Routes>
    )
  } else if (session.user.role === 'user') {
    page = <UserPages key={session.user.id} user={session.user} loginReturn={loginReturn} />
  } else {
    page = <p className="empty-state" role="alert">This account has an unsupported role.</p>
  }

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-header">
        <div className="shell site-header__inner">
          <Link className="site-brand" to="/">
            <span className="site-brand__mark"><Gamepad2 size={23} strokeWidth={1.7} aria-hidden="true" /></span>
            <span>Game Library</span>
          </Link>
          {session?.user && (
            <nav className="site-nav" aria-label="Main navigation">
              {session.user.role === 'admin' ? (
                <NavLink to="/admin">Administration</NavLink>
              ) : (
                <>
                  <NavLink to="/" end>Catalog</NavLink>
                  <NavLink to="/my-library"><Bookmark size={16} aria-hidden="true" /> My Library</NavLink>
                </>
              )}
              <button className="site-nav__signout" type="button" disabled={isSigningOut} onClick={handleSignOut}>
                {isSigningOut ? 'Signing out…' : 'Sign out'}
              </button>
            </nav>
          )}
        </div>
      </header>

      <main id="main" className="shell site-main" tabIndex={-1}>
        {signOutError && <p className="form-error" role="alert">{signOutError}</p>}
        {page}
      </main>

      <footer className="site-footer">
        <div className="shell"><Gamepad2 size={17} aria-hidden="true" /> <span>Game Library</span></div>
      </footer>
    </>
  )
}
