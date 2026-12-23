; Builds the Windows installer from a finished release build. See the README.
Unicode true
!include "MUI2.nsh"

!define NAME "Notes Studio"
!define VERSION "0.1.0"
; makensis works from the folder this script is in.
!define ROOT ".."
!define RELEASE "${ROOT}\apps\desktop\src-tauri\target\release"
!define WHISPER "${ROOT}\vendor\whisper"
!define UNINSTALL "Software\Microsoft\Windows\CurrentVersion\Uninstall\${NAME}"

Name "${NAME}"
OutFile "${RELEASE}\Notes-Studio-${VERSION}-setup.exe"
; Installed for one person, so no administrator rights are needed.
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\${NAME}"
SetCompressor /SOLID lzma

!define MUI_ICON "${ROOT}\apps\desktop\src-tauri\icons\icon.ico"
!define MUI_FINISHPAGE_RUN "$INSTDIR\notes-studio.exe"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section
  SetOutPath "$INSTDIR"
  File "${RELEASE}\notes-studio.exe"
  File "${RELEASE}\ffmpeg.exe"

  SetOutPath "$INSTDIR\whisper"
  File "${WHISPER}\ggml-base.bin"
  SetOutPath "$INSTDIR\whisper\bin\Release"
  File "${WHISPER}\bin\Release\whisper-cli.exe"
  File "${WHISPER}\bin\Release\*.dll"
  ; The Visual C++ runtime, which whisper needs and a fresh computer may not have.
  ; "Sysnative" is the 64-bit System32 as seen by makensis, which is a 32-bit program.
  File "$%SystemRoot%\Sysnative\msvcp140.dll"
  File "$%SystemRoot%\Sysnative\vcruntime140.dll"
  File "$%SystemRoot%\Sysnative\vcruntime140_1.dll"
  File "$%SystemRoot%\Sysnative\vcomp140.dll"

  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\uninstall.exe"
  CreateShortcut "$SMPROGRAMS\${NAME}.lnk" "$INSTDIR\notes-studio.exe"
  CreateShortcut "$DESKTOP\${NAME}.lnk" "$INSTDIR\notes-studio.exe"
  WriteRegStr HKCU "${UNINSTALL}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${UNINSTALL}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${UNINSTALL}" "DisplayIcon" "$INSTDIR\notes-studio.exe"
  WriteRegStr HKCU "${UNINSTALL}" "UninstallString" '"$INSTDIR\uninstall.exe"'
SectionEnd

Section "Uninstall"
  Delete "$INSTDIR\notes-studio.exe"
  Delete "$INSTDIR\ffmpeg.exe"
  RMDir /r "$INSTDIR\whisper"
  Delete "$INSTDIR\uninstall.exe"
  RMDir "$INSTDIR"
  Delete "$SMPROGRAMS\${NAME}.lnk"
  Delete "$DESKTOP\${NAME}.lnk"
  DeleteRegKey HKCU "${UNINSTALL}"
SectionEnd
