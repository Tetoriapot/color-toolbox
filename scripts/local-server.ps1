param(
  [Parameter(Position = 0)]
  [ValidateSet('start', 'stop', 'status')]
  [string]$Action = 'start',

  [ValidateRange(1024, 65535)]
  [int]$Port = 3210,

  [switch]$OpenBrowser
)

$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$stateDirectory = Join-Path $projectRoot '.local-publish'
$statePath = Join-Path $stateDirectory 'server.json'
$outputLog = Join-Path $stateDirectory 'server.log'
$errorLog = Join-Path $stateDirectory 'server-error.log'
$serverHost = '127.0.0.1'
$localUrl = "http://localhost:$Port/"
$healthUrl = "http://127.0.0.1:$Port/"
$vinextCli = Join-Path $projectRoot 'node_modules\vinext\dist\cli.js'

function Resolve-NodeExecutable {
  $candidates = @()
  $systemNode = Get-Command node.exe -ErrorAction SilentlyContinue
  if ($systemNode) {
    $candidates += $systemNode.Source
  }

  if ($env:USERPROFILE) {
    $candidates += (Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe')
  }

  foreach ($candidate in $candidates | Select-Object -Unique) {
    if (-not (Test-Path -LiteralPath $candidate -PathType Leaf)) {
      continue
    }

    try {
      $versionText = (& $candidate --version).Trim().TrimStart('v')
      if ([version]$versionText -ge [version]'22.13.0') {
        return (Resolve-Path -LiteralPath $candidate).Path
      }
    } catch {
      continue
    }
  }

  throw 'Node.js 22.13 or later was not found. Start Codex and try again.'
}

function Test-LocalUrl {
  param([string]$Url)

  $response = $null
  try {
    $request = [System.Net.HttpWebRequest]::Create($Url)
    $request.Proxy = $null
    $request.Timeout = 2000
    $request.ReadWriteTimeout = 2000
    $response = $request.GetResponse()
    $statusCode = [int]$response.StatusCode
    return $statusCode -ge 200 -and $statusCode -lt 400
  } catch {
    return $false
  } finally {
    if ($response) {
      $response.Close()
      $response.Dispose()
    }
  }
}

function Read-ServerState {
  if (-not (Test-Path -LiteralPath $statePath -PathType Leaf)) {
    return $null
  }

  try {
    return Get-Content -Raw -LiteralPath $statePath | ConvertFrom-Json
  } catch {
    return $null
  }
}

function Get-TrackedProcess {
  $state = Read-ServerState
  if (-not $state -or -not $state.pid) {
    return $null
  }

  $process = Get-Process -Id ([int]$state.pid) -ErrorAction SilentlyContinue
  if (-not $process -or $process.ProcessName -notlike 'node*') {
    return $null
  }

  return $process
}

if ($Action -eq 'stop') {
  $trackedProcess = Get-TrackedProcess
  if ($trackedProcess) {
    Stop-Process -Id $trackedProcess.Id -Force
    $trackedProcess.WaitForExit()
    Write-Host 'Color Toolbox has stopped.' -ForegroundColor Green
  } else {
    Write-Host 'Color Toolbox is not running.' -ForegroundColor Yellow
  }

  if (Test-Path -LiteralPath $statePath -PathType Leaf) {
    Remove-Item -LiteralPath $statePath -Force
  }
  exit 0
}

if ($Action -eq 'status') {
  $trackedProcess = Get-TrackedProcess
  if ($trackedProcess -and (Test-LocalUrl -Url $healthUrl)) {
    Write-Host "Color Toolbox is available at: $localUrl" -ForegroundColor Green
    exit 0
  }

  Write-Host 'Color Toolbox is not running.' -ForegroundColor Yellow
  exit 1
}

$existingProcess = Get-TrackedProcess
if ($existingProcess -and (Test-LocalUrl -Url $healthUrl)) {
  Write-Host "Color Toolbox is already available at: $localUrl" -ForegroundColor Green
  if ($OpenBrowser) {
    Start-Process -FilePath $localUrl
  }
  exit 0
}

if ($existingProcess) {
  Stop-Process -Id $existingProcess.Id -Force
  $existingProcess.WaitForExit()
}
if (Test-Path -LiteralPath $statePath -PathType Leaf) {
  Remove-Item -LiteralPath $statePath -Force
}

if (Test-LocalUrl -Url $healthUrl) {
  throw "Port $Port is already in use. Pass another value with -Port."
}

$nodeExecutable = Resolve-NodeExecutable
if (-not (Test-Path -LiteralPath $vinextCli -PathType Leaf)) {
  throw 'Required dependencies are missing. Restore node_modules and try again.'
}

$nodeDirectory = Split-Path -Parent $nodeExecutable
$env:PATH = "$nodeDirectory;$env:PATH"

Write-Host 'Preparing the production build for Color Toolbox...' -ForegroundColor Cyan
Push-Location $projectRoot
try {
  & $nodeExecutable $vinextCli build
  if ($LASTEXITCODE -ne 0) {
    throw 'The production build failed.'
  }
} finally {
  Pop-Location
}

if (-not (Test-Path -LiteralPath $stateDirectory -PathType Container)) {
  New-Item -ItemType Directory -Path $stateDirectory | Out-Null
}

Set-Content -LiteralPath $outputLog -Value '' -Encoding UTF8
Set-Content -LiteralPath $errorLog -Value '' -Encoding UTF8

$serverArguments = @(
  $vinextCli,
  'start',
  '--port',
  $Port.ToString(),
  '--hostname',
  $serverHost
)

$serverProcess = Start-Process `
  -FilePath $nodeExecutable `
  -ArgumentList $serverArguments `
  -WorkingDirectory $projectRoot `
  -WindowStyle Hidden `
  -RedirectStandardOutput $outputLog `
  -RedirectStandardError $errorLog `
  -PassThru

$serverState = [ordered]@{
  pid = $serverProcess.Id
  port = $Port
  host = $serverHost
  url = $localUrl
  startedAt = (Get-Date).ToString('o')
}
$serverState | ConvertTo-Json | Set-Content -LiteralPath $statePath -Encoding UTF8

$started = $false
for ($attempt = 0; $attempt -lt 40; $attempt += 1) {
  if (Test-LocalUrl -Url $healthUrl) {
    $started = $true
    break
  }
  if ($serverProcess.HasExited) {
    break
  }
  Start-Sleep -Milliseconds 500
}

if (-not $started) {
  if (-not $serverProcess.HasExited) {
    Stop-Process -Id $serverProcess.Id -Force
  }
  if (Test-Path -LiteralPath $statePath -PathType Leaf) {
    Remove-Item -LiteralPath $statePath -Force
  }

  $details = ''
  if (Test-Path -LiteralPath $errorLog -PathType Leaf) {
    $details = (Get-Content -LiteralPath $errorLog -Tail 12) -join [Environment]::NewLine
  }
  throw "The local server could not start.$([Environment]::NewLine)$details"
}

Write-Host ''
Write-Host 'Color Toolbox is now available on this PC.' -ForegroundColor Green
Write-Host $localUrl -ForegroundColor Cyan
Write-Host 'Double-click stop-local.cmd when you want to stop it.'

if ($OpenBrowser) {
  Start-Process -FilePath $localUrl
}

exit 0
