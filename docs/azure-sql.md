# Connect Game Library to Azure SQL

Game Library uses SQLite by default. Choose Azure SQL for a run of the API when you want to use your hosted database. Each database keeps its own inventory and migration history.

## 1. Check your Azure subscription

In the Azure portal, open **Subscriptions** and confirm your Microsoft account has an enabled subscription. If the list is empty, check **Directories + subscriptions** and switch to the directory that owns the subscription. A successful portal sign-in is the first step. The subscription is what lets you create the database. [Manage Azure subscriptions](https://learn.microsoft.com/en-us/cli/azure/manage-azure-subscriptions-azure-cli)

If you find the subscription in another directory, get its directory's tenant ID and run `az login --tenant YOUR_TENANT_ID`. If every directory shows an empty list and you have never subscribed to Azure with this account, complete Azure free account signup with the same Microsoft account. Then check **Subscriptions** again. [Find your tenant ID](https://learn.microsoft.com/en-us/azure/azure-portal/get-subscription-tenant-id) · [Azure free account](https://azure.microsoft.com/en-us/free/)

Use the Microsoft account that already opens the portal. A GitHub sign-in that reports `AADSTS50020` with the **Microsoft Services** tenant is an identity and directory issue. Azure SQL setup can proceed with the working Microsoft sign-in. [Microsoft Entra troubleshooting](https://learn.microsoft.com/en-us/troubleshoot/entra/entra-id/app-integration/error-code-aadsts50020-user-account-identity-provider-does-not-exist)

If you're using Azure CLI, sign in interactively and confirm the subscription. For a user-local Windows ZIP installation at `%LOCALAPPDATA%\Programs\AzureCLI`, run the following in PowerShell. Use `az` in place of `& $azureCli` if it is on your PATH. [Azure CLI sign-in](https://learn.microsoft.com/en-us/cli/azure/authenticate-azure-cli-interactively)

```powershell
$azureCli = "$env:LOCALAPPDATA\Programs\AzureCLI\bin\az.cmd"
& $azureCli login
& $azureCli account show --query '{Subscription:name,Status:state}' --output table
```

## 2. Create the free database in the portal

1. Open the Azure SQL hub and select **Start free**. Choose your subscription and resource group. Use `game-library` as the database name or choose your own. [Azure SQL hub](https://aka.ms/azuresqlhub)
2. Create a logical server with a globally unique name and a nearby region. This guide uses **SQL authentication** for the local API, so choose a SQL server administrator username and password. Keep these handy for the connection prompt. [Create a single database](https://learn.microsoft.com/en-us/azure/azure-sql/database/single-database-create-quickstart?view=azuresql)
3. Under **Networking**, choose **Public endpoint**, add your current client IP, and leave **Allow Azure services and resources to access this server** set to **No**. If your public IP changes, update the rule for that IP in the logical server's networking settings. [Logical server firewall](https://learn.microsoft.com/en-us/azure/azure-sql/database/firewall-configure?view=azuresql)
4. Keep the database blank. Choose **Auto-pause the database until next month** for free-limit exhaustion and confirm the estimated monthly database charge is zero on **Review + create**. Once deployed, open the database overview and confirm **Free tier**. [Azure SQL free tier](https://learn.microsoft.com/en-us/azure/azure-sql/database/free-tier?view=azuresql)

With Azure CLI, the same creation choice requires `--use-free-limit true --free-limit-exhaustion-behavior AutoPause`. You can verify a deployed database with the command below after replacing the names. [Azure SQL CLI reference](https://learn.microsoft.com/en-us/cli/azure/sql/db#az-sql-db-show)

```powershell
& $azureCli sql db show --resource-group '<resource-group>' --server '<server-name>' --name '<database-name>' --query '{Status:status,FreeTier:useFreeLimit,WhenLimitReached:freeLimitExhaustionBehavior}' --output table
```

Expect `FreeTier` to be `True` and `WhenLimitReached` to be `AutoPause`.

## 3. Connect the API

From the repository root, save the Azure SQL connection under `ConnectionStrings:GameLibraryAzure` in the API's .NET User Secrets. The PowerShell block prompts for the Azure values. Use the full server hostname from the database overview, for example `your-server.database.windows.net`, and the SQL username and password you chose when creating the logical server. Treat the connection string as a local development secret. [ASP.NET Core User Secrets](https://learn.microsoft.com/en-us/aspnet/core/security/app-secrets?view=aspnetcore-10.0#set-multiple-secrets)

```powershell
$dotnet = "$env:LOCALAPPDATA\Microsoft\dotnet\dotnet.exe"
$azureSqlHost = Read-Host 'SQL server hostname'
$azureSqlDatabase = Read-Host 'Database name'
$azureSqlUser = Read-Host 'SQL username'
$azureSqlPassword = Read-Host 'SQL password' -AsSecureString
$azureSqlConnection = [System.Data.Common.DbConnectionStringBuilder]::new()
$azureSqlConnection['Server'] = "tcp:$azureSqlHost,1433"
$azureSqlConnection['Database'] = $azureSqlDatabase
$azureSqlConnection['User ID'] = $azureSqlUser
$azureSqlConnection['Password'] = [System.Net.NetworkCredential]::new('', $azureSqlPassword).Password
$azureSqlConnection['Encrypt'] = 'True'
$azureSqlConnection['TrustServerCertificate'] = 'False'

try {
    @{ 'ConnectionStrings:GameLibraryAzure' = $azureSqlConnection.get_ConnectionString() } |
        ConvertTo-Json -Compress |
        & $dotnet user-secrets set --project .\game-library-api
    if ($LASTEXITCODE -ne 0) { throw 'Could not save the Azure SQL connection string.' }
} finally {
    $azureSqlConnection.Clear()
    $azureSqlPassword.Dispose()
}
```

Start the API against the existing Azure SQL database for this run. The API applies its Azure SQL migrations at startup and seeds sample data in Development. Use the regular Vite command from the [project README](../README.md) to open the client and verify the catalog and admin inventory.

```powershell
& $dotnet run --project .\game-library-api -- --Database:Provider=AzureSql
```

Start the API without the provider argument for SQLite. Stop the running API before switching providers so the same local port is available. Azure SQL starts with its own data. Copying existing SQLite records into Azure is a separate data migration.

```powershell
& $dotnet run --project .\game-library-api
```

For a hosted API, set `Database__Provider=AzureSql` in the host configuration and supply `ConnectionStrings__GameLibraryAzure` through the host's secret settings. The local User Secrets entry is for Development runs on this machine.
