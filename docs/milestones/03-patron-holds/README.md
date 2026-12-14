# 03 · Patron holds

## Outcome

Patrons can sign in, hold an available game for pickup, and cancel the hold from **My Library**. The catalog updates as copies become available or unavailable.

## Prerequisite

[Milestone 2 · Live catalog](../02-live-catalog/README.md) loads games and branch stock from SQLite through ASP.NET Core and RTK Query. The API already distinguishes client and admin sessions.

## Build

- Add a second demo client account to test holds in separate browser sessions. Derive the patron ID and role from the server-managed session on every protected request.
- Add a **Place hold** action to the game detail page. Patrons request a title and pickup library, and the server selects an available physical copy at that library and records the hold in the same transaction.
- Store one lending record per hold and keep it through its lifecycle. Use a database constraint to allow at most one active record per physical copy. A held or checked-out record counts as active, and a cancelled or returned record frees the copy.
- Show the signed-in patron’s holds in **My Library**. Allow the patron to cancel their own holds while they are waiting for pickup.
- Refresh **My Library** and catalog availability after a hold or cancellation. If another patron claims the last copy first, refresh availability and explain the conflict on the game detail page.

## Done when

- [ ] A patron can sign in, hold an available title, and see **Ready for pickup** in **My Library** after a reload.
- [ ] Two simultaneous requests for the last copy produce one hold and one HTTP 409 response. The patron who receives the conflict sees updated availability.
- [ ] Cancelling a hold frees its copy and updates both the catalog and **My Library**.
- [ ] Signed-out requests to place or cancel a hold are rejected. A patron cannot read or cancel another patron’s hold by changing an ID in the request.

## Demo

Open a game with one available copy as two patrons in separate browser sessions. Place the hold as the first patron, then try from the second session while it still shows the old availability. Show the conflict, cancel the first hold, then confirm that the second patron can place their own.

[Project roadmap](../../../README.md) · [Next milestone](../04-staff-circulation/README.md)
