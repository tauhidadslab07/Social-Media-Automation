Set objShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
action = WScript.Arguments(0)
slot = WScript.Arguments(1)
workDir = "c:\Users\HP\Documents\antigravity\optimistic-brahmagupta"
logDir = workDir & "\logs"
If Not fso.FolderExists(logDir) Then fso.CreateFolder(logDir)
logFile = logDir & "\" & slot & "_" & action & ".log"
cmd = "cmd.exe /c cd /d """ & workDir & """ && ""C:\Program Files\nodejs\node.exe"" slot_automation.js " & action & " " & slot & " >> """ & logFile & """ 2>&1"
objShell.Run cmd, 0, True
