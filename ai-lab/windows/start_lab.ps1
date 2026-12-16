# يشغّل المختبر بالخلفية. إذا نسخة ثانية شغّالة، المشغّل يطلع لحاله (المنفذ 8787 محجوز). يفتح MT5 إذا محدد مساره وما شغّال.
$Data = "$env:USERPROFILE\VEXORA-AI-LAB"; $cfg = Get-Content "$Data\lab_config.json" -Raw | ConvertFrom-Json
if ($cfg.mt5 -and -not (Get-Process terminal64 -ErrorAction SilentlyContinue)) { Start-Process $cfg.mt5; Start-Sleep 30 }
$env:VX_LAB_DATA = $cfg.data; $env:VX_WEIGHTS = "$($cfg.data)\weights"; $env:PYTHONIOENCODING = "utf-8"
Set-Location $cfg.lab
& "$($cfg.data)\venv\Scripts\python.exe" run_lab.py live --terminal "$($cfg.mt5)" *>> "$($cfg.data)\logs\lab.log"
