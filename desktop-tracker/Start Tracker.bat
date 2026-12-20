@echo off
rem Habit Context Tracker - double-click to start it in the background.
rem It runs hidden (no window). To check it is on, click the
rem Habit Context Bridge icon in Chrome/Opera, or open tracker.log.
cd /d "%~dp0"
where pyw >nul 2>nul
if not errorlevel 1 (
  start "" pyw -3 "%~dp0context_tracker.py"
  exit /b 0
)
for /f "delims=" %%P in ('py -3 -c "import sys,os;print(os.path.join(os.path.dirname(sys.executable),'pythonw.exe'))"') do start "" "%%P" "%~dp0context_tracker.py"
exit /b 0
