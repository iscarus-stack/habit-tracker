@echo off
rem Makes Windows start the Habit Context tracker by itself whenever
rem you sign in. Double-click "Autostart OFF.bat" to undo this.
cd /d "%~dp0"
set "TRACKER_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$dir = (Resolve-Path -LiteralPath $env:TRACKER_DIR).Path; $lnk = Join-Path ([Environment]::GetFolderPath('Startup')) 'Habit Context Tracker.lnk'; $shell = New-Object -ComObject WScript.Shell; $sc = $shell.CreateShortcut($lnk); $sc.TargetPath = Join-Path $dir 'Start Tracker.bat'; $sc.WorkingDirectory = $dir; $sc.WindowStyle = 7; $sc.Description = 'Start the Habit Context desktop tracker'; $sc.Save(); Write-Host ('Autostart is ON: ' + $lnk)"
ping -n 5 127.0.0.1 >nul
exit /b 0
