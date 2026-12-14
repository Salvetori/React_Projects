using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace GameLibrary.Api.Data;

internal static class DemoData
{
    private const string CentralLibraryId = "library-central";

    public static async Task SeedAsync(GameLibraryContext database, IPasswordHasher<LibraryUser> passwordHasher)
    {
        if (!await database.Libraries.AnyAsync(library => library.Id == CentralLibraryId))
            await SeedCatalogAsync(database);

        if (!await database.Users.AnyAsync(user => user.NormalizedUsername == "CLIENT"))
        {
            var client = new LibraryUser
            {
                Id = "demo-client",
                Username = "client",
                NormalizedUsername = "CLIENT",
                Role = LibraryRoles.User,
                LibraryId = CentralLibraryId,
            };
            client.PasswordHash = passwordHasher.HashPassword(client, "ClientDemo123!");
            database.Users.Add(client);
        }

        if (!await database.Users.AnyAsync(user => user.NormalizedUsername == "ADMIN"))
        {
            var admin = new LibraryUser
            {
                Id = "demo-admin",
                Username = "admin",
                NormalizedUsername = "ADMIN",
                Role = LibraryRoles.Admin,
            };
            admin.PasswordHash = passwordHasher.HashPassword(admin, "AdminDemo123!");
            database.Users.Add(admin);

            var existingLibraryIds = await database.Libraries.Select(library => library.Id).ToListAsync();
            foreach (var libraryId in existingLibraryIds)
                database.AdminAssignments.Add(new AdminLibraryAssignment { AdminId = admin.Id, LibraryId = libraryId });
        }

        await database.SaveChangesAsync();
    }

    private static async Task SeedCatalogAsync(GameLibraryContext database)
    {
        database.Libraries.Add(new Library { Id = CentralLibraryId, Name = "Central Library", NormalizedName = "CENTRAL LIBRARY" });

        SeedGame[] fixtures =
        [
            new("moss-and-meadow", "Moss & Meadow", "Nintendo Switch", "Cozy Adventure", 3,
                "Restore an overgrown garden, trade seeds with your neighbors, and follow woodland trails that change with the seasons."),
            new("starline-odyssey", "Starline Odyssey", "PlayStation 5", "Sci-Fi RPG", 2,
                "Assemble a crew, chart abandoned star routes, and decide which settlements to bring back onto the network."),
            new("red-dunes-rally", "Red Dunes Rally", "Xbox Series X", "Racing", 0,
                "Tune your rally car for loose sand and race across canyon roads where dust and weather change your line on every lap."),
            new("moonlit-harbor", "Moonlit Harbor", "Nintendo Switch", "Puzzle Adventure", 1,
                "Explore a quiet port after dark, piece together messages from the lighthouse, and follow clues left by the retreating tide."),
            new("aether-circuit", "Aether Circuit", "PlayStation 5", "Arcade Racing", 2,
                "Race a hovercraft through elevated city tracks, chaining tight turns and jumps to build speed before the final straight."),
            new("the-ember-archive", "The Ember Archive", "Xbox Series X", "Action Adventure", 1,
                "Descend into a buried library, recover its scattered records, and use each discovery to open a new route through the ruins."),
        ];

        for (var coverIndex = 0; coverIndex < fixtures.Length; coverIndex++)
        {
            var fixture = fixtures[coverIndex];
            var gameId = $"game-{fixture.Slug}";
            database.Games.Add(new Game
            {
                Id = gameId,
                Slug = fixture.Slug,
                Title = fixture.Title,
                NormalizedTitle = fixture.Title.ToUpperInvariant(),
                Platform = fixture.Platform,
                Genre = fixture.Genre,
                Description = fixture.Description,
                CoverIndex = coverIndex,
            });

            var copyCount = Math.Max(fixture.AvailableCopies, 1);
            for (var index = 0; index < copyCount; index++)
            {
                database.GameCopies.Add(new GameCopy
                {
                    Id = $"copy-{fixture.Slug}-{index + 1}",
                    GameId = gameId,
                    LibraryId = CentralLibraryId,
                    IsAvailable = index < fixture.AvailableCopies,
                });
            }
        }

        await database.SaveChangesAsync();
    }

    private sealed record SeedGame(string Slug, string Title, string Platform, string Genre, int AvailableCopies, string Description);
}
