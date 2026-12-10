; PoE2 Flip Desk installer additions (Tauri NSIS hooks).
;
; 1. 1.0.x (the Electron app, with its own NSIS installer) is replaced by 1.1: it is removed quietly before
;    installing. Your data folder (%USERPROFILE%\PoE2 Flip Desk) is never touched; 1.1 reads it on first start.
; 2. 1.0.x's updater starts this installer with "/S --force-run" and expects the app to open afterwards.

; where 1.0.x recorded itself (desktop/installer.nsi in 1.0.x)
!define PFD_OLD_KEY "Software\PoE2FlipDesk"
!define PFD_OLD_UNINST "Software\Microsoft\Windows\CurrentVersion\Uninstall\PoE2FlipDesk"

!macro NSIS_HOOK_PREINSTALL
  ReadRegStr $R1 HKCU "${PFD_OLD_KEY}" "InstallDir"
  ${If} $R1 == ""
    ReadRegStr $R1 HKCU "${PFD_OLD_UNINST}" "InstallLocation"
  ${EndIf}
  ${If} $R1 != ""
  ${AndIf} ${FileExists} "$R1\Uninstall PoE2 Flip Desk.exe"
    DetailPrint "Removing PoE2 Flip Desk 1.0 (your data stays)…"
    ; 1.0.x closes itself right after starting this installer: give it a moment, then close it if needed
    Sleep 1500
    !insertmacro CheckIfAppIsRunning "$R1\PoE2 Flip Desk.exe" "PoE2 Flip Desk"
    ; 1.0.x's own uninstaller, run in place (_?=) so this installer can wait for it
    ExecWait '"$R1\Uninstall PoE2 Flip Desk.exe" /S _?=$R1' $R3
    Delete "$R1\Uninstall PoE2 Flip Desk.exe"
    RMDir /r "$R1"
    DeleteRegKey HKCU "${PFD_OLD_UNINST}"
    DeleteRegKey HKCU "${PFD_OLD_KEY}"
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
