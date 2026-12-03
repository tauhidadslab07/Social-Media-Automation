Set objShell = CreateObject("WScript.Shell")
action = WScript.Arguments(0)
slot = WScript.Arguments(1)
workDir = "c:\Users\HP\Documents\antigravity\optimistic-brahmagupta"
cmd = "cmd.exe /c cd /d """ & workDir & """ && ""C:\Program Files\nodejs\node.exe"" slot_automation.js " & action & " " & slot & " >> """ & workDir & "\scheduler.log"" 2>&1"
objShell.Run cmd, 0, True
