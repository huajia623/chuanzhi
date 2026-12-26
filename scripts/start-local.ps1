$ErrorActionPreference = "Continue"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

# 优先使用压缩包自带的便携版 Node，无需联网、无需管理员权限
$bundledNode = Join-Path $root "runtime\node"
if ((Test-Path (Join-Path $bundledNode "node.exe")) -and -not (Get-Command node -ErrorAction SilentlyContinue)) {
  $env:Path = "$bundledNode;$env:Path"
}

function Write-Line($text, $color = "Gray") {
  Write-Host $text -ForegroundColor $color
}

function Resolve-NodePath {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }
  $fallback = "C:\Program Files\nodejs\node.exe"
  if (Test-Path $fallback) { return $fallback }
  return $null
}

Write-Host ""
Write-Line "================================================" "Cyan"
Write-Line "   学了吗 · 校园 AI 学习 Agent" "Cyan"
Write-Line "================================================" "Cyan"
Write-Host ""

$nodePath = Resolve-NodePath

if (-not $nodePath) {
  Write-Line "[提示] 没有检测到 Node.js，将自动下载并安装（约 30MB，只需一次）" "Yellow"
  Write-Host ""

  $msi = Join-Path $env:TEMP "node-lts-x64.msi"
  $url = "https://registry.npmmirror.com/-/binary/node/v22.24.0/node-v22.24.0-x64.msi"

  try {
    Write-Line "正在下载 Node.js 安装包（国内镜像）..." "Gray"
    Invoke-WebRequest -Uri $url -OutFile $msi -UseBasicParsing
  } catch {
    Write-Line "[错误] 下载失败，请检查网络。" "Red"
    Write-Line "也可以手动安装：https://nodejs.org/zh-cn" "Yellow"
    Write-Host ""
    Read-Host "按回车键关闭"
    exit 1
  }

  Write-Line "下载完成，正在安装。如弹出「用户账户控制」窗口，请点「是」。" "Yellow"
  try {
    $proc = Start-Process msiexec.exe -ArgumentList "/i `"$msi`" /qn /norestart" -Verb RunAs -Wait -PassThru
    if ($proc.ExitCode -ne 0) { throw "exit $($proc.ExitCode)" }
  } catch {
    Write-Line "[错误] 自动安装失败（可能取消管理员授权或安装包校验失败）。" "Red"
    Write-Line "请手动安装：https://nodejs.org/zh-cn ，装完后重新双击本文件。" "Yellow"
    Write-Host ""
    Read-Host "按回车键关闭"
    exit 1
  }

  $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
  $nodePath = Resolve-NodePath
  if (-not $nodePath) {
    Write-Line "[错误] Node.js 已安装，但当前窗口还读不到它。" "Red"
    Write-Line "请关闭本窗口，重新双击本文件即可。" "Yellow"
    Write-Host ""
    Read-Host "按回车键关闭"
    exit 1
  }
  Write-Line "Node.js 安装完成。" "Green"
}

$version = (& $nodePath -v).Trim()
Write-Line "Node.js 版本: $version"

$major = [int](($version.TrimStart("v") -split "\.")[0])
if ($major -lt 20) {
  Write-Host ""
  Write-Line "[错误] Node.js 版本过低，本项目需要 20 或更高版本。" "Red"
  Write-Line "请到 https://nodejs.org/zh-cn 下载安装最新 LTS 版本。" "Yellow"
  Write-Host ""
  Read-Host "按回车键关闭"
  exit 1
}

$npmCmd = Join-Path (Split-Path $nodePath) "npm.cmd"
if (-not (Test-Path $npmCmd)) { $npmCmd = "npm.cmd" }

if (-not (Test-Path "node_modules")) {
  Write-Host ""
  Write-Line "首次运行，正在安装依赖，大约需要 2-5 分钟，请勿关闭窗口..." "Yellow"
  Write-Line "使用国内镜像源加速下载..."
  Write-Host ""
  & $npmCmd install --registry=https://registry.npmmirror.com --legacy-peer-deps --no-fund --no-audit
  if ($LASTEXITCODE -ne 0) {
    Write-Host ""
    Write-Line "[错误] 依赖安装失败。请检查网络后重试；仍然失败请把上方报错截图发给开发者。" "Red"
    Write-Host ""
    Read-Host "按回车键关闭"
    exit 1
  }
  Write-Host ""
  Write-Line "依赖安装完成。" "Green"
}

if (-not (Test-Path ".env.local")) {
  if (Test-Path ".env.example") { Copy-Item ".env.example" ".env.local" -ErrorAction SilentlyContinue }
}

# 3000 被占用时（例如上一次启动的服务还没关），自动改用一个空闲端口，
# 并让浏览器打开实际监听的地址，避免误打开旧版本。
function Test-PortFree([int]$port) {
  $listeners = [System.Net.NetworkInformation.IPGlobalProperties]::GetIPGlobalProperties().GetActiveTcpListeners()
  return -not ($listeners | Where-Object { $_.Port -eq $port })
}

$port = 3000
while ($port -le 3100 -and -not (Test-PortFree $port)) { $port += 1 }
if ($port -gt 3100) {
  Write-Line "[错误] 3000-3100 端口均被占用，请关闭之前启动的服务窗口后重试。" "Red"
  Read-Host "按回车键关闭"
  exit 1
}
$appUrl = "http://localhost:$port"

Write-Host ""
Write-Line "正在启动网站，浏览器会在十几秒后自动打开..." "Cyan"
Write-Line "使用完毕后，直接关闭本窗口即可停止服务。"
Write-Line "地址：$appUrl"
Write-Host ""

Start-Job -ScriptBlock {
  param($targetUrl)
  Start-Sleep -Seconds 12
  Start-Process $targetUrl
} -ArgumentList $appUrl | Out-Null

& $npmCmd run dev -- -p $port

Write-Host ""
Write-Line "服务已停止。" "Yellow"
Read-Host "按回车键关闭"
