# Rebuild and restart the production server on :3100 (kills only the process listening on that port).
$c = Get-NetTCPConnection -LocalPort 3100 -State Listen -ErrorAction SilentlyContinue
if ($c) { Stop-Process -Id $c.OwningProcess -Force }
pnpm build 2>&1 | Select-Object -Last 2
Start-Process -WindowStyle Hidden -FilePath pnpm.cmd -ArgumentList 'start', '-p', '3100' -RedirectStandardOutput "$env:TEMP\next.log"
Start-Sleep 5
