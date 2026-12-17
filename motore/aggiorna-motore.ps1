# Ricopia motore/retro.js dentro i file HTML indicati, tra i commenti
# "MOTORE RETRO.JS" e "FINE MOTORE". Senza argomenti aggiorna solo _modello.
#   .\motore\aggiorna-motore.ps1                                 (solo il modello)
#   .\motore\aggiorna-motore.ps1 giochi\pioggia-di-stelle\index.html
#   .\motore\aggiorna-motore.ps1 -Tutti                          (modello + tutti i giochi)
param([switch]$Tutti, [string[]]$File)

$radice = Split-Path $PSScriptRoot -Parent
$motore = [IO.File]::ReadAllText((Join-Path $PSScriptRoot 'retro.js'))
$utf8 = New-Object System.Text.UTF8Encoding($false)

$obiettivi = @(Join-Path $radice '_modello\index.html')
if ($Tutti) { $obiettivi += Get-ChildItem (Join-Path $radice 'giochi') -Recurse -Filter index.html | ForEach-Object FullName }
if ($File) { $obiettivi += $File | ForEach-Object { (Resolve-Path $_).Path } }

$schema = '(?s)(<!-- ===== MOTORE RETRO\.JS[^\n]*\n<script>\n).*?(\n?</script>\n<!-- ===== FINE MOTORE ===== -->)'
foreach ($f in ($obiettivi | Select-Object -Unique)) {
  $testo = [IO.File]::ReadAllText($f) -replace "`r`n", "`n"
  if ($testo -notmatch $schema) { Write-Warning "Blocco del motore non trovato in $f"; continue }
  $nuovo = [regex]::Replace($testo, $schema, { param($m) $m.Groups[1].Value + $motore.TrimEnd() + "`n" + $m.Groups[2].Value.TrimStart("`n") })
  [IO.File]::WriteAllText($f, $nuovo, $utf8)
  Write-Output "Motore aggiornato: $f"
}
