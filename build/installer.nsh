; SecTube keeps its data inside its install folder (data\ and links\).
; electron-builder's uninstaller normally deletes the whole folder, and updates run
; the old uninstaller first, which would wipe the user's links and library.
; This replaces that step: remove the program files, keep data\ and links\.
!macro customRemoveFiles
  ClearErrors
  FindFirst $R0 $R1 "$INSTDIR\*"
  sectube_rm_loop:
    StrCmp $R1 "" sectube_rm_done
    StrCmp $R1 "." sectube_rm_next
    StrCmp $R1 ".." sectube_rm_next
    StrCmp $R1 "data" sectube_rm_next
    StrCmp $R1 "links" sectube_rm_next
    IfFileExists "$INSTDIR\$R1\*.*" 0 +3
      RMDir /r "$INSTDIR\$R1"
      Goto sectube_rm_next
    Delete "$INSTDIR\$R1"
  sectube_rm_next:
    FindNext $R0 $R1
    Goto sectube_rm_loop
  sectube_rm_done:
  FindClose $R0
!macroend
