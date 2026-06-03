# Sobe os bancos portáteis locais (PostgreSQL + MongoDB) - Fase 1.01 (dev sem Docker)
# Uso: powershell -ExecutionPolicy Bypass -File scripts\db-start.ps1
$ErrorActionPreference = 'Stop'
$base   = Join-Path $PSScriptRoot '..\.dev-db' | Resolve-Path
$pgBin  = Join-Path $base 'pg_extract\pgsql\bin'
$pgData = Join-Path $base 'pg_data'
$mongoBin = Join-Path $base 'mongo_extract\mongodb-win32-x86_64-windows-7.0.14\bin'
$mongoData = Join-Path $base 'mongo_data'
$redisBin = Join-Path $base 'redis_extract'

Write-Host '== Iniciando PostgreSQL (porta 5432) =='
& "$pgBin\pg_ctl.exe" -D $pgData -l "$base\pg.log" -o "-p 5432" -w start

# Garante a existência do banco vtt_core
$exists = & "$pgBin\psql.exe" -U vtt -p 5432 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='vtt_core'"
if ($exists -ne '1') {
  Write-Host '   criando banco vtt_core...'
  & "$pgBin\createdb.exe" -U vtt -p 5432 vtt_core
}

Write-Host '== Iniciando MongoDB (porta 27017) =='
$mongoRunning = Get-Process mongod -ErrorAction SilentlyContinue
if (-not $mongoRunning) {
  Start-Process -FilePath "$mongoBin\mongod.exe" `
    -ArgumentList "--dbpath `"$mongoData`" --port 27017 --logpath `"$base\mongo.log`"" `
    -WindowStyle Hidden
  Start-Sleep -Seconds 3
} else {
  Write-Host '   mongod já está rodando.'
}

Write-Host '== Iniciando Redis (porta 6379) =='
$redisRunning = Get-Process redis-server -ErrorAction SilentlyContinue
if (-not $redisRunning) {
  Start-Process -FilePath "$redisBin\redis-server.exe" `
    -ArgumentList "--port 6379" `
    -WindowStyle Hidden
  Start-Sleep -Seconds 2
} else {
  Write-Host '   redis-server já está rodando.'
}

Write-Host 'Bancos no ar: PostgreSQL :5432 (vtt_core) | MongoDB :27017 (vtt_sheets) | Redis :6379'
