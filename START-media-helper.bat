@echo off
rem Starts the media-key helper hidden in the background.
start "" powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0media-helper.ps1"
echo Media helper started. You can close this window.
timeout /t 3 >nul
