@echo off
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel% equ 0 (
  py -3 scripts\private_terminal.py
  goto end
)
where python >nul 2>nul
if %errorlevel% equ 0 (
  python scripts\private_terminal.py
  goto end
)
echo Install Python 3 from https://www.python.org/downloads/ and try again.
:end
pause
