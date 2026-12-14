using System.Security.Claims;
using GameLibrary.Api.Data;
using Microsoft.EntityFrameworkCore;

namespace GameLibrary.Api.Endpoints;

internal static class CatalogEndpoints
{
    public static async Task<IResult> GetCatalogAsync(ClaimsPrincipal user, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var userId = user.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId is null)
            return Results.Unauthorized();

        var libraryIds = GetVisibleLibraryIds(user, userId, database);
        if (libraryIds is null)
            return Results.Forbid();

        var libraries = await database.Libraries.AsNoTracking()
            .Where(library => libraryIds.Contains(library.Id))
            .OrderBy(library => library.Name)
            .Select(library => new { library.Id, library.Name })
            .ToListAsync(cancellationToken);

        var copies = database.GameCopies.AsNoTracking().Where(copy => libraryIds.Contains(copy.LibraryId));
        var games = await database.Games.AsNoTracking()
            .Where(game => copies.Any(copy => copy.GameId == game.Id))
            .OrderBy(game => game.CoverIndex == null)
            .ThenBy(game => game.CoverIndex)
            .ThenBy(game => game.Title)
            .Select(game => new
            {
                game.Id,
                game.Slug,
                game.Title,
                game.Platform,
                game.Genre,
                game.Description,
                game.CoverIndex,
                HasPhoto = game.PhotoImage != null && game.PhotoContentType != null,
            })
            .ToListAsync(cancellationToken);

        var stock = await copies
            .GroupBy(copy => new { copy.GameId, copy.LibraryId })
            .Select(group => new { group.Key.GameId, group.Key.LibraryId, AvailableCopies = group.Count(copy => copy.IsAvailable) })
            .ToListAsync(cancellationToken);

        var stockByGame = stock.ToLookup(row => row.GameId);
        var catalogGames = games.Select(game => new
        {
            game.Id,
            game.Slug,
            game.Title,
            game.Platform,
            game.Genre,
            game.Description,
            game.CoverIndex,
            PhotoUrl = game.HasPhoto ? $"/api/games/{Uri.EscapeDataString(game.Id)}/photo" : null,
            AvailableCopies = stockByGame[game.Id].Sum(row => row.AvailableCopies),
            Stock = stockByGame[game.Id].Select(row => new { row.LibraryId, row.AvailableCopies }).ToArray(),
        });

        return Results.Ok(new { libraries, games = catalogGames });
    }

    public static async Task<IResult> GetPhotoAsync(string gameId, HttpContext context, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var userId = context.User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (userId is null)
            return Results.Unauthorized();

        var libraryIds = GetVisibleLibraryIds(context.User, userId, database);
        if (libraryIds is null)
            return Results.Forbid();

        var photo = await database.Games.AsNoTracking()
            .Where(game => game.Id == gameId && database.GameCopies.Any(copy => copy.GameId == game.Id && libraryIds.Contains(copy.LibraryId)))
            .Select(game => new { game.PhotoContentType, game.PhotoImage })
            .SingleOrDefaultAsync(cancellationToken);

        if (photo?.PhotoImage is null || photo.PhotoContentType is not ("image/jpeg" or "image/png" or "image/webp"))
            return Results.NotFound();

        context.Response.Headers["X-Content-Type-Options"] = "nosniff";
        return Results.File(photo.PhotoImage, photo.PhotoContentType);
    }

    private static IQueryable<string>? GetVisibleLibraryIds(ClaimsPrincipal user, string userId, GameLibraryContext database)
    {
        if (user.IsInRole(LibraryRoles.Admin))
            return database.AdminAssignments.Where(assignment => assignment.AdminId == userId).Select(assignment => assignment.LibraryId);

        if (user.IsInRole(LibraryRoles.User))
            return database.Users.Where(account => account.Id == userId && account.Role == LibraryRoles.User && account.LibraryId != null)
                .Select(account => account.LibraryId!);

        return null;
    }
}
