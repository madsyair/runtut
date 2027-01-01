; Installer for the current user; needs no administrator.
Unicode true
!include MUI2.nsh
!include LogicLib.nsh
!define NAME "Runtut"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Runtut"
Name "${NAME}"
OutFile "..\dist\Runtut-Word-${VERSION}-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\Runtut"
RequestExecutionLevel user
SetCompressor /SOLID lzma
SetCompressorDictSize 32
VIProductVersion ${VERSION}.0
VIAddVersionKey ProductName "${NAME}"
VIAddVersionKey FileDescription "${NAME} setup"
VIAddVersionKey FileVersion "${VERSION}"
VIAddVersionKey LegalCopyright "(c) 2026 Achmad Syahrul Choir, MIT licence"
!define MUI_ICON icon.ico
!define MUI_UNICON icon.ico
!define MUI_WELCOMEPAGE_TEXT "$(Welcome)"
!define MUI_FINISHPAGE_TEXT "$(Finish)"
!define MUI_FINISHPAGE_RUN "$INSTDIR\Runtut.exe"
!define MUI_FINISHPAGE_RUN_TEXT "$(RunWord)"
!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE English
!insertmacro MUI_LANGUAGE Indonesian

LangString Welcome ${LANG_ENGLISH} "This adds the Runtut tab, with a checker for academic English, to Word 2019 and Microsoft 365 for your Windows account. No administrator rights are needed, and your documents are sent nowhere.$\r$\n$\r$\nClose Word first."
LangString Welcome ${LANG_INDONESIAN} "Program ini menambahkan tab Runtut, pemeriksa bahasa Inggris akademik, ke Word 2019 dan Microsoft 365 untuk akun Windows Anda. Hak administrator tidak diperlukan, dan naskah Anda tidak dikirim ke mana pun.$\r$\n$\r$\nTutup Word lebih dahulu."
LangString Finish ${LANG_ENGLISH} "Open Word and choose the Runtut tab, beside Review."
LangString Finish ${LANG_INDONESIAN} "Buka Word dan pilih tab Runtut, di sebelah Review (Tinjau)."
LangString RunWord ${LANG_ENGLISH} "Open Word now"
LangString RunWord ${LANG_INDONESIAN} "Buka Word sekarang"
LangString Main ${LANG_ENGLISH} "Runtut for Word"
LangString Main ${LANG_INDONESIAN} "Runtut untuk Word"
LangString Runtime ${LANG_ENGLISH} "Runtut is installed, but its pane needs the free Microsoft Edge WebView2 Runtime. Open Microsoft's download page?"
LangString Runtime ${LANG_INDONESIAN} "Runtut sudah terpasang, tetapi panelnya membutuhkan Microsoft Edge WebView2 Runtime yang gratis. Buka halaman unduhan Microsoft?"
LangString Failed ${LANG_ENGLISH} "The registration failed. Details are in error.log in the installation folder."
LangString Failed ${LANG_INDONESIAN} "Pendaftaran gagal. Rinciannya ada di error.log di folder pemasangan."

Function .onInit
  !insertmacro MUI_LANGDLL_DISPLAY
FunctionEnd

Section "$(Main)" SecMain
  SectionIn RO
  ; Word closed, also one in the background, and the right Windows account?  Runtut.exe asks (register/Activation.cs).
  ${IfNot} ${Silent}
    InitPluginsDir
    SetOutPath "$PLUGINSDIR"
    File "..\register\bin\Release\net48\Runtut.exe"
    File "..\register\bin\Release\net48\Runtut.exe.config"
    ExecWait '"$PLUGINSDIR\Runtut.exe" /ready 5' $0
    ${If} $0 = 1
      Abort
    ${EndIf}
  ${EndIf}
  SetOutPath "$INSTDIR"
  File "..\register\bin\Release\net48\Runtut.exe"
  File "..\register\bin\Release\net48\Runtut.exe.config"
  File "..\addin\bin\Release\net48\Runtut.AddIn.dll"
  File "..\addin\bin\Release\net48\Microsoft.Web.WebView2.Core.dll"
  File "..\addin\bin\Release\net48\Microsoft.Web.WebView2.WinForms.dll"
  File /oname=WebView2-LICENSE.txt "..\addin\WebView2-LICENSE.txt"
  SetOutPath "$INSTDIR\runtimes"
  File /r "..\addin\bin\Release\net48\runtimes\*.*"
  SetOutPath "$INSTDIR"
  File icon.ico
  File /oname=LICENSE.txt "..\..\LICENSE"
  File /oname=THIRD-PARTY.txt "..\..\THIRD-PARTY.md"
  RMDir /r "$INSTDIR\web"
  SetOutPath "$INSTDIR\web"
  File /r "..\web\*.*"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "${KEY}" DisplayName "${NAME}"
  WriteRegStr HKCU "${KEY}" DisplayVersion "${VERSION}"
  WriteRegStr HKCU "${KEY}" Publisher "Achmad Syahrul Choir"
  WriteRegStr HKCU "${KEY}" DisplayIcon "$INSTDIR\icon.ico"
  WriteRegStr HKCU "${KEY}" UninstallString '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" NoModify 1
  WriteRegDWORD HKCU "${KEY}" NoRepair 1
SectionEnd

Section -Register
  SetOutPath "$INSTDIR"
  ExecWait '"$INSTDIR\Runtut.exe" /install' $0
  ${If} $0 = 3
    MessageBox MB_YESNO|MB_ICONINFORMATION "$(Runtime)" /SD IDNO IDNO done
    ExecShell open "https://go.microsoft.com/fwlink/p/?LinkId=2124703"
  ${ElseIf} $0 <> 0
    MessageBox MB_OK|MB_ICONSTOP "$(Failed)" /SD IDOK
    SetErrorLevel 1
    Abort
  ${EndIf}
  done:
SectionEnd

Section Uninstall
  ; an open Word holds on to these files
  ${If} ${Silent}
    ExecWait '"$INSTDIR\Runtut.exe" /open' $0
  ${Else}
    ExecWait '"$INSTDIR\Runtut.exe" /close' $0
  ${EndIf}
  ${If} $0 = 1
    SetErrorLevel 1
    Abort
  ${EndIf}
  ExecWait '"$INSTDIR\Runtut.exe" /uninstall'
  Sleep 500
  RMDir /r "$INSTDIR\web"
  Delete "$INSTDIR\Runtut.exe"
  Delete "$INSTDIR\Runtut.exe.config"
  Delete "$INSTDIR\Runtut.AddIn.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.Core.dll"
  Delete "$INSTDIR\Microsoft.Web.WebView2.WinForms.dll"
  Delete "$INSTDIR\WebView2-LICENSE.txt"
  RMDir /r "$INSTDIR\runtimes"
  ; the browser of the pane ends some seconds after Word
  StrCpy $1 0
  ${Do}
    RMDir /r "$LOCALAPPDATA\Runtut"
    ${IfNot} ${FileExists} "$LOCALAPPDATA\Runtut\*.*"
      ${ExitDo}
    ${EndIf}
    Sleep 500
    IntOp $1 $1 + 1
  ${LoopUntil} $1 = 20
  Delete "$INSTDIR\icon.ico"
  Delete "$INSTDIR\LICENSE.txt"
  Delete "$INSTDIR\THIRD-PARTY.txt"
  Delete "$INSTDIR\error.log"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "Software\Runtut"
SectionEnd
