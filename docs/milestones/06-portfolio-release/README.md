# 06 · Portfolio release

## Outcome

A reviewer can open a live Game Library demo, try both patron and staff workflows, and understand how the app handles the last available copy and offline browsing.

## Prerequisite

[Milestone 5 · Installable PWA](../05-installable-pwa/README.md) verifies installation and offline browsing.

## Build

- Deploy the production frontend and API with HTTPS and a hosted relational database. Apply the EF Core migrations for the chosen provider. Set up a demo environment with games, physical copies, two patron accounts, and an admin account.
- Stage a game with one available copy for the conflict walkthrough. Document how to restore that scenario after a demo so it is repeatable.
- Update the project README with the live demo link, demo sign-in instructions, a screenshot, and verified local setup, migration, seed, and run commands.
- Document the two design choices a reviewer can see in the demo. Explain how the database resolves competing holds and what the service worker makes available offline.

## Done when

- [ ] The live URL opens the sign-in page in a fresh browser session, and the documented demo accounts take reviewers to the correct side of the app.
- [ ] The catalog, My Library, and staff desk work at phone and desktop widths. Test keyboard navigation through search, saving a game, and placing a hold.
- [ ] A patron can take the last copy. A second patron who opened the game earlier gets a conflict and sees updated availability.
- [ ] Staff can check out that copy, the first patron sees its 14-day due date, and returning it makes the copy available again.
- [ ] Installing the live app and reopening it offline after an online visit works on a supported phone or desktop browser.
- [ ] The documented local setup works from a clean checkout.

## Demo

Open the same game in two patron sessions and place competing holds. Show the successful hold and the second patron's updated availability. Use the staff desk to check out and return the copy. Finish by relaunching the installed app offline and browsing the cached catalog.

[Project roadmap](../../../README.md)
