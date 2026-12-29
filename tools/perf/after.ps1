# Rebuilds, then runs the benchmark twice: default settings (after.json) and the Low preset (after-low.json).
$env:PW_DIR = "$env:TEMP\pw"
& "$PSScriptRoot\rebuild.ps1"
node "$PSScriptRoot\bench.mjs" docs/perf/after.json *> "$env:TEMP\after.log"
$env:PRESET = '{"preset":"low"}'
node "$PSScriptRoot\bench.mjs" docs/perf/after-low.json *> "$env:TEMP\after-low.log"
Add-Content "$env:TEMP\after.log" 'ALLDONE'
