@echo off
rem ESCAPE.EXE stand: lokalno bez interneta. Logika je u scripts\start.mjs, log u logs\start.log.
chcp 65001 >nul
cd /d "%~dp0"
title ESCAPE.EXE - lokalno bez interneta
where node >nul 2>nul
if errorlevel 1 (
  if not exist logs mkdir logs
  echo %date% %time%  Node.js nije instaliran.>> logs\start.log
  echo Node.js nije instaliran. Instaliraj ga sa https://nodejs.org ^(verzija 22.13 ili novija^), pa pokreni ponovo.
  pause
  exit /b 1
)
node scripts\start.mjs --local
