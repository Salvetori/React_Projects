# 05 · Installable PWA

## Outcome

Patrons can install Game Library and browse previously viewed titles offline after a successful online visit. The app shows when a connection is needed to sign in, check live availability, or act on a loan.

## Prerequisite

[Milestone 4 · Staff circulation](../04-staff-circulation/README.md) completes the online lending workflow.

## Build

- Add a web app manifest with the Game Library name, icons, theme colors, and a start URL that opens the catalog.
- Use a service worker to cache the production app shell, offline title metadata, and artwork. Keep authentication responses, account data, and staff records outside the offline cache.
- Give previously loaded catalog titles an offline view. Show an offline fallback when a page needs data that the device has yet to cache.
- Show a clear offline status on catalog and detail pages. Mark cached availability as out of date, explain that holds and staff actions require a connection, and refresh availability when the app reconnects.
- Check the installed layout at phone widths. Keep the offline status, navigation, and borrowing controls readable and reachable in the standalone app.

## Done when

- [ ] A supported browser can install the production build from a secure origin and launch it from an app icon.
- [ ] After an online visit, closing and reopening the app offline loads the catalog and a previously opened game with its cached cover and description.
- [ ] An uncached game page gives the patron a clear way back to cached browsing.
- [ ] Offline screens explain that availability needs a connection, and the app refreshes availability when the network returns.
- [ ] Sign-in, My Library's server-provided hold and loan details, and the staff queue require a connection. Verify that the service worker cache contains only the app shell and offline catalog resources.
- [ ] Trying to place or cancel a hold, check out a copy, or return one offline leaves lending state intact and gives the user a clear status.

## Demo

Install the app on a phone or in a desktop browser. Open the catalog and a game, go offline, and relaunch the installed app. Browse the cached pages, then reconnect and verify that the game shows current availability again.

[Project roadmap](../../../README.md) · [Next milestone](../06-portfolio-release/README.md)
