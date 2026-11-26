@echo off
title MEwalletin Server
cd /d "%~dp0"
echo Menjalankan MEwalletin di http://localhost:3000 ...
start "" http://localhost:3000
"C:\Program Files\nodejs\node.exe" "node_modules\next\dist\bin\next" dev -p 3000
pause
