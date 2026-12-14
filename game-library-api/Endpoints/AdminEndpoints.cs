using System.Security.Claims;
using System.Text.RegularExpressions;
using GameLibrary.Api.Data;
using Microsoft.Data.SqlClient;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace GameLibrary.Api.Endpoints;

internal static class AdminEndpoints
{
    private static readonly string[] Platforms = ["Nintendo Switch", "PlayStation 5", "Xbox Series X"];
    private const int MaxCopies = 500;
    private const int MaxPhotoBytes = 2 * 1024 * 1024;
    private const int MaxEncodedPhotoLength = (MaxPhotoBytes + 2) / 3 * 4;

    public static async Task<IResult> GetLibrariesAsync(ClaimsPrincipal user, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var adminId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (adminId is null)
            return Results.Unauthorized();

        var libraries = await database.Libraries.AsNoTracking()
            .Where(library => database.AdminAssignments.Any(assignment => assignment.AdminId == adminId && assignment.LibraryId == library.Id))
            .OrderBy(library => library.Name)
            .Select(library => new
            {
                library.Id,
                library.Name,
                CopyCount = library.Copies.Count,
                UserCount = database.Users.Count(account => account.LibraryId == library.Id && account.Role == LibraryRoles.User),
                AdminCount = database.AdminAssignments.Count(assignment => assignment.LibraryId == library.Id),
            })
            .ToListAsync(cancellationToken);

        return Results.Ok(libraries);
    }

    public static async Task<IResult> CreateLibraryAsync(LibraryRequest request, ClaimsPrincipal user, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var adminId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (adminId is null)
            return Results.Unauthorized();

        var name = request.Name?.Trim() ?? "";
        if (name.Length is < 1 or > 120)
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["name"] = ["Enter a library name between 1 and 120 characters."] });

        var library = new Library
        {
            Id = $"library-{Guid.NewGuid():N}",
            Name = name,
            NormalizedName = name.ToUpperInvariant(),
        };

        database.Libraries.Add(library);
        database.AdminAssignments.Add(new AdminLibraryAssignment { AdminId = adminId, LibraryId = library.Id });
        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException error) when (IsDuplicate(error))
        {
            return Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Library already exists",
                detail: "A library with this name already exists.");
        }

        return Results.Json(new { library.Id, library.Name, CopyCount = 0, UserCount = 0, AdminCount = 1 }, statusCode: StatusCodes.Status201Created);
    }

    public static async Task<IResult> GetGamesAsync(GameLibraryContext database, CancellationToken cancellationToken)
    {
        var games = await database.Games.AsNoTracking()
            .OrderBy(game => game.Title)
            .ThenBy(game => game.Platform)
            .Select(game => new { game.Id, game.Title, game.Platform })
            .ToListAsync(cancellationToken);

        return Results.Ok(games);
    }

    public static async Task<IResult> GetStockAsync(string libraryId, ClaimsPrincipal user, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var adminId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (adminId is null)
            return Results.Unauthorized();
        if (!await CanManageLibraryAsync(adminId, libraryId, database, cancellationToken))
            return MissingLibrary();

        var stock = await database.GameCopies.AsNoTracking()
            .Where(copy => copy.LibraryId == libraryId)
            .GroupBy(copy => new { copy.GameId, copy.Game.Title, copy.Game.Platform })
            .OrderBy(group => group.Key.Title)
            .ThenBy(group => group.Key.Platform)
            .Select(group => new
            {
                group.Key.GameId,
                group.Key.Title,
                group.Key.Platform,
                CopyCount = group.Count(),
                AvailableCopies = group.Count(copy => copy.IsAvailable),
            })
            .ToListAsync(cancellationToken);

        return Results.Ok(stock);
    }

    public static async Task<IResult> AddStockAsync(string libraryId, StockRequest request, ClaimsPrincipal user, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var adminId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (adminId is null)
            return Results.Unauthorized();
        if (!await CanManageLibraryAsync(adminId, libraryId, database, cancellationToken))
            return MissingLibrary();

        var errors = new Dictionary<string, string[]>();
        var gameId = request.GameId?.Trim() ?? "";
        if (gameId.Length == 0)
            errors["gameId"] = ["Choose a game."];
        if (request.Quantity is < 1 or > MaxCopies)
            errors["quantity"] = [$"Enter a copy count between 1 and {MaxCopies}."];
        if (errors.Count > 0)
            return Results.ValidationProblem(errors);

        if (!await database.Games.AnyAsync(game => game.Id == gameId, cancellationToken))
            return Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Game not found", detail: "Choose an existing game.");

        AddCopies(database, libraryId, gameId, request.Quantity);
        await database.SaveChangesAsync(cancellationToken);

        return Results.NoContent();
    }

    public static async Task<IResult> CreateGameAsync(string libraryId, GameRequest request, ClaimsPrincipal user, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var adminId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (adminId is null)
            return Results.Unauthorized();
        if (!await CanManageLibraryAsync(adminId, libraryId, database, cancellationToken))
            return MissingLibrary();

        var title = request.Title?.Trim() ?? "";
        var platform = request.Platform?.Trim() ?? "";
        var genre = request.Genre?.Trim() ?? "";
        var description = request.Description?.Trim() ?? "";
        var errors = new Dictionary<string, string[]>();

        if (title.Length is < 1 or > 160)
            errors["title"] = ["Enter a title between 1 and 160 characters."];
        if (!Platforms.Contains(platform, StringComparer.Ordinal))
            errors["platform"] = ["Choose a supported platform."];
        if (genre.Length is < 1 or > 80)
            errors["genre"] = ["Enter a genre between 1 and 80 characters."];
        if (description.Length is < 1 or > 1000)
            errors["description"] = ["Enter a description between 1 and 1000 characters."];
        if (request.Quantity is < 1 or > MaxCopies)
            errors["quantity"] = [$"Enter a copy count between 1 and {MaxCopies}."];
        if (errors.Count > 0)
            return Results.ValidationProblem(errors);

        var photo = request.Photo;
        if (photo is null || string.IsNullOrWhiteSpace(photo.Data))
            return InvalidPhoto("Choose a cover photo.");
        if (photo.ContentType is not ("image/jpeg" or "image/png" or "image/webp"))
            return InvalidPhoto("Choose a JPEG, PNG, or WebP image.");
        if (photo.Data.Length > MaxEncodedPhotoLength)
            return InvalidPhoto("Choose a photo that is 2 MB or smaller.");

        byte[] photoImage;
        try
        {
            photoImage = Convert.FromBase64String(photo.Data);
        }
        catch (FormatException)
        {
            return InvalidPhoto("The photo has invalid image data.");
        }

        if (photoImage.Length > MaxPhotoBytes)
            return InvalidPhoto("Choose a photo that is 2 MB or smaller.");
        if (!HasImageSignature(photo.ContentType, photoImage))
            return InvalidPhoto("The photo does not match its selected image type.");

        var key = Guid.NewGuid().ToString("N");
        var slugStem = Regex.Replace(title.ToLowerInvariant(), "[^a-z0-9]+", "-").Trim('-');
        if (slugStem.Length == 0)
            slugStem = "game";

        var game = new Game
        {
            Id = $"game-{key}",
            Slug = $"{slugStem}-{key}",
            Title = title,
            NormalizedTitle = title.ToUpperInvariant(),
            Platform = platform,
            Genre = genre,
            Description = description,
            PhotoContentType = photo.ContentType,
            PhotoImage = photoImage,
        };

        database.Games.Add(game);
        AddCopies(database, libraryId, game.Id, request.Quantity);
        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException error) when (IsDuplicate(error))
        {
            return Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Game already exists",
                detail: "This title already exists for this platform. Add copies to the existing game.");
        }

        return Results.NoContent();
    }

    private static Task<bool> CanManageLibraryAsync(string adminId, string libraryId, GameLibraryContext database, CancellationToken cancellationToken) =>
        database.AdminAssignments.AnyAsync(assignment => assignment.AdminId == adminId && assignment.LibraryId == libraryId, cancellationToken);

    private static bool HasImageSignature(string contentType, ReadOnlySpan<byte> image) => contentType switch
    {
        "image/jpeg" => image.StartsWith(new byte[] { 0xff, 0xd8, 0xff }),
        "image/png" => image.StartsWith(new byte[] { 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a }),
        "image/webp" => image.Length >= 12 && image.StartsWith("RIFF"u8) && image[8..].StartsWith("WEBP"u8),
        _ => false,
    };

    private static IResult InvalidPhoto(string message) =>
        Results.ValidationProblem(new Dictionary<string, string[]> { ["photo"] = [message] });

    private static void AddCopies(GameLibraryContext database, string libraryId, string gameId, int quantity)
    {
        for (var index = 0; index < quantity; index++)
        {
            database.GameCopies.Add(new GameCopy
            {
                Id = $"copy-{Guid.NewGuid():N}",
                GameId = gameId,
                LibraryId = libraryId,
                IsAvailable = true,
            });
        }
    }

    private static IResult MissingLibrary() =>
        Results.Problem(statusCode: StatusCodes.Status404NotFound, title: "Library not found", detail: "Choose a library assigned to your admin account.");

    private static bool IsDuplicate(DbUpdateException error) => error.InnerException switch
    {
        SqliteException { SqliteExtendedErrorCode: 2067 } => true,
        SqlException { Number: 2601 or 2627 } => true,
        _ => false,
    };

    internal sealed record LibraryRequest(string? Name);
    internal sealed record StockRequest(string? GameId, int Quantity);
    internal sealed record PhotoRequest(string? ContentType, string? Data);
    internal sealed record GameRequest(string? Title, string? Platform, string? Genre, string? Description, int Quantity, PhotoRequest? Photo);
}
