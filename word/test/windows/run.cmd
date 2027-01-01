@echo off
rem Installs, tests and uninstalls the add-in for the user that runs this; see .github/workflows/word.yml.
cd /d %~dp0
call :all > result.txt 2>&1
echo done > done.txt
exit /b

:all
set F=%LOCALAPPDATA%\Programs\Runtut
start /wait Setup.exe /S
echo installer: %errorlevel%
if exist "%F%\error.log" type "%F%\error.log"
for %%S in (System32 SysWOW64) do %WINDIR%\%%S\WindowsPowerShell\v1.0\powershell.exe -NoProfile -Command "[IntPtr]::Size; $a = New-Object -ComObject Runtut.AddIn; $a.GetType().Assembly.Location; $p = New-Object -ComObject Runtut.Pane; 'it is ' + $p.GetType().FullName"
del host\Runtut.AddIn.dll host\Microsoft.Web.WebView2.*.dll
host\UjiWord.exe out
if exist "%LOCALAPPDATA%\Runtut\log.txt" type "%LOCALAPPDATA%\Runtut\log.txt"
rem installed again over itself
start /wait Setup.exe /S
echo installer again: %errorlevel%
start /wait "" "%F%\Uninstall.exe" /S
ping -n 8 127.0.0.1 > nul
reg query HKCU\Software\Microsoft\Office\Word\Addins\Runtut.AddIn > nul 2>&1 && echo FAILED still registered
if exist "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Runtut.lnk" echo FAILED shortcut left
if exist "%LOCALAPPDATA%\Runtut" (echo FAILED data left & dir /s /b "%LOCALAPPDATA%\Runtut")
if exist "%F%" (echo FAILED files left & dir /s /b "%F%") else echo nothing left
exit /b
