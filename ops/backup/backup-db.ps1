<#
  VEXORA — نسخة احتياطية محلية لقاعدة بيانات Supabase (مجانية، من جهازك، بدون رفع لأي مكان).
  - يقرأ رابط الاتصال من متغير البيئة VEXORA_DB_URL (لا يُكتب داخل الملف ولا في GitHub).
  - يحفظ النسخة خارج مجلد المشروع: %USERPROFILE%\VEXORA-BACKUPS
  - لا يحذف أي نسخة قديمة إلا إذا طلبت ذلك صراحةً بـ -KeepDays (الافتراضي 0 = لا حذف).
  التشغيل:  powershell -ExecutionPolicy Bypass -File backup-db.ps1
#>
param(
  [string]$OutDir = (Join-Path $env:USERPROFILE "VEXORA-BACKUPS"),
  [int]$KeepDays = 0
)
$ErrorActionPreference = "Stop"

if (-not $env:VEXORA_DB_URL) { throw "المتغير VEXORA_DB_URL غير مضبوط. راجع README_AR.md الخطوة 3." }

# ابحث عن pg_dump
$pgdump = (Get-Command pg_dump -ErrorAction SilentlyContinue).Source
if (-not $pgdump) {
  $pgdump = Get-ChildItem "C:\Program Files\PostgreSQL\*\bin\pg_dump.exe" -ErrorAction SilentlyContinue |
            Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName
}
if (-not $pgdump) { throw "pg_dump غير موجود. ثبّت PostgreSQL (أدوات العميل فقط) — README_AR.md الخطوة 1." }
$pgrestore = Join-Path (Split-Path $pgdump) "pg_restore.exe"

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$stamp = Get-Date -Format "yyyyMMdd-HHmmss"
$file  = Join-Path $OutDir "vexora-db-$stamp.dump"

Write-Host "جاري أخذ النسخة..."
& $pgdump --dbname=$env:VEXORA_DB_URL --format=custom --no-owner --no-privileges `
          --schema=public --schema=auth --schema=storage --file=$file
if ($LASTEXITCODE -ne 0) { if (Test-Path $file) { Remove-Item $file -Force }; throw "فشل pg_dump (رمز $LASTEXITCODE)." }

# تحقق أن الملف قابل للقراءة وغير فارغ
$items = & $pgrestore --list $file 2>$null
if ($LASTEXITCODE -ne 0 -or -not $items) { throw "النسخة تالفة أو فارغة: $file" }
$size = [math]::Round((Get-Item $file).Length / 1MB, 2)
$hash = (Get-FileHash $file -Algorithm SHA256).Hash

# تشفير اختياري إن وُجد 7-Zip وكلمة سر في VEXORA_BACKUP_PASS (تُضبط على جهازك فقط)
$sevenZip = (Get-Command 7z -ErrorAction SilentlyContinue).Source
if ($sevenZip -and $env:VEXORA_BACKUP_PASS) {
  $enc = "$file.7z"
  & $sevenZip a -t7z "-p$($env:VEXORA_BACKUP_PASS)" -mhe=on $enc $file | Out-Null
  if ($LASTEXITCODE -eq 0) { Remove-Item $file -Force; $file = $enc; Write-Host "تم التشفير." }
}

Add-Content (Join-Path $OutDir "backup-log.txt") "$stamp  $([IO.Path]::GetFileName($file))  ${size}MB  sha256=$hash"
Write-Host "تمت النسخة: $file  (${size}MB)"

if ($KeepDays -gt 0) {
  Get-ChildItem $OutDir -Filter "vexora-db-*" | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-$KeepDays) } |
    ForEach-Object { Write-Host "حذف نسخة أقدم من $KeepDays يوماً: $($_.Name)"; Remove-Item $_.FullName -Force }
}
