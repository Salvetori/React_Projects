# Open flow examples

These TypeScript examples apply the [agent guide](AGENTS.md) to Game Library. Follow each workflow from its entry point through its checks, state changes, and outcome. The filenames label the examples.

## Save a game with a Redux Toolkit slice

In `GameCard.tsx`, the click handler reads the current saved state and dispatches the action that matches it. In `savedGamesSlice.ts`, each action names its state change. Both the catalog and My Library can render the card with the same store.

### `savedGamesSlice.ts`

```ts
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

type SavedGamesState = {
  ids: string[];
};

const INITIAL_STATE: SavedGamesState = { ids: [] };

const savedGamesSlice = createSlice({
  name: "savedGames",
  initialState: INITIAL_STATE,
  reducers: {
    gameSaved(state, action: PayloadAction<string>) {
      const gameId: string = action.payload;

      if (state.ids.includes(gameId))
        return;

      state.ids.push(gameId);
    },
    savedGameRemoved(state, action: PayloadAction<string>) {
      const savedIndex: number = state.ids.indexOf(action.payload);

      if (savedIndex === -1)
        return;

      state.ids.splice(savedIndex, 1);
    },
  },
});

export const { gameSaved, savedGameRemoved } = savedGamesSlice.actions;
export const savedGamesReducer = savedGamesSlice.reducer;
```

### `GameCard.tsx`

```tsx
import { gameSaved, savedGameRemoved } from "./savedGamesSlice";
import { useAppDispatch, useAppSelector, type AppDispatch } from "./store";

type GameCardProps = {
  gameId: string;
  title: string;
};

export function GameCard({ gameId, title }: GameCardProps) {
  const dispatch: AppDispatch = useAppDispatch();
  const isSaved: boolean = useAppSelector((state) =>
    state.savedGames.ids.includes(gameId),
  );

  function handleSaveClick(): void {
    if (isSaved) {
      dispatch(savedGameRemoved(gameId));
      return;
    }

    dispatch(gameSaved(gameId));
  }

  return (
    <article>
      <h2>{title}</h2>
      <button type="button" aria-pressed={isSaved} onClick={handleSaveClick}>
        Save game
      </button>
    </article>
  );
}
```

Mount `savedGamesReducer` at `state.savedGames` and provide the app's typed Redux hooks through `store.ts`. Synchronize saved IDs with browser storage at the store boundary. The reducer only owns the update to `ids`.

## Place a hold with RTK Query

`GameDetails.tsx` owns the click. It checks the session role, network state, and displayed availability before sending the request. A successful hold refreshes affected queries through endpoint tags. A last-copy conflict refreshes availability in the handler and tells the patron what happened. The server verifies the patron role and claims the physical copy in its transaction.

### `libraryApi.ts`

```ts
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";

export type Game = {
  id: string;
  title: string;
  availableCopies: number;
};

type Hold = {
  id: string;
  gameId: string;
};

export const libraryApi = createApi({
  reducerPath: "libraryApi",
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  tagTypes: ["Availability", "MyHolds"],
  endpoints: (builder) => ({
    getCatalog: builder.query<Game[], void>({
      query: () => "/games",
      providesTags: ["Availability"],
    }),
    getGame: builder.query<Game, string>({
      query: (slug) => `/games/${encodeURIComponent(slug)}`,
      providesTags: ["Availability"],
    }),
    getMyHolds: builder.query<Hold[], void>({
      query: () => "/holds/mine",
      providesTags: ["MyHolds"],
    }),
    placeHold: builder.mutation<Hold, string>({
      query: (gameId) => ({ url: "/holds", method: "POST", body: { gameId } }),
      invalidatesTags: (_hold, error) => {
        if (error !== undefined)
          return [];

        return ["Availability", "MyHolds"];
      },
    }),
  }),
});

export const { usePlaceHoldMutation } = libraryApi;
```

### `GameDetails.tsx`

```tsx
import { useState } from "react";
import { libraryApi, usePlaceHoldMutation, type Game } from "./libraryApi";
import { useAppDispatch, type AppDispatch } from "./store";

type GameDetailsProps = {
  game: Game;
  role: "guest" | "patron" | "staff";
  isOnline: boolean;
};

export function GameDetails({ game, role, isOnline }: GameDetailsProps) {
  const dispatch: AppDispatch = useAppDispatch();
  const [feedback, setFeedback] = useState<string>("");
  const [placeHold, { isLoading: isPlacingHold }] = usePlaceHoldMutation();

  async function handlePlaceHold(): Promise<void> {
    if (isPlacingHold)
      return;

    switch (role) {
      case "guest":
        setFeedback("Sign in as a patron to place a hold.");
        return;
      case "staff":
        setFeedback("Switch to a patron account to place a hold.");
        return;
      case "patron":
        break;
      default: {
        const unknownRole: never = role;
        throw new Error(`Unsupported role: ${unknownRole}`);
      }
    }

    if (!isOnline) {
      setFeedback("Connect to the internet to place a hold.");
      return;
    }

    if (game.availableCopies === 0) {
      setFeedback("All copies of this game are currently unavailable.");
      return;
    }

    setFeedback("");

    try {
      await placeHold(game.id).unwrap();
      setFeedback("Check My Library for pickup details.");
    } catch (error: unknown) {
      if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        error.status === 409
      ) {
        dispatch(libraryApi.util.invalidateTags(["Availability"]));
        setFeedback("Another patron held the last copy.");
        return;
      }

      setFeedback("We couldn't confirm the hold.");
    }
  }

  return (
    <section>
      <h1>{game.title}</h1>
      {isOnline ? (
        <p>{game.availableCopies} available</p>
      ) : (
        <p>Connect to check availability.</p>
      )}
      <button type="button" onClick={handlePlaceHold} disabled={isPlacingHold}>
        Place hold
      </button>
      <p role="status">{feedback}</p>
    </section>
  );
}
```

Register the API reducer and middleware in the store. The route supplies loaded game data to `GameDetails` and owns its loading, missing-title, and request-failure views. The `Availability` tag covers both catalog and detail queries, so both can show the updated copy count.

## Review the flow

- Can you find the event handler and read the order of the important checks?
- Does each branch show the write, dispatch, user message, or early exit it leads to?
- Can you find the Redux action in its slice and see what it changes?
- Can you tell which queries refresh after success or conflict?
- Do extracted components and functions have a responsibility you can name from their callers?
