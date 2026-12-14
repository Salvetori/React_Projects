import { useRef, useState, type RefObject } from 'react'
import { ArrowDown, Gamepad2, Search, X } from 'lucide-react'
import { GameCard } from './GameCard'
import { PLATFORMS, type Catalog, type Game, type Library, type Platform } from './games'

type PlatformFilter = 'all' | Platform

const FILTER_PLATFORMS: readonly PlatformFilter[] = ['all', ...PLATFORMS]

export function CatalogPage({ catalog, accountKey }: { catalog: Catalog; accountKey: string }) {
  const [search, setSearch] = useState<string>('')
  const [platform, setPlatform] = useState<PlatformFilter>('all')
  const [availableOnly, setAvailableOnly] = useState<boolean>(false)
  const searchInput: RefObject<HTMLInputElement | null> = useRef(null)
  const searchTerm: string = search.trim().toLowerCase()
  const library: Library | undefined = catalog.libraries[0]

  const visibleGames: readonly Game[] = catalog.games.filter((game) => {
    if (platform !== 'all' && game.platform !== platform)
      return false

    if (availableOnly && game.availableCopies === 0)
      return false

    return game.title.toLowerCase().includes(searchTerm)
  })

  function resetFilters(): void {
    setSearch('')
    setPlatform('all')
    setAvailableOnly(false)
    searchInput.current?.focus()
  }

  return (
    <>
      <section className="catalog-hero" aria-labelledby="catalog-title">
        <div className="catalog-hero__art" aria-hidden="true" />
        <div className="catalog-hero__content">
          <h1 id="catalog-title">Find your next<br />favorite game.</h1>
          <p>Borrow video games for free with your library card.</p>
          <a className="hero-link" href="#collection">Browse the collection <ArrowDown size={16} aria-hidden="true" /></a>
        </div>
      </section>

      <section id="collection" className="collection" aria-labelledby="collection-title">
        <div className="collection__header">
          <div>
            <h2 id="collection-title">Explore the catalog</h2>
            <p className="collection__count" role="status">
              {visibleGames.length} {visibleGames.length === 1 ? 'game' : 'games'}
              {library && <> at {library.name}</>}
            </p>
          </div>
          <div className="search-field" role="search">
            <label className="sr-only" htmlFor="game-search">Search games</label>
            <Search size={19} aria-hidden="true" />
            <input
              id="game-search"
              ref={searchInput}
              type="search"
              placeholder="Search games…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => {
                  setSearch('')
                  searchInput.current?.focus()
                }}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        <div className="collection__body">
          <aside className="catalog-filters" aria-label="Catalog filters">
            <fieldset>
              <legend>Platform</legend>
              <div className="platform-filters">
                {FILTER_PLATFORMS.map((option) => {
                  const count: number = option === 'all'
                    ? catalog.games.length
                    : catalog.games.filter((game) => game.platform === option).length

                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={platform === option}
                      onClick={() => setPlatform(option)}
                    >
                      <span>{option === 'all' ? 'All platforms' : option}</span>
                      <span className="platform-filters__count">{count}</span>
                    </button>
                  )
                })}
              </div>
            </fieldset>
            <label className="available-filter">
              <input
                type="checkbox"
                checked={availableOnly}
                onChange={(event) => setAvailableOnly(event.target.checked)}
              />
              Available now
            </label>
          </aside>

          {visibleGames.length > 0 ? (
            <div className="game-grid">
              {visibleGames.map((game) => <GameCard key={game.id} game={game} accountKey={accountKey} />)}
            </div>
          ) : catalog.games.length === 0 ? (
            <div className="empty-state">
              <Gamepad2 size={36} aria-hidden="true" />
              <h3>No games at this library yet</h3>
              <p>New games will appear here when your library adds stock.</p>
            </div>
          ) : (
            <div className="empty-state">
              <Gamepad2 size={36} aria-hidden="true" />
              <h3>No games found</h3>
              <p>Try another title or clear your filters.</p>
              <button className="action-link" type="button" onClick={resetFilters}>Clear filters</button>
            </div>
          )}
        </div>
      </section>
    </>
  )
}
