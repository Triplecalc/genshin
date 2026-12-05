@echo off
chcp 65001 >nul
title Genshin CRM Web — Локальный запуск
cd /d "%~dp0"

where python >nul 2>nul
if %errorlevel% equ 0 (
    python local_server.py
    exit /b 0
)

where py >nul 2>nul
if %errorlevel% equ 0 (
    py local_server.py
    exit /b 0
)

echo Python не найден — открываю index.html напрямую в браузере.
echo Совет: для системных пушей Windows установите Python или залейте папку на GitHub Pages (HTTPS).
start "" "index.html"
