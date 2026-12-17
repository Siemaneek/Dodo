# Czyszczenie historii repozytorium Siemaneek/Dodo ze starych zdjęć galerii BEZ znaku wodnego.
# Uruchom w PowerShell:  powershell -ExecutionPolicy Bypass -File wyczysc-historie.ps1
# Skrypt pracuje na świeżej kopii w folderze tymczasowym — nie rusza niczego innego na Twoim komputerze.
$ErrorActionPreference = 'Stop'
$repo = 'https://github.com/Siemaneek/Dodo.git'
$dir  = Join-Path $env:TEMP 'dodo-czyszczenie'
$list = Join-Path $env:TEMP 'dodo-sciezki.txt'

Write-Host '1/5  Instaluję git-filter-repo (jednorazowo)...' -ForegroundColor Cyan
python -m pip install --user --quiet --upgrade git-filter-repo
if ($LASTEXITCODE -ne 0) { throw 'Nie udało się zainstalować git-filter-repo. Czy masz zainstalowanego Pythona (python.org)?' }

Write-Host '2/5  Pobieram świeżą kopię repozytorium...' -ForegroundColor Cyan
if (Test-Path $dir) { Remove-Item $dir -Recurse -Force }
git clone --quiet $repo $dir
Set-Location $dir
Copy-Item 'scripts\czyszczenie-historii\sciezki.txt' $list -Force
$head = (git rev-parse HEAD).Trim()
$tree = (git rev-parse 'HEAD^{tree}').Trim()

Write-Host '3/5  Usuwam z historii zdjęcia bez znaku wodnego...' -ForegroundColor Cyan
python -m git_filter_repo --force --refs main --invert-paths --paths-from-file $list
if ($LASTEXITCODE -ne 0) { throw 'git-filter-repo zakończył się błędem — nic nie zostało wysłane.' }
if (-not (git remote | Select-String -Quiet '^origin$')) { git remote add origin $repo }

Write-Host '4/5  Sprawdzam wynik...' -ForegroundColor Cyan
$tree2 = (git rev-parse 'HEAD^{tree}').Trim()
if ($tree -ne $tree2) { throw 'Pliki strony różnią się od obecnej wersji — przerywam, nic nie zostało wysłane.' }
$left = 0
foreach ($p in Get-Content $list) { if ($p -and (git log --oneline -1 main -- $p)) { $left++ } }
if ($left -gt 0) { throw "W historii zostało jeszcze $left plików — przerywam, nic nie zostało wysłane." }
Write-Host '     OK: strona bez zmian, w historii nie ma już żadnego zdjęcia bez znaku.' -ForegroundColor Green

Write-Host '5/5  Wysyłam na GitHub (nadpisanie historii gałęzi main)...' -ForegroundColor Yellow
$ok = Read-Host 'Wpisz TAK, żeby wysłać'
if ($ok -ne 'TAK') { Write-Host 'Anulowano — nic nie zostało wysłane.'; exit 1 }
git push --force-with-lease="main:$head" origin main
if ($LASTEXITCODE -ne 0) { throw 'GitHub odrzucił wysyłkę (ktoś w międzyczasie opublikował zmiany albo gałąź jest chroniona). Uruchom skrypt jeszcze raz.' }
Write-Host 'Gotowe! Historia jest wyczyszczona.' -ForegroundColor Green
