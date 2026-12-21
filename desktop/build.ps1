$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$null = New-Item -ItemType Directory -Path build -Force
# A PNG-encoded icon wraps the web app mark without a separate asset editor.
$bytes = [IO.File]::ReadAllBytes((Resolve-Path 'app/icon.png').Path)
$file = [IO.File]::Create((Join-Path (Get-Location).Path 'build/PreClick.ico'))
$icon = [IO.BinaryWriter]::new($file)
try {
    $icon.Write([byte[]]@(0,0,1,0,1,0,96,96,0,0,1,0,32,0))
    $icon.Write([int]$bytes.Length)
    $icon.Write([int]22)
    $icon.Write($bytes)
} finally { $icon.Dispose() }
$common = @('/nologo','/codepage:65001','/optimize+','/platform:anycpu',
    '/reference:Microsoft.CSharp.dll', '/reference:System.Net.Http.dll','/reference:System.Runtime.Serialization.dll',
    '/reference:System.Security.dll','/reference:System.Web.Extensions.dll','/reference:System.Runtime.dll',
    "/reference:$framework\WPF\UIAutomationClient.dll","/reference:$framework\WPF\UIAutomationTypes.dll",
    '/resource:desktop\Assistant.xaml,Assistant.xaml','desktop\Capture.cs','desktop\Assistant.cs','desktop\Advice.cs',
    '/resource:desktop\Notice.xaml,Notice.xaml','desktop\Updates.cs',
    "/reference:$framework\WPF\WindowsBase.dll",
    "/reference:$framework\WPF\PresentationCore.dll",
    "/reference:$framework\WPF\PresentationFramework.dll",
    '/reference:System.Xaml.dll','/reference:System.Drawing.dll','/reference:System.Windows.Forms.dll',
    '/resource:desktop\Window.xaml,Window.xaml','/resource:public\mark-192.png,Logo.png',
    '/win32icon:build\PreClick.ico', 'desktop\Checks.cs','desktop\App.cs','desktop\Startup.cs','desktop\Notices.cs')
foreach ($part in @('Foundation','Graphics','Media','Storage','Globalization')) {
    $common += "/reference:$env:windir\System32\WinMetadata\Windows.$part.winmd"
}
& $compiler /target:winexe /out:build\PreClick.exe @common
if ($LASTEXITCODE -ne 0) { throw 'Desktop compile failed' }
$appVersion = ([version](Get-Item 'build\PreClick.exe').VersionInfo.FileVersion).ToString(3)
if (-not ((Get-Content -LiteralPath 'desktop\PreClick.iss' -First 1) -eq ('#define AppVersion "' + $appVersion + '"'))) { throw 'Setup version mismatch' }
if ($env:GITHUB_REF_TYPE -eq 'tag' -and $env:GITHUB_REF_NAME -ne "windows-v$appVersion") { throw 'Release tag does not match version' }
& $compiler /target:exe /main:PreClick.Tests /out:build\Checks.exe @common desktop\Tests.cs desktop\AssistantTests.cs
if ($LASTEXITCODE -ne 0) { throw 'Test compile failed' }
& .\build\Checks.exe
if ($LASTEXITCODE -ne 0) { throw 'Desktop tests failed' }
Compress-Archive -LiteralPath 'build/PreClick.exe','desktop/Readme.txt' -DestinationPath 'build/PreClick-Windows.zip' -Force
Get-FileHash -LiteralPath 'build/PreClick-Windows.zip' -Algorithm SHA256
