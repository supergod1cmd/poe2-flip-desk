; PoE2 Flip Desk installer additions (Tauri NSIS hooks).
;
; 1. 1.0.x (the Electron app) is replaced by 1.1: its installer is removed quietly before installing.
;    Your data folder (%USERPROFILE%\PoE2 Flip Desk) is never touched; 1.1 reads it on first start.
; 2. 1.0.x's updater starts this installer with "/S --force-run" and expects the app to open afterwards.

; electron-builder's uninstall key for appId com.codog.poe2flipdesk (UUID v5 of the appId)
!define PFD_OLD_GUID "6e172681-4d8f-5f4a-8d92-a5056b09d68e"

!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R1 HKCU "Software\${PFD_OLD_GUID}" "InstallLocation"
  ${If} $R1 == ""
    ReadRegStr $R2 HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PFD_OLD_GUID}" "UninstallString"
    ${If} $R2 != ""
      StrCpy $R1 "$LOCALAPPDATA\Programs\PoE2 Flip Desk"
    ${EndIf}
  ${EndIf}
  ${If} $R1 != ""
  ${AndIf} ${FileExists} "$R1\Uninstall PoE2 Flip Desk.exe"
    DetailPrint "Removing PoE2 Flip Desk 1.0 (your data stays)…"
    ; 1.0.x closes itself right after starting this installer: give it a moment, then close it if needed
    Sleep 1500
    !insertmacro CheckIfAppIsRunning "$R1\PoE2 Flip Desk.exe" "PoE2 Flip Desk"
    CopyFiles /SILENT "$R1\Uninstall PoE2 Flip Desk.exe" "$PLUGINSDIR\pfd-old-uninstall.exe"
    ExecWait '"$PLUGINSDIR\pfd-old-uninstall.exe" /S /currentuser /KEEP_APP_DATA _?=$R1' $R3
    Delete "$R1\Uninstall PoE2 Flip Desk.exe"
    RMDir "$R1"
    DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PFD_OLD_GUID}"
    DeleteRegKey HKCU "Software\${PFD_OLD_GUID}"
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ; 1.0.x's updater asks for the app to be opened after a quiet install
  ClearErrors
  ${GetOptions} $CMDLINE "--force-run" $R4
  ${IfNot} ${Errors}
    nsis_tauri_utils::RunAsUser "$INSTDIR\${MAINBINARYNAME}.exe" ""
  ${EndIf}
!macroend
