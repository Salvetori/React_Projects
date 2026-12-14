# 02 · Live catalog

## Outcome

The Game Library catalog reads live data from ASP.NET Core and SQLite. Users sign in to browse titles at their assigned library. Admins sign in to create libraries, manage assignments, and add photographed titles and physical stock.

## Prerequisite

Complete the [adaptive catalog](../01-adaptive-catalog/README.md) first. Reuse its stable title IDs and detail slugs in the database seed.

## Build

- Set up ASP.NET Core in `game-library-api` with EF Core and SQLite. Seed game titles and physical copies. Associate each copy with its title and library, and query catalog availability with LINQ.
- Add demo user and admin sign-in. Display both logins in the gray box on the sign-in view. Require the admin role and a library assignment to add stock to that library.
- Add **Libraries**, **Users**, and **Game stock** tabs where admins can manage accounts and library assignments, add copies of existing games, and register new titles with a photo and their first copies.
- Fetch the user's assigned catalog with RTK Query. Resolve detail slugs and per-account saved title IDs against that catalog.
- Render loading, empty, and failure states for catalog and detail requests. Treat a missing title as a distinct result and give patrons a way back to the catalog.
- Document local startup and the demo accounts in the [project README](../../../README.md).

## Done when

- [ ] The API initializes and seeds a fresh local database using the documented setup.
- [ ] The catalog and direct detail links load API data. The same saved title IDs still resolve after the switch from fixture data.
- [ ] Search, platform and availability filters, and the adaptive phone and desktop layouts work. A filter that matches zero titles shows the empty state.
- [ ] An admin can create a library, assign accounts, add copies of an existing game, and upload a photo when registering a new game with initial stock. Users assigned to that library can browse the new title and see its photo.
- [ ] Users are assigned exactly one library and admins can manage more than one. User and signed-out sessions receive an authorization error if they call an admin endpoint directly.
- [ ] Slow and failed API responses show distinct loading and error states. An unknown detail slug shows the missing-title page.

## Demo

Sign in as an admin, create a library, and assign a user to it. Register a title with its photo and first copies. Sign in as the assigned user and open the title to see its photo and availability.

[Project roadmap](../../../README.md) · [Next milestone](../03-patron-holds/README.md)
