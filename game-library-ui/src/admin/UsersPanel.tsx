import { useId, useState, type FormEvent } from 'react'
import { Plus, UserRound } from 'lucide-react'
import {
  apiErrorMessage,
  useCreateUserMutation,
  useGetUsersQuery,
  useUpdateUserLibrariesMutation,
  type Account,
  type AdminLibrary,
} from '../app/libraryApi'

type Feedback = { message: string; tone: 'success' | 'error' }

function LibraryFields({ libraries, role, selectedIds = [], disabled = false }: {
  libraries: readonly AdminLibrary[]
  role: Account['role']
  selectedIds?: readonly string[]
  disabled?: boolean
}) {
  const fieldId: string = useId()

  if (role === 'user') {
    return (
      <div className="admin-field">
        <label htmlFor={fieldId}>Library</label>
        <select id={fieldId} name="libraryIds" required defaultValue={selectedIds[0] ?? ''} disabled={disabled}>
          <option value="" disabled>Choose a library</option>
          {libraries.map((library) => <option key={library.id} value={library.id}>{library.name}</option>)}
        </select>
      </div>
    )
  }

  return (
    <fieldset className="admin-library-choices" disabled={disabled}>
      <legend>Libraries managed</legend>
      {libraries.map((library) => (
        <label className="admin-library-option" key={library.id}>
          <input type="checkbox" name="libraryIds" value={library.id} defaultChecked={selectedIds.includes(library.id)} />
          <span>{library.name}</span>
        </label>
      ))}
    </fieldset>
  )
}

function CreateAccount({ libraries }: { libraries: readonly AdminLibrary[] }) {
  const [role, setRole] = useState<Account['role']>('user')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [createUser, { isLoading }] = useCreateUserMutation()

  async function handleCreateUser(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const form: HTMLFormElement = event.currentTarget
    const fields: FormData = new FormData(form)
    const username: string = String(fields.get('username') ?? '').trim()
    const password: string = String(fields.get('password') ?? '')
    const libraryIds: string[] = fields.getAll('libraryIds').map(String)

    if (!username) {
      setFeedback({ message: 'Enter a username.', tone: 'error' })
      return
    }

    if (libraryIds.length === 0) {
      setFeedback({ message: 'Choose at least one library for this account.', tone: 'error' })
      return
    }

    setFeedback(null)

    try {
      const account: Account = await createUser({ username, password, role, libraryIds }).unwrap()
      form.reset()
      setFeedback({ message: `${account.username} was created.`, tone: 'success' })
    } catch (error: unknown) {
      setFeedback({ message: apiErrorMessage(error, 'The account could not be created.'), tone: 'error' })
    }
  }

  return (
    <section className="admin-card" aria-labelledby="create-user-title">
      <div className="admin-card__header"><h2 id="create-user-title">Create an account</h2></div>
      {libraries.length === 0 ? (
        <p className="admin-empty">Create a library before assigning an account.</p>
      ) : (
        <form className="admin-form" onSubmit={handleCreateUser}>
          <div className="admin-field">
            <label htmlFor="new-account-name">Username</label>
            <input id="new-account-name" name="username" autoComplete="off" pattern="[A-Za-z0-9._\-]+" minLength={3} maxLength={64} aria-describedby="new-account-name-hint" required disabled={isLoading} />
            <span className="admin-field-hint" id="new-account-name-hint">Use 3–64 characters from A–Z, 0–9, dots, dashes, and underscores.</span>
          </div>
          <div className="admin-field">
            <label htmlFor="new-account-password">Password</label>
            <input id="new-account-password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={128} aria-describedby="new-account-password-hint" required disabled={isLoading} />
            <span className="admin-field-hint" id="new-account-password-hint">At least 10 characters.</span>
          </div>
          <div className="admin-field">
            <label htmlFor="new-account-role">Role</label>
            <select
              id="new-account-role"
              value={role}
              disabled={isLoading}
              onChange={(event) => setRole(event.target.value === 'admin' ? 'admin' : 'user')}
            >
              <option value="user">User</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <LibraryFields key={role} libraries={libraries} role={role} disabled={isLoading} />
          <button className="action-link" type="submit" disabled={isLoading}>
            <Plus size={17} aria-hidden="true" />
            {isLoading ? 'Creating…' : 'Create account'}
          </button>
          {feedback && <p className={`admin-feedback admin-feedback--${feedback.tone}`} role={feedback.tone === 'error' ? 'alert' : 'status'}>{feedback.message}</p>}
        </form>
      )}
    </section>
  )
}

function AccountAssignments({ account, libraries, onCancel, onSaved }: {
  account: Account
  libraries: readonly AdminLibrary[]
  onCancel: () => void
  onSaved: (username: string) => void
}) {
  const [errorMessage, setErrorMessage] = useState<string>('')
  const [updateLibraries, { isLoading }] = useUpdateUserLibrariesMutation()

  async function handleSaveAssignments(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    const fields: FormData = new FormData(event.currentTarget)
    const libraryIds: string[] = fields.getAll('libraryIds').map(String)

    if (account.role === 'user' && libraryIds.length !== 1) {
      setErrorMessage('Choose one library for this user.')
      return
    }

    setErrorMessage('')

    try {
      await updateLibraries({ userId: account.id, libraryIds }).unwrap()
      onSaved(account.username)
    } catch (error: unknown) {
      setErrorMessage(apiErrorMessage(error, 'Library assignments could not be updated.'))
    }
  }

  return (
    <form id={`account-libraries-${account.id}`} className="admin-form admin-assignments" onSubmit={handleSaveAssignments} aria-label={`Edit libraries for ${account.username}`}>
      <LibraryFields libraries={libraries} role={account.role} selectedIds={account.libraryIds} disabled={isLoading} />
      <div className="admin-assignments__actions">
        <button className="action-link" type="submit" disabled={isLoading}>
          {isLoading ? 'Saving…' : 'Save assignments'}
        </button>
        <button className="admin-text-button" type="button" disabled={isLoading} onClick={onCancel}>Cancel</button>
      </div>
      {errorMessage && <p className="admin-feedback admin-feedback--error" role="alert">{errorMessage}</p>}
    </form>
  )
}

export function UsersPanel({ currentUserId, libraries }: {
  currentUserId: string
  libraries: readonly AdminLibrary[]
}) {
  const { data: accounts, isError, error, refetch } = useGetUsersQuery()
  const [editingId, setEditingId] = useState<string>('')
  const [savedMessage, setSavedMessage] = useState<string>('')

  return (
    <div className="admin-grid">
      <section className="admin-card" aria-labelledby="account-list-title">
        <div className="admin-card__header">
          <h2 id="account-list-title">Users and admins</h2>
          <p>Library assignments shown for the locations you manage.</p>
        </div>
        {isError && (
          <div className="admin-query-error">
            <p role="alert">{apiErrorMessage(error, 'Accounts could not be loaded.')}</p>
            <button type="button" className="admin-text-button" onClick={() => void refetch()}>Try again</button>
          </div>
        )}
        {!isError && !accounts && <p className="admin-empty" role="status">Loading accounts…</p>}
        {accounts?.length === 0 && <p className="admin-empty">No accounts to show yet.</p>}
        {savedMessage && <p className="admin-feedback admin-account-feedback" role="status">{savedMessage}</p>}

        {accounts && accounts.length > 0 && (
          <ul className="admin-library-list admin-account-list">
            {accounts.map((account) => {
              const isCurrentUser: boolean = account.id === currentUserId
              const isEditing: boolean = !isCurrentUser && editingId === account.id
              const libraryNames: string[] = libraries.filter((library) => account.libraryIds.includes(library.id)).map((library) => library.name)

              return (
                <li key={account.id}>
                  <span className="admin-library-list__icon" aria-hidden="true"><UserRound size={19} /></span>
                  <div>
                    <h3>{account.username}</h3>
                    <p>{account.role === 'admin' ? 'Admin' : 'User'}{isCurrentUser && ' · Your account'}</p>
                    <p>{libraryNames.length > 0 ? libraryNames.join(', ') : 'No libraries in your scope'}</p>
                  </div>
                  <button
                    className="admin-text-button"
                    type="button"
                    disabled={isCurrentUser || libraries.length === 0}
                    aria-label={`Edit libraries for ${account.username}`}
                    aria-expanded={isEditing}
                    aria-controls={isEditing ? `account-libraries-${account.id}` : undefined}
                    onClick={() => {
                      setSavedMessage('')
                      setEditingId(isEditing ? '' : account.id)
                    }}
                  >
                    Edit libraries
                  </button>
                  {isEditing && (
                    <AccountAssignments
                      account={account}
                      libraries={libraries}
                      onCancel={() => setEditingId('')}
                      onSaved={(username) => {
                        setEditingId((activeId) => activeId === account.id ? '' : activeId)
                        setSavedMessage(`Library assignments for ${username} were saved.`)
                      }}
                    />
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <CreateAccount libraries={libraries} />
    </div>
  )
}
