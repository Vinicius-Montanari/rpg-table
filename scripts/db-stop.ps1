# Para os bancos portáteis locais (PostgreSQL + MongoDB) - Fase 1.01
# Uso: powershell -ExecutionPolicy Bypass -File scripts\db-stop.ps1
$base   = Join-Path $PSScriptRoot '..\.dev-db' | Resolve-Path
$pgBin  = Join-Path $base 'pg_extract\pgsql\bin'
$pgData = Join-Path $base 'pg_data'

Write-Host '== Parando PostgreSQL =='
& "$pgBin\pg_ctl.exe" -D $pgData -m fast stop

Write-Host '== Parando MongoDB =='
Get-Process mongod -ErrorAction SilentlyContinue | Stop-Process -Force

Write-Host '== Parando Redis =='
Get-Process redis-server -ErrorAction SilentlyContinue | Stop-Process -Force
Write-Host 'Bancos parados.'
