# Install or update Muse Auto Approve on Windows (PowerShell 5.1).
# Downloads the latest GitHub release into %USERPROFILE%\muse-auto-approve,
# opens the extensions page, and copies the folder path to the clipboard.
# Browsers do not let scripts install extensions, so the last step is manual:
# enable Developer mode, click "Load unpacked", and paste the folder path.
$ErrorActionPreference = 'Stop'
# Windows PowerShell 5.1 may default to old TLS versions; GitHub needs TLS 1.2.
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$Repo = 'thang1834/muse-auto-approve'
$Asset = 'muse-auto-approve.zip'
$Url = "https://github.com/$Repo/releases/latest/download/$Asset"
$Dest = Join-Path $env:USERPROFILE 'muse-auto-approve'
$TmpZip = Join-Path $env:TEMP 'muse-auto-approve.zip'

Write-Host "Downloading the latest release from https://github.com/$Repo ..."
try {
    Invoke-WebRequest -Uri $Url -OutFile $TmpZip -UseBasicParsing
} catch {
    Write-Host "Error: download failed. Check your connection, or download $Asset manually from https://github.com/$Repo/releases" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}

try {
    if (-not (Test-Path $Dest)) {
        New-Item -ItemType Directory -Path $Dest | Out-Null
    }
    Expand-Archive -Path $TmpZip -DestinationPath $Dest -Force
} catch {
    Write-Host "Error: could not unpack the downloaded zip into $Dest." -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
} finally {
    Remove-Item $TmpZip -Force -ErrorAction SilentlyContinue
}

if (-not (Test-Path (Join-Path $Dest 'manifest.json'))) {
    Write-Host "Error: the unpacked folder has no manifest.json; the download may be incomplete." -ForegroundColor Red
    exit 1
}

Write-Host "Installed to $Dest"

try {
    Set-Clipboard -Value $Dest
    Write-Host 'Folder path copied to the clipboard.'
} catch {
    Write-Host "Could not copy to the clipboard; copy this path yourself: $Dest"
}

# Open the extensions page in Chrome, best effort.
try {
    Start-Process 'chrome' 'chrome://extensions'
} catch {
    Write-Host 'Could not open Chrome automatically; open chrome://extensions yourself (Coc Coc: coccoc://extensions).'
}

Write-Host ''
Write-Host 'Next steps in your browser:'
Write-Host '  1. Open chrome://extensions (Coc Coc: coccoc://extensions) if it did not open.'
Write-Host '  2. Turn on Developer mode.'
Write-Host "  3. Click 'Load unpacked' and paste this folder path: $Dest"
Write-Host '  4. Reload any open muse.ai tabs, then pin the extension icon.'
Write-Host ''
Write-Host 'Updating later: run this script again, then click the reload icon on the'
Write-Host 'extension card. Your settings are kept.'
