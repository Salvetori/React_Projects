using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace GameLibrary.Api.Data;

internal sealed class AzureLibraryContext(DbContextOptions<AzureLibraryContext> options) : GameLibraryContext(options)
{
    protected override void OnModelCreating(ModelBuilder model)
    {
        base.OnModelCreating(model);

        const int maxIdLength = 64;
        const string ordinalCollation = "Latin1_General_100_BIN2";

        var libraries = model.Entity<Library>();
        libraries.Property(library => library.Id).HasMaxLength(maxIdLength);
        libraries.Property(library => library.NormalizedName).UseCollation(ordinalCollation);

        var games = model.Entity<Game>();
        games.Property(game => game.Id).HasMaxLength(maxIdLength);
        games.Property(game => game.NormalizedTitle).UseCollation(ordinalCollation);
        games.Property(game => game.Slug).UseCollation(ordinalCollation);

        model.Entity<GameCopy>().Property(copy => copy.Id).HasMaxLength(maxIdLength);

        var users = model.Entity<LibraryUser>();
        users.Property(user => user.NormalizedUsername).UseCollation(ordinalCollation);
        users.Property(user => user.Role).UseCollation(ordinalCollation);
    }
}

internal sealed class AzureLibraryContextFactory : IDesignTimeDbContextFactory<AzureLibraryContext>
{
    public AzureLibraryContext CreateDbContext(string[] args)
    {
        var configuration = WebApplication.CreateBuilder(args).Configuration;
        var options = new DbContextOptionsBuilder<AzureLibraryContext>()
            .UseAzureSql(configuration.GetConnectionString("GameLibraryAzure"))
            .Options;

        return new AzureLibraryContext(options);
    }
}
