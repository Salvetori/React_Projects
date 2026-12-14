# 01 · Adaptive catalog

## Outcome

Game Library has a client-facing catalog of physical video games. Patrons can find a game, open its details, and save it for later on the same browser. The catalog and its controls work on phones and larger screens.

## Prerequisite

Start here with the React workspace in `game-library-ui`.

## Build

- Set up the Vite, React, and TypeScript app with routes for the catalog, game details, and My Library.
- Seed a small local catalog that covers multiple platforms and includes a title with zero available copies. Give each title a stable ID for saved games and a stable slug for detail links. Carry both forward into the live catalog.
- Build the catalog around search, a platform filter, cover art, and an availability label. Show a clear empty state with a way to reset the search or filters.
- Use adaptive SCSS for a cover grid and compact filters on phones, with a filter sidebar and wider grid on desktop. Keep focus visible and controls reachable by keyboard.
- Use Redux Toolkit `savedGamesSlice` to store saved title IDs. Share the state across the catalog, detail page, and My Library, and persist it locally so it survives a reload.

## Done when

- [ ] A patron can search by title, filter by platform, clear a search or filter, and open a title from the results.
- [ ] A detail URL opens directly and an unknown slug shows a helpful missing-title page.
- [ ] Saving or removing a game updates the catalog, detail page, and My Library. Saved IDs survive a page reload in the same browser.
- [ ] The catalog fits a phone-width viewport and a desktop viewport. Search, filters, game links, and save controls work with visible keyboard focus.
- [ ] The catalog distinguishes available titles, titles with zero copies available, and searches with zero results.

## Demo

On a phone-width screen, filter by platform, open a game, and save it. Open My Library and reload to show that the title stays saved. Widen the window to show the desktop filter layout.

[Project roadmap](../../../README.md) · [Next milestone](../02-live-catalog/README.md)
