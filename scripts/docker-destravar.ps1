# Destrava o Docker Desktop quando ele mostra "An unexpected error occurred"
# (initializing Ingest server / initializing Secrets Engine ... sailor-ingest.sock / engine.sock).
#
# Causa: neste Windows o Docker nao consegue renomear arquivos de socket que ele mesmo criou na vez anterior.
# O que o script faz: fecha o Docker, RENOMEIA (nao apaga) as duas pastas de socket e liga o Docker de novo.
# NAO apaga imagens, containers nem volumes. NAO usa "Reset to factory defaults".
#
# Uso (PowerShell, na raiz do projeto):  .\scripts\docker-destravar.ps1

$ErrorActionPreference = 'Continue'
$local = $env:LOCALAPPDATA
$exe = 'C:\Program Files\Docker\Docker\Docker Desktop.exe'
$pastas = @('Docker\run', 'docker-secrets-engine')

Write-Host 'Fechando o Docker Desktop...'
Get-Process | Where-Object { $_.ProcessName -like '*docker*' } | ForEach-Object {
  try { Stop-Process -Id $_.Id -Force -ErrorAction Stop } catch {}
}
Start-Sleep -Seconds 3

foreach ($rel in $pastas) {
  $p = Join-Path $local $rel
  if (Test-Path -LiteralPath $p) {
    $novo = (Split-Path $rel -Leaf) + '.travado-' + (Get-Date -Format 'yyyyMMdd-HHmmss')
    try { Rename-Item -LiteralPath $p -NewName $novo -ErrorAction Stop; Write-Host "Renomeada: $rel -> $novo" }
    catch { Write-Host "Nao consegui renomear ${rel}: $($_.Exception.Message)" }
  }
}

Write-Host 'Ligando o Docker Desktop...'
Start-Process $exe

for ($i = 1; $i -le 30; $i++) {
  Start-Sleep -Seconds 6
  docker ps *> $null
  if ($LASTEXITCODE -eq 0) { Write-Host 'Docker pronto.'; exit 0 }
}
Write-Host 'O Docker ainda nao respondeu. Se aparecer outra pasta no erro, renomeie-a do mesmo jeito (ou reinicie o Windows) e rode de novo.'
exit 1
