# VEXORA AI LAB — تثبيت محلي على ويندوز (مرة وحدة). مجاني بالكامل، ما يلمس الإنتاج ولا الناسخ ولا خادم البث.
# التشغيل: انقر يمين > Run with PowerShell   أو:  powershell -ExecutionPolicy Bypass -File install.ps1
param([string]$Data = "$env:USERPROFILE\VEXORA-AI-LAB", [string]$Downloads = "$env:USERPROFILE\Downloads", [string]$Mt5Path = "")
$ErrorActionPreference = "Stop"
$Lab = Split-Path -Parent $PSScriptRoot           # ...\golden-trader\ai-lab
New-Item -ItemType Directory -Force -Path $Data, "$Data\logs", "$Data\backups" | Out-Null
function Have($c) { $null -ne (Get-Command $c -ErrorAction SilentlyContinue) }
Write-Host "1) Python 3.12 و Node.js (مجانية، عبر winget إذا مو موجودة)"
if (-not (Have "py")) { winget install -e --id Python.Python.3.12 --accept-package-agreements --accept-source-agreements }
if (-not (Have "node")) { winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements }
$env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
Write-Host "2) بيئة بايثون خاصة بالمختبر"
if (-not (Test-Path "$Data\venv\Scripts\python.exe")) { py -3.12 -m venv "$Data\venv" }
$Py = "$Data\venv\Scripts\python.exe"
& $Py -m pip install --upgrade pip
& $Py -m pip install numpy pandas numba scikit-learn xgboost lightgbm MetaTrader5 torch einops safetensors "huggingface_hub" "chronos-forecasting==3.0.0" "timesfm==3.0.2"
Write-Host "3) الأوزان من مجلد التنزيلات"
& $Py "$Lab\windows\unpack_weights.py" $Downloads "$Data\weights"
if ($LASTEXITCODE -ne 0) { throw "فك الأوزان فشل" }
Write-Host "4) التشغيل التلقائي (عند تسجيل الدخول + فحص كل 10 دقائق + إعادة تشغيل عند الفشل)"
$cfg = @{ data = $Data; lab = $Lab; mt5 = $Mt5Path } | ConvertTo-Json; Set-Content -Path "$Data\lab_config.json" -Value $cfg -Encoding UTF8
$act = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$Lab\windows\start_lab.ps1`""
$t1 = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$t2 = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 10)
$set = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -MultipleInstances IgnoreNew -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -ExecutionTimeLimit (New-TimeSpan -Days 0)
Register-ScheduledTask -TaskName "VEXORA AI LAB" -Action $act -Trigger @($t1, $t2) -Settings $set -Description "VEXORA AI LAB (paper only): local monitoring, no messages, no trades" -Force | Out-Null
$s = (New-Object -ComObject WScript.Shell).CreateShortcut("$env:USERPROFILE\Desktop\VEXORA AI LAB.url"); $s.TargetPath = "http://127.0.0.1:8787/"; $s.Save()
Write-Host "تم. افتح MetaTrader 5 (حساب INFINOX التجريبي) وخلّيه مفتوح. اللوحة: http://127.0.0.1:8787/"
Start-ScheduledTask -TaskName "VEXORA AI LAB"
