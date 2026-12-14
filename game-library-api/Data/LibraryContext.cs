using Microsoft.EntityFrameworkCore;

namespace GameLibrary.Api.Data;

internal sealed class LibraryContext(DbContextOptions<LibraryContext> options) : GameLibraryContext(options) { }

internal abstract class GameLibraryContext(DbContextOptions options) : DbContext(options)
{
    public DbSet<Library> Libraries => Set<Library>();
    public DbSet<Game> Games => Set<Game>();
    public DbSet<GameCopy> GameCopies => Set<GameCopy>();
    public DbSet<LibraryUser> Users => Set<LibraryUser>();
    public DbSet<AdminLibraryAssignment> AdminAssignments => Set<AdminLibraryAssignment>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        var libraries = model.Entity<Library>();
        libraries.Property(library => library.Name).HasMaxLength(120);
        libraries.Property(library => library.NormalizedName).HasMaxLength(120);
        libraries.HasIndex(library => library.NormalizedName).IsUnique();

        var games = model.Entity<Game>();
        games.Property(game => game.Title).HasMaxLength(160);
        games.Property(game => game.NormalizedTitle).HasMaxLength(160);
        games.Property(game => game.Slug).HasMaxLength(200);
        games.Property(game => game.Platform).HasMaxLength(40);
        games.Property(game => game.Genre).HasMaxLength(80);
        games.Property(game => game.Description).HasMaxLength(1000);
        games.Property(game => game.PhotoContentType).HasMaxLength(32);
        games.HasIndex(game => game.Slug).IsUnique();
        games.HasIndex(game => new { game.NormalizedTitle, game.Platform }).IsUnique();

        var copies = model.Entity<GameCopy>();
        copies.HasOne(copy => copy.Game).WithMany().HasForeignKey(copy => copy.GameId).OnDelete(DeleteBehavior.Restrict);
        copies.HasOne<Library>().WithMany(library => library.Copies).HasForeignKey(copy => copy.LibraryId).OnDelete(DeleteBehavior.Restrict);
        copies.HasIndex(copy => new { copy.LibraryId, copy.GameId });

        var users = model.Entity<LibraryUser>();
        users.Property(user => user.Id).HasMaxLength(64);
        users.Property(user => user.Username).HasMaxLength(64);
        users.Property(user => user.NormalizedUsername).HasMaxLength(64);
        users.Property(user => user.PasswordHash).HasMaxLength(512);
        users.Property(user => user.Role).HasMaxLength(16);
        users.Property(user => user.AssignmentVersion).IsConcurrencyToken();
        users.HasIndex(user => user.NormalizedUsername).IsUnique();
        users.HasOne<Library>().WithMany().HasForeignKey(user => user.LibraryId).OnDelete(DeleteBehavior.Restrict);
        users.ToTable(table => table.HasCheckConstraint("CK_Users_RoleLibrary",
            "([Role] = 'user' AND [LibraryId] IS NOT NULL) OR ([Role] = 'admin' AND [LibraryId] IS NULL)"));

        var assignments = model.Entity<AdminLibraryAssignment>();
        assignments.HasKey(assignment => new { assignment.AdminId, assignment.LibraryId });
        assignments.HasOne<LibraryUser>().WithMany().HasForeignKey(assignment => assignment.AdminId).OnDelete(DeleteBehavior.Restrict);
        assignments.HasOne<Library>().WithMany().HasForeignKey(assignment => assignment.LibraryId).OnDelete(DeleteBehavior.Restrict);
    }
}

internal sealed class Library
{
    public required string Id { get; init; }
    public required string Name { get; init; }
    public required string NormalizedName { get; init; }
    public ICollection<GameCopy> Copies { get; } = new List<GameCopy>();
}

internal sealed class Game
{
    public required string Id { get; init; }
    public required string Slug { get; init; }
    public required string Title { get; init; }
    public required string NormalizedTitle { get; init; }
    public required string Platform { get; init; }
    public required string Genre { get; init; }
    public required string Description { get; init; }
    public int? CoverIndex { get; init; }
    public string? PhotoContentType { get; init; }
    public byte[]? PhotoImage { get; init; }
}

internal sealed class GameCopy
{
    public required string Id { get; init; }
    public required string GameId { get; init; }
    public Game Game { get; init; } = null!;
    public required string LibraryId { get; init; }
    public bool IsAvailable { get; init; }
}

internal static class LibraryRoles
{
    public const string User = "user";
    public const string Admin = "admin";
}

internal sealed class LibraryUser
{
    public required string Id { get; init; }
    public required string Username { get; init; }
    public required string NormalizedUsername { get; init; }
    public string PasswordHash { get; set; } = "";
    public required string Role { get; init; }
    public string? LibraryId { get; set; }
    public int AssignmentVersion { get; set; }
}

internal sealed class AdminLibraryAssignment
{
    public required string AdminId { get; init; }
    public required string LibraryId { get; init; }
}
