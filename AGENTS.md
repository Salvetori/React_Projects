# Game Library agent guide

## Open flow

Open flow is a project requirement. In each function that owns a decision, a reader should be able to follow the inputs, conditions, effects, and exit from top to bottom.

- Show branches based on role, status, source, or mode where the code acts on them. Keep each branch's checks, dispatches, writes, and outcome together.
- Use guard clauses for early exits and a `switch` for a finite set of distinct outcomes. Use `else` when the continuation needs it.
- Keep short, one-off work inline. Extract a function for substantial work, a real named concept, or logic shared across callers. The owner should still show when that work runs.
- Keep a small, fixed set of routes visible in the owning function. Use a dispatch map or interchangeable handlers only when the feature genuinely needs interchangeable behavior.

## React and Redux ownership

- Keep feature state, event handlers, and small rendering decisions in the component that owns the workflow. Extract a child component when it owns a distinct UI responsibility or serves multiple views.
- Put user-triggered behavior in the initiating event handler. Keep incidental UI state local and compute derived values from the current inputs. Use effects for synchronization with external systems such as browser storage.
- Use Redux Toolkit slices for shared client state. Give actions names that describe the change, put the state transition in the reducer, and keep I/O at the owning boundary. Use selectors to read state and share derived values.
- Use RTK Query for API data. Declare cache relationships on the endpoints. Keep meaningful success and error branches in the handler that makes the request, including an explicit availability refresh after a hold conflict.
- Keep authorization and write invariants at the server boundary. A component may show what the user can do, and the server must still enforce the rule before writing.

## Fail clearly

- Surface missing required configuration, providers, or invalid required state at the boundary where they are discovered. Give the failure enough detail to identify the cause.
- Treat expected loading, empty, offline, and rejected-request states as visible branches. Show the known outcome and the action the user can take, if any.
- Add recovery or fallback behavior only when it is part of the requested behavior. Treat an unsupported mode as an error.

## TypeScript style

- Use `camelCase` for functions, variables, fields, props, and Redux actions. Use `PascalCase` for React components, types, and classes. Use `SCREAMING_SNAKE_CASE` for fixed constants.
- Give named local variables explicit TypeScript types. When destructuring a typed result, carry through the types from that result. Use `const` by default and reserve `let` for reassignment.
- Aim for four meaningful words or fewer in function and variable names. Count the words after common prefixes such as `try`, `get`, `set`, `is`, `has`, `can`, `should`, and `build`. Prefer a longer, descriptive name when it reads more clearly.
- Use domain names that tell readers what a value represents. Favor `availableCopies` and `patronId` over abbreviations.
- Omit braces for an `if` body with one statement. Use braces when the body has multiple statements.

## Working with the user

- Treat the user's terminology and approved snippets as binding. Preserve the supplied structure, branch order, naming, and ownership. Supporting validation, hooks, wrappers, repairs, fallbacks, or migrations require an explicit request when they extend an approved snippet.
- Surface tradeoffs when they materially affect the requested flow. Clarify missing decisions that would change the intended behavior or the approved structure. Resolve routine implementation details using the existing conventions.
- Preserve comments and documents the user has explicitly marked as protected. Change a protected item when the user asks to revise that item.

See [Code examples](AGENT_CODE_EXAMPLES.md) for React and Redux Toolkit patterns.
