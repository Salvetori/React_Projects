# Game Library

Game Library is a portfolio project for a public library system that lends physical video games. Users sign in to browse and save titles at their assigned library. Admins create libraries, manage accounts and library assignments, and stock their libraries with existing titles or new games with photos. Holds, checkout, returns, and the installable PWA are planned milestones.

## Project layout

- [`game-library-ui`](game-library-ui) contains React, TypeScript, Vite, adaptive SCSS, and Redux Toolkit. RTK Query manages API requests, and My Library stores saved titles in the browser.
- [`game-library-api`](game-library-api) contains the ASP.NET Core API. Entity Framework Core queries libraries, games, and physical copies with LINQ and stores them in a local SQLite database.

## Run locally

Start the API from the repository root with the .NET 10 SDK.

```powershell
dotnet run --project .\game-library-api
```

If the SDK was installed side by side under your Windows account, use its full path.

```powershell
& "$env:LOCALAPPDATA\Microsoft\dotnet\dotnet.exe" run --project .\game-library-api
```

The API listens on port `5080` in Development and initializes the SQLite database with sample games and stock. Keep it running and open a second PowerShell window at the repository root for the UI.

```powershell
Set-Location .\game-library-ui
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Vite. The UI proxies `/api` to the development API. Press `Ctrl+C` in each terminal to stop its server.

## Demo sign-in

The development login page shows both accounts in the gray Demo logins box at the bottom right.

| Role | Username | Password | After sign-in |
| --- | --- | --- | --- |
| User | `client` | `ClientDemo123!` | Browse and save games at Central Library. |
| Admin | `admin` | `AdminDemo123!` | Create libraries, assign accounts, and manage game stock. |

The API accepts these public demo accounts in Development. Configure deployment accounts and credentials separately before publishing the app.

## Manage libraries and stock

1. In **Libraries**, create a library. The account that creates it is assigned to it automatically.
2. In **Users**, create or edit an account's library assignments. Each user belongs to one library. Admins can manage multiple libraries, and an admin can grant access to libraries they already manage.
3. In **Game stock**, choose a library. Add copies of an existing game, or enter the new game's details, upload a JPG, PNG, or WebP photo up to 2 MiB, and enter the starting quantity.

## Hosted database

Azure SQL Database has a free tier for eligible subscriptions with 100,000 vCore-seconds of compute, 32 GB of data storage, and 32 GB of backup storage per database each month. Select **Auto-pause the database until next month** to stop usage at the free limit. The offer covers the database. UI and API hosting are separate. [Microsoft Learn](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier?view=azuresql)

SQLite remains the default. The API also supports Azure SQL with its own EF Core migrations. Use the [Azure SQL setup guide](docs/azure-sql.md) to create the free database, store its connection string, and opt in when starting the API.

## Milestones

| Milestone | What you can demo at the end |
| --- | --- |
| [1. Adaptive catalog](docs/milestones/01-adaptive-catalog/README.md) | Browse and filter sample games, open a title, and save it to My Library on mobile and desktop. |
| [2. Live catalog](docs/milestones/02-live-catalog/README.md) | Sign in and browse titles and branch stock from SQLite through ASP.NET Core, or manage stock as an admin. |
| [3. Patron holds](docs/milestones/03-patron-holds/README.md) | Sign in, place or cancel a hold, and handle a conflict when two patrons request the last copy. |
| [4. Staff circulation](docs/milestones/04-staff-circulation/README.md) | Check out a held copy, show its due date, and return it to available inventory. |
| [5. Installable PWA](docs/milestones/05-installable-pwa/README.md) | Install the app and browse previously viewed titles offline after an online visit. |
| [6. Portfolio release](docs/milestones/06-portfolio-release/README.md) | Run the complete demo from a live URL using seeded patron and staff accounts. |

Each milestone README lists its prerequisite, scope, completion checks, and demo.
