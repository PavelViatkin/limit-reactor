$ErrorActionPreference = 'Stop'
$url = 'http://127.0.0.1:41761/'
function Test-Reactor {
    try { return (Invoke-RestMethod -TimeoutSec 2 -Uri ($url + 'status')).PSObject.Properties.Name -contains 'codex' }
    catch { return $false }
}
if (!(Test-Reactor)) {
    Start-Process -FilePath (Get-Command node.exe).Source -ArgumentList 'server.cjs' -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
    for ($i=0; $i -lt 25; $i++) {
        Start-Sleep -Milliseconds 250
        if (Test-Reactor) { break }
    }
    if (!(Test-Reactor)) { throw 'Не удалось открыть локальную панель на порту 41761' }
}
$browser = @("${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe", "$env:ProgramFiles\Google\Chrome\Application\chrome.exe") | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1
if ($browser) { Start-Process -FilePath $browser -ArgumentList "--app=$url" }
else { Start-Process $url }
