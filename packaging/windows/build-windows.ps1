# Build Ktube for Windows + portable zip. Run from repo root in PowerShell.
# Optional installer: install Inno Setup 6, then this script compiles ktube.iss.
$ErrorActionPreference = "Stop"
cargo test --release
cargo build --release
New-Item -ItemType Directory -Force dist\Ktube-portable\data | Out-Null
Copy-Item target\release\ktube.exe dist\Ktube-portable\
Copy-Item README.md, LICENSE dist\Ktube-portable\
Copy-Item assets dist\Ktube-portable\assets -Recurse -Force
Compress-Archive -Path dist\Ktube-portable\* -DestinationPath dist\Ktube-portable.zip -Force
$iscc = Get-Command ISCC.exe -ErrorAction SilentlyContinue
if ($iscc) {
  & $iscc.Source packaging\windows\ktube.iss
} else {
  Write-Host "Inno Setup (ISCC.exe) not found: portable zip built, installer skipped."
}
