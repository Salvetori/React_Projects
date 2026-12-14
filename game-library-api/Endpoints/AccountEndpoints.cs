using System.Security.Claims;
using GameLibrary.Api.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

namespace GameLibrary.Api.Endpoints;

internal static class AccountEndpoints
{
    public static async Task<IResult> GetUsersAsync(
        ClaimsPrincipal principal, GameLibraryContext database, CancellationToken cancellationToken)
    {
        var administratorId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (administratorId is null)
            return Results.Forbid();

        var managedLibraryIds = ManagedLibraries(database, administratorId);
        var accounts = await database.Users.AsNoTracking()
            .Where(user => user.Role == LibraryRoles.Admin ||
                (user.LibraryId != null && managedLibraryIds.Contains(user.LibraryId)))
            .OrderBy(user => user.Username).ThenBy(user => user.Id)
            .Select(user => new { user.Id, user.Username, user.Role, user.LibraryId })
            .ToListAsync(cancellationToken);

        var assignments = await database.AdminAssignments.AsNoTracking()
            .Where(assignment => managedLibraryIds.Contains(assignment.LibraryId))
            .OrderBy(assignment => assignment.LibraryId)
            .ToListAsync(cancellationToken);
        var assignmentsByAdmin = assignments.ToLookup(assignment => assignment.AdminId, assignment => assignment.LibraryId);

        return Results.Ok(accounts.Select(user => new UserResponse(user.Id, user.Username, user.Role,
            user.LibraryId is string libraryId ? [libraryId] : assignmentsByAdmin[user.Id].ToArray())));
    }

    public static async Task<IResult> CreateUserAsync(
        CreateUserRequest request, ClaimsPrincipal principal, GameLibraryContext database,
        IPasswordHasher<LibraryUser> passwordHasher, CancellationToken cancellationToken)
    {
        var administratorId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (administratorId is null)
            return Results.Forbid();

        var username = request.Username?.Trim();
        if (username is null || username.Length is < 3 or > 64 ||
            username.Any(character => !char.IsAsciiLetterOrDigit(character) && character is not ('.' or '-' or '_')))
            return InvalidRequest("Enter a username with 3 to 64 letters, numbers, dots, dashes, or underscores.");

        if (request.Password is null || request.Password.Length is < 10 or > 128)
            return InvalidRequest("Enter a password with 10 to 128 characters.");

        if (request.Role is not (LibraryRoles.User or LibraryRoles.Admin))
            return InvalidRequest("Choose the user or admin role.");

        var libraryIds = request.LibraryIds;
        if (libraryIds is null || !HasValidLibraryIds(libraryIds))
            return InvalidRequest("Choose a valid list of libraries.");

        if (request.Role == LibraryRoles.User && libraryIds.Length != 1)
            return InvalidRequest("A user must belong to exactly one library.");
        if (request.Role == LibraryRoles.Admin && libraryIds.Length == 0)
            return InvalidRequest("Choose at least one library for the new admin.");

        var managedLibraryIds = await ManagedLibraries(database, administratorId).ToListAsync(cancellationToken);
        if (libraryIds.Any(libraryId => !managedLibraryIds.Contains(libraryId, StringComparer.Ordinal)))
            return Results.Forbid();

        var account = new LibraryUser
        {
            Id = $"user-{Guid.NewGuid():N}",
            Username = username,
            NormalizedUsername = username.ToUpperInvariant(),
            Role = request.Role,
            LibraryId = request.Role == LibraryRoles.User ? libraryIds[0] : null,
        };
        account.PasswordHash = passwordHasher.HashPassword(account, request.Password);
        database.Users.Add(account);

        if (account.Role == LibraryRoles.Admin)
        {
            foreach (var libraryId in libraryIds)
                database.AdminAssignments.Add(new AdminLibraryAssignment { AdminId = account.Id, LibraryId = libraryId });
        }

        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (IsDuplicate(exception))
        {
            return Results.Problem(statusCode: StatusCodes.Status409Conflict,
                title: "Username already in use", detail: "Choose a different username.");
        }

        return Results.Json(new UserResponse(account.Id, account.Username, account.Role, libraryIds),
            statusCode: StatusCodes.Status201Created);
    }

    public static async Task<IResult> UpdateLibrariesAsync(
        string userId, UpdateLibrariesRequest request, ClaimsPrincipal principal,
        GameLibraryContext database, CancellationToken cancellationToken)
    {
        var administratorId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (administratorId is null || administratorId == userId)
            return Results.Forbid();

        var libraryIds = request.LibraryIds;
        if (libraryIds is null || !HasValidLibraryIds(libraryIds))
            return InvalidRequest("Choose a valid list of libraries.");

        var managedLibraries = ManagedLibraries(database, administratorId);
        var managedLibraryIds = await managedLibraries.ToListAsync(cancellationToken);
        if (libraryIds.Any(libraryId => !managedLibraryIds.Contains(libraryId, StringComparer.Ordinal)))
            return Results.Forbid();

        var account = await database.Users.SingleOrDefaultAsync(user => user.Id == userId, cancellationToken);
        if (account is null)
            return Results.NotFound();

        if (account.Role == LibraryRoles.User)
        {
            if (account.LibraryId is null || !managedLibraryIds.Contains(account.LibraryId, StringComparer.Ordinal))
                return Results.Forbid();

            if (libraryIds.Length != 1)
                return InvalidRequest("A user must belong to exactly one library.");

            account.LibraryId = libraryIds[0];
        }
        else
        {
            var scopedAssignments = await database.AdminAssignments
                .Where(assignment => assignment.AdminId == userId && managedLibraries.Contains(assignment.LibraryId))
                .ToListAsync(cancellationToken);

            foreach (var assignment in scopedAssignments.Where(assignment => !libraryIds.Contains(assignment.LibraryId, StringComparer.Ordinal)))
                database.AdminAssignments.Remove(assignment);

            var assignedIds = scopedAssignments.Select(assignment => assignment.LibraryId).ToHashSet(StringComparer.Ordinal);
            foreach (var libraryId in libraryIds.Where(libraryId => !assignedIds.Contains(libraryId)))
                database.AdminAssignments.Add(new AdminLibraryAssignment { AdminId = userId, LibraryId = libraryId });
        }

        account.AssignmentVersion++;

        try
        {
            await database.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            return AssignmentConflict();
        }
        catch (DbUpdateException exception) when (IsDuplicate(exception))
        {
            return AssignmentConflict();
        }

        return Results.Ok(new UserResponse(account.Id, account.Username, account.Role, libraryIds));
    }

    private static IQueryable<string> ManagedLibraries(GameLibraryContext database, string administratorId) =>
        database.AdminAssignments.Where(assignment => assignment.AdminId == administratorId).Select(assignment => assignment.LibraryId);

    private static bool HasValidLibraryIds(string[] libraryIds) =>
        libraryIds.All(libraryId => !string.IsNullOrWhiteSpace(libraryId)) &&
        libraryIds.Distinct(StringComparer.Ordinal).Count() == libraryIds.Length;

    private static bool IsDuplicate(DbUpdateException exception) => exception.InnerException switch
    {
        SqliteException { SqliteExtendedErrorCode: 1555 or 2067 } => true,
        SqlException { Number: 2601 or 2627 } => true,
        _ => false,
    };

    private static IResult AssignmentConflict() =>
        Results.Problem(statusCode: StatusCodes.Status409Conflict, title: "Assignments changed",
            detail: "Reload the user list before updating their libraries again.");

    private static IResult InvalidRequest(string detail) =>
        Results.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Invalid account details", detail: detail);

    internal sealed record CreateUserRequest(string? Username, string? Password, string? Role, string[]? LibraryIds);
    internal sealed record UpdateLibrariesRequest(string[]? LibraryIds);
    private sealed record UserResponse(string Id, string Username, string Role, string[] LibraryIds);
}
