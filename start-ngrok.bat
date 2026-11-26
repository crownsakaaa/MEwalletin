@echo off
title MEwalletin Ngrok Tunnel
set NGROK=E:\ngrok\ngrok.exe
if not exist "%NGROK%" (
  echo File %NGROK% tidak ditemukan.
  pause
  exit /b 1
)
if not exist "%LOCALAPPDATA%\ngrok\ngrok.yml" (
  echo Authtoken ngrok belum terpasang.
  echo Ambil token gratis di https://dashboard.ngrok.com/get-started/your-authtoken
  set /p TOKEN="Tempel Authtoken Ngrok lalu tekan Enter: "
  "%NGROK%" config add-authtoken %TOKEN%
)
echo Membuka tunnel HTTPS ke http://localhost:3000 ...
"%NGROK%" http 3000
pause
