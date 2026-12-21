# Build only on an isolated GitHub-hosted Windows runner.
$ErrorActionPreference = "Stop"
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:RUNNER_ENVIRONMENT -ne 'github-hosted') {
    throw "Run this packaging step on a GitHub-hosted Windows runner."
}
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$setup = Join-Path $env:RUNNER_TEMP 'innosetup-6.7.4.exe'
$tools = Join-Path $env:RUNNER_TEMP 'PreClick-Compiler'
Invoke-WebRequest -Uri 'https://github.com/jrsoftware/issrc/releases/download/is-6_7_4/innosetup-6.7.4.exe' -OutFile $setup
if ((Get-FileHash -LiteralPath $setup -Algorithm SHA256).Hash -ne 'a549929319f9120716677c685535ca4671e4b937b5fdc87e2585f32d8eb30e8c') { throw "Unexpected compiler checksum" }
$install = Start-Process -FilePath $setup -WindowStyle Hidden -Wait -PassThru -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-','/CURRENTUSER',('/DIR="{0}"' -f $tools))
if ($install.ExitCode -ne 0) { throw "Compiler setup failed" }
& (Join-Path $tools 'ISCC.exe') 'desktop\PreClick.iss'
if ($LASTEXITCODE -ne 0) { throw "Setup compile failed" }

# Verify an ordinary per-user install and uninstall without launching the app.
$testDir = Join-Path $env:RUNNER_TEMP 'PreClick-Installer-Test'
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'PreClick AI.lnk'
if (Test-Path -LiteralPath $startup) { throw "Unexpected pre-existing startup item" }
$check = Start-Process -FilePath 'build\PreClick-Setup.exe' -WindowStyle Hidden -Wait -PassThru -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART','/SP-','/CURRENTUSER',('/DIR="{0}"' -f $testDir))
if ($check.ExitCode -ne 0) { throw "Installer test failed" }
$target = Join-Path $testDir 'PreClick.exe'
if ((Get-FileHash -LiteralPath $target).Hash -ne (Get-FileHash -LiteralPath 'build\PreClick.exe').Hash) { throw "Installed app differs from the tested app" }
if (Test-Path -LiteralPath $startup) { throw "Startup must default to off" }
$uninstall = Start-Process -FilePath (Join-Path $testDir 'unins000.exe') -WindowStyle Hidden -Wait -PassThru -ArgumentList @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART')
if ($uninstall.ExitCode -ne 0 -or (Test-Path -LiteralPath $target)) { throw "Uninstall test failed" }
Write-Output 'Install, binary comparison, startup defaults and uninstall passed.'
Get-FileHash -LiteralPath 'build\PreClick-Setup.exe'
