Set fso = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

currentFolder = fso.GetParentFolderName(WScript.ScriptFullName)
batPath = currentFolder & "\start-wallpaper.bat"

shell.Run Chr(34) & batPath & Chr(34), 0, False