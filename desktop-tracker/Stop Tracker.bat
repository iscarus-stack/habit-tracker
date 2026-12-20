@echo off
rem Habit Context Tracker - double-click to stop it.
rem Asks the tracker to finish politely (saves the last slice + note),
rem and as a fallback ends the process if it is still there after 3 s.
cd /d "%~dp0"
if not exist "tracker.pid" goto notrunning
echo stop> "stop.flag"
ping -n 4 127.0.0.1 >nul
if not exist "tracker.pid" goto done
set /p TRACKER_PID=<"tracker.pid"
taskkill /PID %TRACKER_PID% /F >nul 2>nul
del "tracker.pid" >nul 2>nul
goto done
:notrunning
echo The tracker is not running.
ping -n 3 127.0.0.1 >nul
exit /b 0
:done
del "stop.flag" >nul 2>nul
echo Tracker stopped.
ping -n 3 127.0.0.1 >nul
exit /b 0
