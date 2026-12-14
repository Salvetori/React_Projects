import { Bookmark, Gamepad2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { gameSaved, savedGameRemoved } from '../app/savedGamesSlice'
import { useAppDispatch, useAppSelector, type AppDispatch } from '../app/store'
import type { Game } from './games'

type GameProps = { game: Game }
type SavedGameProps = GameProps & { accountKey: string; withLabel?: boolean }

export function GameCover({ game }: GameProps) {
  if (game.photoUrl) {
    return (
      <div className="game-cover game-cover--photo">
        <img src={game.photoUrl} alt="" loading="lazy" />
      </div>
    )
  }

  if (game.coverIndex === null) {
    return <div className="game-cover game-cover--plain" aria-hidden="true"><Gamepad2 size={46} strokeWidth={1.45} /></div>
  }

  return <div className={`game-cover game-cover--${game.coverIndex}`} aria-hidden="true" />
}

export function GameAvailability({ game }: GameProps) {
  if (game.availableCopies === 0) {
    return <span className="availability availability--unavailable">Checked out</span>
  }

  const unit: string = game.availableCopies === 1 ? 'copy' : 'copies'
  return <span className="availability">{game.availableCopies} {unit} available</span>
}

export function SaveGameButton({ game, accountKey, withLabel = false }: SavedGameProps) {
  const dispatch: AppDispatch = useAppDispatch()
  const isSaved: boolean = useAppSelector((state) => state.savedGames.byAccount[accountKey]?.includes(game.id) ?? false)

  function handleSaveClick(): void {
    if (isSaved) {
      dispatch(savedGameRemoved({ accountKey, gameId: game.id }))
      return
    }

    dispatch(gameSaved({ accountKey, gameId: game.id }))
  }

  return (
    <button
      className={withLabel ? 'save-button save-button--named' : 'save-button'}
      type="button"
      aria-label={withLabel ? undefined : `Save ${game.title}`}
      aria-pressed={isSaved}
      onClick={handleSaveClick}
    >
      <Bookmark size={17} aria-hidden="true" />
      {withLabel && <span>Save to My Library</span>}
    </button>
  )
}

export function GameCard({ game, accountKey }: SavedGameProps) {
  return (
    <article className="game-card">
      <div className="game-card__art">
        <Link to={`/games/${game.slug}`} aria-label={`View ${game.title}`}>
          <GameCover game={game} />
        </Link>
        <SaveGameButton game={game} accountKey={accountKey} />
      </div>
      <div className="game-card__body">
        <p className="game-card__platform">{game.platform}</p>
        <h3><Link to={`/games/${game.slug}`}>{game.title}</Link></h3>
        <p className="game-card__genre">{game.genre}</p>
        <GameAvailability game={game} />
      </div>
    </article>
  )
}
