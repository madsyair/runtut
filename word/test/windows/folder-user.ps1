# One case of folders.ps1, run by the user with the unusual name.  ASCII only: Windows PowerShell 5 reads it.
Set-Location $PSScriptRoot
# The process starts with the variables of the administrator.
$home1 = (Get-ItemProperty ('HKLM:\SOFTWARE\Microsoft\Windows NT\CurrentVersion\ProfileList\' + [Security.Principal.WindowsIdentity]::GetCurrent().User.Value)).ProfileImagePath
$env:USERPROFILE = $home1; $env:USERNAME = [Environment]::UserName; $env:APPDATA = "$home1\AppData\Roaming"; $env:LOCALAPPDATA = "$home1\AppData\Local"; $env:TEMP = $env:TMP = "$home1\AppData\Local\Temp"
try { [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false } catch { }
function Say($x) { [IO.File]::AppendAllText("$PSScriptRoot\result.txt", "$x`r`n") }
try {
  $to = "$env:LOCALAPPDATA\Programs\Runtut"; $arguments = '/S'
  $name, $sub = [IO.File]::ReadAllText("$PSScriptRoot\case.txt") -split "`n"
  if (-not $home1.EndsWith("\$name")) { Say "FAILED this account has another folder: $home1" }
  if ($sub) { $to = "$home1\$sub\Runtut"; $arguments = "/S /D=$to" }
  Say "folder ($($to.Length)): $to"
  $p = Start-Process .\Setup.exe $arguments -PassThru -Wait; Say "installer: $($p.ExitCode)"
  if ($p.ExitCode) { Say 'FAILED the installer' }
  if (-not (Test-Path -LiteralPath "$to\Runtut.AddIn.dll")) { Say 'FAILED not in that folder' }
  if (Test-Path -LiteralPath "$to\error.log") { Say (Get-Content -LiteralPath "$to\error.log" -Raw) }
  $menu = "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Runtut.lnk"
  if (-not (Test-Path -LiteralPath $menu)) { Say 'FAILED no shortcut in the Start menu' }
  else {
    $target = (New-Object -ComObject Shell.Application).NameSpace((Split-Path $menu)).ParseName('Runtut.lnk').GetLink.Target.Path
    if ($target -eq "$to\Runtut.exe") { Say 'the shortcut is right' } else { Say "FAILED the shortcut leads to: $target" }
  }
  foreach ($s in 'System32', 'SysWOW64') {
    Say ((& "$env:WINDIR\$s\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -Command '[Console]::OutputEncoding = New-Object Text.UTF8Encoding $false; [IntPtr]::Size; $a = New-Object -ComObject Runtut.AddIn; $a.GetType().Assembly.Location; $p = New-Object -ComObject Runtut.Pane; ''it is '' + $p.GetType().FullName' 2>&1) -join "`r`n")
  }
  Remove-Item host\Runtut.AddIn.dll, host\Microsoft.Web.WebView2.*.dll
  $env:RUNTUT_HOME = $to
  Say ((& .\host\UjiWord.exe out 2>&1) -join "`r`n")
  if (Test-Path -LiteralPath "$env:LOCALAPPDATA\Runtut\log.txt") { Say (Get-Content -LiteralPath "$env:LOCALAPPDATA\Runtut\log.txt" -Raw) }
  Start-Process -FilePath "$to\Uninstall.exe" /S -Wait          # goes on in a copy of itself
  for ($i = 0; $i -lt 30 -and (Test-Path -LiteralPath $to); $i++) { Start-Sleep 1 }
  $left = @($to, "$env:LOCALAPPDATA\Runtut", "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Runtut.lnk", 'HKCU:\Software\Microsoft\Office\Word\Addins\Runtut.AddIn', 'HKCU:\Software\Classes\Runtut.AddIn', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Runtut') | Where-Object { Test-Path -LiteralPath $_ }
  if ($left) { Say "FAILED left: $left" } else { Say 'nothing left' }
} catch { Say "FAILED $_ $($_.ScriptStackTrace)" }
[IO.File]::WriteAllText("$PSScriptRoot\done.txt", 'done')
