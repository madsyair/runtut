# Runs a .cmd of this folder as a normal user:  as-user.ps1 FOLDER SCRIPT   FOLDER holds all it needs; it writes result.txt and done.txt.
# Windows ignores a user's own COM classes for administrators, and Word does not run as one.
param($there, $script, $seconds = 420)
$name = 'Nama Orang' # with a space, as many folders under C:\Users
$password = 'Rt-' + [guid]::NewGuid().ToString('N').Substring(0, 12) + '!'
$secret = ConvertTo-SecureString $password -AsPlainText -Force
if (Get-LocalUser $name -ErrorAction SilentlyContinue) { Set-LocalUser $name -Password $secret }
else { New-LocalUser $name -Password $secret | Add-LocalGroupMember -Group Users }
icacls $there /grant "${name}:(OI)(CI)F" | Out-Null
$h = "C:\Users\$name"; $set = "set USERNAME=$name&& set USERPROFILE=$h&& set APPDATA=$h\AppData\Roaming&& set LOCALAPPDATA=$h\AppData\Local&& set TEMP=$h\AppData\Local\Temp&& set TMP=$h\AppData\Local\Temp"
Start-Process cmd.exe "/c $set&& $script" -WorkingDirectory $there -Credential (New-Object PSCredential $name, $secret) -LoadUserProfile
for ($i = 0; $i -lt $seconds -and -not (Test-Path $there/done.txt); $i++) { Start-Sleep 1 }
Get-Content $there/result.txt
if (-not (Test-Path $there/done.txt)) { 'not finished'; exit 1 }
