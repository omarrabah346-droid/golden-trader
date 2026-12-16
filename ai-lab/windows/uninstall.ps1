# يوقف التشغيل التلقائي فقط. البيانات والسجل يبقون بمجلد VEXORA-AI-LAB (ما ينحذف شي).
Unregister-ScheduledTask -TaskName "VEXORA AI LAB" -Confirm:$false
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like "*run_lab.py live*" } | ForEach-Object { Stop-Process -Id $_.ProcessId }
Write-Host "توقف التشغيل التلقائي. البيانات محفوظة."
