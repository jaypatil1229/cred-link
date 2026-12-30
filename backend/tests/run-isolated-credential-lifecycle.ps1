param(
 [Parameter(Mandatory = $true)][string]$Postgrest,
 [string]$PostgresBin = 'C:/Program Files/PostgreSQL/18/bin'
)
$ErrorActionPreference = 'Stop'
$Postgrest = (Resolve-Path -LiteralPath $Postgrest).Path
$root = Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '../..')
$cluster = Join-Path ([System.IO.Path]::GetTempPath()) ('credlink-lifecycle-pg-' + [guid]::NewGuid())
$pgPort = 57931
$restPort = 37934
& "$PostgresBin/initdb.exe" -D $cluster -U postgres -A trust --no-locale | Out-Null
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
& "$PostgresBin/pg_ctl.exe" -D $cluster -l (Join-Path $cluster 'server.log') -o "-h 127.0.0.1 -p $pgPort" -w start
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$restProcess = $null
try {
 $psql = @('-X', '-h', '127.0.0.1', '-p', "$pgPort", '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-q')
 $env:PGOPTIONS = '-c client_min_messages=warning'
 & "$PostgresBin/psql.exe" @psql -c "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY); CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS 'SELECT NULL::uuid';"
 if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
 foreach ($migration in Get-ChildItem (Join-Path $root 'backend/migrations/*.sql') | Sort-Object Name) {
  & "$PostgresBin/psql.exe" @psql -f $migration.FullName
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
 }
 & "$PostgresBin/psql.exe" @psql -c "CREATE TABLE public.credlink_lifecycle_fixture(label text); INSERT INTO public.credlink_lifecycle_fixture VALUES ('disposable-credential-lifecycle'); CREATE VIEW public.lifecycle_users AS SELECT id FROM auth.users; GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;"
 if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
 $env:PGRST_DB_URI = "postgresql://postgres@127.0.0.1:$pgPort/postgres"
 $env:PGRST_DB_SCHEMAS = 'public'
 $env:PGRST_DB_ANON_ROLE = 'service_role'
 $env:PGRST_SERVER_HOST = '127.0.0.1'
 $env:PGRST_SERVER_PORT = "$restPort"
 $env:CREDLINK_FIXTURE_POSTGREST = "http://127.0.0.1:$restPort"
 $env:Path = "$PostgresBin;$env:Path"
 $restProcess = Start-Process -FilePath $Postgrest -PassThru -WindowStyle Hidden -RedirectStandardOutput (Join-Path $cluster 'postgrest.out') -RedirectStandardError (Join-Path $cluster 'postgrest.err')
 for ($i = 0; $i -lt 30; $i++) {
  if ($restProcess.HasExited) {
   Get-Content (Join-Path $cluster 'postgrest.err')
   throw 'PostgREST exited'
  }
  try {
   $probe = Invoke-RestMethod "$env:CREDLINK_FIXTURE_POSTGREST/credlink_lifecycle_fixture"
   if ($probe[0].label -eq 'disposable-credential-lifecycle') { break }
  } catch {
   Start-Sleep -Milliseconds 250
  }
 }
 node (Join-Path $root 'backend/node_modules/tsx/dist/cli.mjs') (Join-Path $PSScriptRoot 'isolated-credential-lifecycle.ts')
 exit $LASTEXITCODE
} finally {
 if ($restProcess -and !$restProcess.HasExited) { Stop-Process -Id $restProcess.Id }
 & "$PostgresBin/pg_ctl.exe" -D $cluster -m fast -w stop | Out-Null
}
