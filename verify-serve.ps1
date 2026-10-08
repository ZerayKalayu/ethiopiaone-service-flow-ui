Write-Output "=== A) fingerprint the citizen-panel.ts reroute ON DISK (the truth source) ==="
$ts = "E:\projects\ethiopiaone-serviceflow\ethiopiaone-serviceflow-ui\src\app\features\custom-workflow\pages\citizen-panel\citizen-panel.ts"
if (Test-Path -LiteralPath $ts) {
  $c = Get-Content -LiteralPath $ts -Raw
  $panel = "E:\projects\ethiopiaone-serviceflow\ethiopiaone-serviceflow-ui\src\app\features\custom-workflow\pages\citizen-panel\citizen-panel.ts"
  if (Test-Path -LiteralPath $panel) { $t = (Get-Item -LiteralPath $panel).LastWriteTime }
  Write-Output ("  source size={0} hasCustomInstanceKey={1} hasEngineType={2}  mtime={3}" -f $c.Length, $c.Contains('customInstanceKey'), $c.Contains('engineType'), $t)
} else {
  Write-Output "  ERROR: citizen-panel.ts NOT found at expected path"
}

Write-Output ""
Write-Output "=== B) what ng serve :4200 compiles FROM (command line + which UI root) ==="
$conn = Get-NetTCPConnection -LocalPort 4200 -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
if ($conn) {
  $pd = $conn.OwningProcess
  $pr = Get-CimInstance Win32_Process -Filter "ProcessId=$pd"
  Write-Output ("  listen PID={0}  boot={1}" -f $pd, $pr.CreationDate.ToString('yyyy-MM-dd HH:mm:ss'))
  Write-Output ("  cmdline: {0}" -f $pr.CommandLine)
} else {
  Write-Output "  :4200 NOT listening"
}

Write-Output ""
Write-Output "=== C) does the SERVED main.js contain the reroute symbols? (THE definitive test) ==="
try {
  $js = (Invoke-WebRequest -Uri "http://localhost:4200/main.js" -TimeoutSec 8).Content
  Write-Output ("  served main.js bytes={0}" -f $js.Length)
  Write-Output ("  customInstanceKey    = {0}" -f $js.Contains('customInstanceKey'))
  Write-Output ("  engineType           = {0}" -f $js.Contains('engineType'))
  Write-Output ("  streamInstanceEvents = {0}" -f $js.Contains('streamInstanceEvents'))
  $all = $js.Contains('customInstanceKey') -and $js.Contains('engineType') -and $js.Contains('streamInstanceEvents')
  Write-Output ("`n  >>> reroute fully served: {0}" -f $all)
  if ($all) {
    Write-Output "  DONE - hard refresh http://localhost:4200/applications/APP-2026-214447/status"
  } else {
    Write-Output "  STALE bundle still being served from :4200"
  }
} catch {
  Write-Output ("  main.js fetch error: {0}" -f $_.Exception.Message)
}
