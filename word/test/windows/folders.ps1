# The add-in for users whose folder has an unusual name:  folders.ps1 SETUP HOST OUT   as administrator, in PowerShell 7.
# The name of a Windows account becomes the folder C:\Users\<name>, where Runtut and its data go.  Each case installs, loads the
# add-in from 64- and 32-bit programs, runs the whole pane test (UjiWord) and uninstalls.
param($setup, $hostFolder, $out)
$cases = @(
  @{ name = "O'Brien & Sons (1)" },
  @{ name = "José Ñandú #1" },
  @{ name = '山田 太郎' },
  @{ name = 'Seratus Persen'; sub = "Pak's & 100% %TEMP% x%20y #2 (é)" },       # Windows gives no folder of its own to an account with a %, so here with /D=
  @{ name = 'Jalur Panjang'; sub = ('folder in folder\' * 20).Substring(0, 160).TrimEnd('\', ' ') })
$n = 0; $bad = 0
foreach ($c in $cases) {
  $n++; $there = "C:\runtut-folder-$n"; New-Item -ItemType Directory $there | Out-Null
  Copy-Item $setup $there/Setup.exe; Copy-Item "$PSScriptRoot/folder-user.ps1" $there; Copy-Item -Recurse $hostFolder $there/host
  [IO.File]::WriteAllText("$there/case.txt", "$($c.name)`n$($c.sub)")
  $secret = ConvertTo-SecureString ('Rt-' + [guid]::NewGuid().ToString('N').Substring(0, 12) + '!') -AsPlainText -Force
  New-LocalUser $c.name -Password $secret | Add-LocalGroupMember -Group Users
  $acl = Get-Acl $there; $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new((Get-LocalUser $c.name).SID, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow')); Set-Acl $there $acl
  Start-Process powershell.exe "-NoProfile -ExecutionPolicy Bypass -File folder-user.ps1" -WorkingDirectory $there -Credential ([PSCredential]::new($c.name, $secret)) -LoadUserProfile
  for ($i = 0; $i -lt 240 -and -not (Test-Path $there/done.txt); $i++) { Start-Sleep 1 }
  $r = (Get-Content $there/result.txt -Raw -Encoding utf8) ?? ''
  "===== $($c.name)"; $r
  $ok = (Test-Path $there/done.txt) -and $r -notmatch 'FAILED|Exception' -and $r -match 'all right' -and [regex]::Matches($r, 'it is Runtut\.Pane').Count -eq 2 -and $r -match 'nothing left'
  if (-not $ok) { $bad++ }
  "===== $($c.name): $($ok ? 'PASSED' : 'NOT PASSED')"
  if (Test-Path $there/out/panel.png) { New-Item -ItemType Directory -Force $out | Out-Null; Copy-Item $there/out/panel.png "$out/folder-$n.png" }
}
exit $bad
