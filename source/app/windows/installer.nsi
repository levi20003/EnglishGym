Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"
Name "English Gym"
OutFile "EnglishGym-Setup.exe"
InstallDir "$LOCALAPPDATA\Programs\English Gym"
RequestExecutionLevel user
SetCompressor /SOLID lzma
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\EnglishGym"
!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\EnglishGym.exe"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Hungarian"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "English Gym"
VIAddVersionKey "FileDescription" "English Gym telepítő"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" ""
Section
  SetOutPath "$INSTDIR"
  StrCpy $1 0
  retry:
  ClearErrors
  SetOverwrite try
  File "EnglishGym.exe"
  IfErrors 0 copied
    ; An update started from the app runs silently: give the app's window up to 40 seconds to close, then leave the old version as it was.
    IfSilent 0 askuser
    IntOp $1 $1 + 1
    Sleep 500
    IntCmp $1 80 0 retry 0
    Exec '"$INSTDIR\EnglishGym.exe"'
    Abort
    askuser:
    MessageBox MB_RETRYCANCEL "Zárd be az English Gymet, majd nyomd meg az Ismét gombot." IDRETRY retry
    Abort
  copied:
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  CreateShortcut "$SMPROGRAMS\English Gym.lnk" "$INSTDIR\EnglishGym.exe"
  CreateShortcut "$DESKTOP\English Gym.lnk" "$INSTDIR\EnglishGym.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "English Gym"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\EnglishGym.exe"
  WriteRegStr HKCU "${KEY}" "Publisher" "English Gym"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${GetParameters} $0
  ClearErrors
  ${GetOptions} $0 "/UPDATE" $2
  IfErrors +2
    Exec '"$INSTDIR\EnglishGym.exe"'
SectionEnd
Section "Uninstall"
  Delete "$INSTDIR\EnglishGym.exe"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\English Gym.lnk"
  Delete "$DESKTOP\English Gym.lnk"
  DeleteRegKey HKCU "${KEY}"
  MessageBox MB_YESNO|MB_DEFBUTTON2 "Törlöd a gépen tárolt haladásodat is? Ez nem vonható vissza." /SD IDNO IDNO keep
    RMDir /r "$LOCALAPPDATA\EnglishGym"
  keep:
SectionEnd
