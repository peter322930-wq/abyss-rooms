# Capture in-game screenshots of the Claude art set (scenes 1-6) via headless Edge. Usage: shots.ps1 [art=claude]
param([string]$Art = "claude", [int]$Port = 9141)
$root = Split-Path (Split-Path $PSScriptRoot)
$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { $edge = "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe" }
$srv = Start-Process python -ArgumentList "-m", "http.server", "$Port", "--bind", "127.0.0.1" -WorkingDirectory $root -PassThru -WindowStyle Hidden
Start-Sleep 2
$out = Join-Path $PSScriptRoot "shots"; New-Item -ItemType Directory -Force $out | Out-Null
try {
  foreach ($s in 1..6) {
    $prof = Join-Path $env:TEMP "edge_cap_$s"
    $dom = & $edge --headless --disable-gpu --no-first-run "--user-data-dir=$prof" --virtual-time-budget=8000 --dump-dom "http://127.0.0.1:$Port/_cap_claude.html?art=$Art&scene=$s" 2>$null | Out-String
    if ($dom -match 'data:image/png;base64,([A-Za-z0-9+/=]+)') {
      [IO.File]::WriteAllBytes((Join-Path $out "${Art}_scene$s.png"), [Convert]::FromBase64String($Matches[1])); "scene $s ok"
    } else { "scene $s FAILED" }
  }
} finally { Stop-Process -Id $srv.Id -Force }
