using System.Security.Claims;
using GameLibrary.Api.Data;
using GameLibrary.Api.Endpoints;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Identity;
using Microsoft.Data.SqlClient;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);
var demoEnabled = builder.Environment.IsDevelopment();
var databaseProvider = builder.Configuration["Database:Provider"] ?? "Sqlite";

switch (databaseProvider)
{
    case "Sqlite":
    {
        var connectionString = builder.Configuration.GetConnectionString("GameLibrary");
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            var appData = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            if (string.IsNullOrWhiteSpace(appData))
                throw new InvalidOperationException("Configure ConnectionStrings:GameLibrary when local application data is unavailable.");

            var dataDirectory = Path.Combine(appData, "GameLibrary");
            Directory.CreateDirectory(dataDirectory);
            connectionString = new SqliteConnectionStringBuilder { DataSource = Path.Combine(dataDirectory, "game-library.db") }.ToString();
        }

        var sqliteConnection = new SqliteConnectionStringBuilder(connectionString) { ForeignKeys = true };
        builder.Services.AddDbContext<GameLibraryContext, LibraryContext>(options => options.UseSqlite(sqliteConnection.ToString()));
        break;
    }
    case "AzureSql":
    {
        var connectionString = builder.Configuration.GetConnectionString("GameLibraryAzure");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("Configure ConnectionStrings:GameLibraryAzure to use the AzureSql database provider.");

        var azureConnection = new SqlConnectionStringBuilder(connectionString);
        if (string.IsNullOrWhiteSpace(azureConnection.InitialCatalog) ||
            azureConnection.InitialCatalog.Equals("master", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException("Specify the existing Azure SQL application database in Initial Catalog.");

        builder.Services.AddDbContext<GameLibraryContext, AzureLibraryContext>(options => options.UseAzureSql(azureConnection.ConnectionString));
        break;
    }
    default:
        throw new InvalidOperationException($"Unsupported Database:Provider '{databaseProvider}'. Use Sqlite or AzureSql.");
}

builder.Services.AddProblemDetails();
builder.Services.AddSingleton<IPasswordHasher<LibraryUser>, PasswordHasher<LibraryUser>>();
builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.Cookie.Name = "GameLibrary.Session";
        options.Cookie.HttpOnly = true;
        options.Cookie.SameSite = SameSiteMode.Strict;
        options.Cookie.SecurePolicy = demoEnabled ? CookieSecurePolicy.SameAsRequest : CookieSecurePolicy.Always;
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = false;
        options.Events.OnRedirectToLogin = context =>
            Results.Problem(statusCode: StatusCodes.Status401Unauthorized, title: "Sign in required").ExecuteAsync(context.HttpContext);
        options.Events.OnRedirectToAccessDenied = context =>
            Results.Problem(statusCode: StatusCodes.Status403Forbidden, title: "Admin access required").ExecuteAsync(context.HttpContext);
        options.Events.OnValidatePrincipal = context =>
        {
            if (!demoEnabled || context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier) is null)
                context.RejectPrincipal();

            return Task.CompletedTask;
        };
    });
builder.Services.AddAuthorization();

var app = builder.Build();
app.UseExceptionHandler();
app.Use(async (context, next) =>
{
    if (context.Request.Path.StartsWithSegments("/api"))
        context.Response.Headers.CacheControl = "no-store";

    await next(context);
});
app.UseAuthentication();
app.UseAuthorization();

var auth = app.MapGroup("/api/auth");
auth.MapGet("/session", AuthEndpoints.GetSessionAsync);
if (demoEnabled)
    auth.MapPost("/login", AuthEndpoints.LoginAsync);
auth.MapPost("/logout", AuthEndpoints.LogoutAsync);

app.MapGet("/api/catalog", CatalogEndpoints.GetCatalogAsync).RequireAuthorization();
app.MapGet("/api/games/{gameId}/photo", CatalogEndpoints.GetPhotoAsync).RequireAuthorization();

var admin = app.MapGroup("/api/admin").RequireAuthorization(policy => policy.RequireRole(LibraryRoles.Admin));
admin.MapGet("/libraries", AdminEndpoints.GetLibrariesAsync);
admin.MapPost("/libraries", AdminEndpoints.CreateLibraryAsync);
admin.MapGet("/games", AdminEndpoints.GetGamesAsync);
admin.MapGet("/libraries/{libraryId}/stock", AdminEndpoints.GetStockAsync);
admin.MapPost("/libraries/{libraryId}/stock", AdminEndpoints.AddStockAsync);
admin.MapPost("/libraries/{libraryId}/games", AdminEndpoints.CreateGameAsync);
admin.MapGet("/users", AccountEndpoints.GetUsersAsync);
admin.MapPost("/users", AccountEndpoints.CreateUserAsync);
admin.MapPut("/users/{userId}/libraries", AccountEndpoints.UpdateLibrariesAsync);

await using (var scope = app.Services.CreateAsyncScope())
{
    var database = scope.ServiceProvider.GetRequiredService<GameLibraryContext>();
    // Open the existing Azure database before EF can try to create a missing catalog.
    if (database is AzureLibraryContext)
        await database.Database.OpenConnectionAsync();

    await database.Database.MigrateAsync();
    if (demoEnabled)
        await DemoData.SeedAsync(database, scope.ServiceProvider.GetRequiredService<IPasswordHasher<LibraryUser>>());
}

await app.RunAsync();
