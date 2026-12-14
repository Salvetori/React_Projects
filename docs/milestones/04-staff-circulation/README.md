# 04 · Staff circulation

## Outcome

Staff can check out held games, record returns, and see what is waiting for pickup. Patrons can see the due date of each active loan in **My Library**.

## Prerequisite

[Milestone 3 · Patron holds](../03-patron-holds/README.md) adds patron sessions and holds tied to individual physical copies.

## Build

- Add a staff desk to the admin side with separate views for holds awaiting pickup and games that are checked out. Show the title, library, copy identifier, patron, and due date where applicable.
- Check out a held game using its existing lending record and physical copy. Record checkout and set the due date to 14 calendar days after checkout using the library’s local date.
- Record returns against checked-out loans and make their copies available again. Apply each transition atomically so simultaneous requests cannot advance the same record twice.
- Require an admin session on the server for the queue, checkout, and return actions. Show the patron’s checkout status and due date in **My Library**, and refresh the affected views after staff actions.

## Done when

- [ ] Staff can see a new hold, check out its copy, then find the loan in the checked-out view. The patron sees the correct due date after refreshing **My Library**.
- [ ] A held or checked-out copy is unavailable in the client catalog. A returned copy becomes available and can be held again.
- [ ] Repeated checkout or return requests preserve the original timestamps and due date. Checkout of a cancelled hold and return of a held game are rejected.
- [ ] Patron and signed-out sessions are rejected when they access staff data or call staff actions directly.
- [ ] Staff can complete checkout and return using touch on a phone and using a keyboard on desktop.

## Demo

Hold a game as a patron and open the staff desk in a separate session. Check out the game, show its due date in **My Library**, then return it and show the copy available in the client catalog.

[Project roadmap](../../../README.md) · [Next milestone](../05-installable-pwa/README.md)
