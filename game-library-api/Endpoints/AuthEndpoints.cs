using System.Security.Claims;
using GameLibrary.Api.Data;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace GameLibrary.Api.Endpoints;

internal static class AuthEndpoints
{
    public static async Task<IResult> GetSessionAsync(
        ClaimsPrincipal principal, GameLibraryContext database, IHostEnvironment environment, CancellationToken cancellationToken)
    {
        var demoEnabled = environment.IsDevelopment();
        var userId = principal.FindFirstValue(ClaimTypes.NameIdentifier);
        if (principal.Identity?.IsAuthenticated != true || userId is null)
            return Results.Ok(new SessionResponse(null, demoEnabled));

        var user = await database.Users.AsNoTracking()
            .Where(account => account.Id == userId)
            .Select(account => new SessionUser(account.Id, account.Username, account.Role, account.LibraryId))
            .SingleOrDefaultAsync(cancellationToken);
        return Results.Ok(new SessionResponse(user, demoEnabled));
    }

    public static async Task<IResult> LoginAsync(
        LoginRequest request, HttpContext context, GameLibraryContext database,
        IPasswordHasher<LibraryUser> passwordHasher, IHostEnvironment environment, CancellationToken cancellationToken)
    {
        var username = request.Username?.Trim();
        if (username is null || username.Length is < 3 or > 64 || request.Password is null || request.Password.Length > 128)
            return InvalidCredentials();

        var normalizedUsername = username.ToUpperInvariant();
        var account = await database.Users.SingleOrDefaultAsync(user => user.NormalizedUsername == normalizedUsername, cancellationToken);
        if (account is null)
            return InvalidCredentials();

        var verification = passwordHasher.VerifyHashedPassword(account, account.PasswordHash, request.Password);
        if (verification == PasswordVerificationResult.Failed)
            return InvalidCredentials();

        if (verification == PasswordVerificationResult.SuccessRehashNeeded)
        {
            account.PasswordHash = passwordHasher.HashPassword(account, request.Password);
            await database.SaveChangesAsync(cancellationToken);
        }

        Claim[] claims = [new(ClaimTypes.NameIdentifier, account.Id), new(ClaimTypes.Name, account.Username), new(ClaimTypes.Role, account.Role)];
        var identity = new ClaimsIdentity(claims, CookieAuthenticationDefaults.AuthenticationScheme);
        await context.SignInAsync(CookieAuthenticationDefaults.AuthenticationScheme, new ClaimsPrincipal(identity));

        return Results.Ok(new SessionResponse(new SessionUser(account.Id, account.Username, account.Role, account.LibraryId), environment.IsDevelopment()));
    }

    public static async Task LogoutAsync(HttpContext context)
    {
        await context.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        context.Response.StatusCode = StatusCodes.Status204NoContent;
    }

    internal sealed record LoginRequest(string? Username, string? Password);
    private static IResult InvalidCredentials() =>
        Results.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Sign-in failed",
            detail: "The username or password is incorrect.");

    private sealed record SessionUser(string Id, string Username, string Role, string? LibraryId);
    private sealed record SessionResponse(SessionUser? User, bool DemoEnabled);
}
