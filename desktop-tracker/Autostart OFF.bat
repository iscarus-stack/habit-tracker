@echo off
rem Stops Windows from starting the Habit Context tracker when you sign in.
powershell -NoProfile -ExecutionPolicy Bypass -Command "$lnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'Habit Context Tracker.lnk'; if (Test-Path -LiteralPath $lnk) { Remove-Item -LiteralPath $lnk -Force; Write-Host 'Autostart is OFF.' } else { Write-Host 'Autostart was already OFF.' }"
ping -n 4 127.0.0.1 >nul
exit /b 0
