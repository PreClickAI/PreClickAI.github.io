#define AppVersion "1.4.0"
[Setup]
; Preserve the installer identity, lock and per-user settings when upgrading.
AppId=PreClickAI.Windows
AppName=VexScan
AppVersion={#AppVersion}
AppPublisher=VexScan
AppPublisherURL=https://vexscan.github.io/
AppSupportURL=https://vexscan.github.io/downloads/
DefaultDirName={localappdata}\Programs\VexScan
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
DisableWelcomePage=no
DefaultGroupName=VexScan
WizardStyle=modern dynamic
WizardSmallImageFile=..\public\mark-192.png
SetupIconFile=..\build\VexScan.ico
UninstallDisplayIcon={app}\VexScan.exe
UninstallDisplayName=VexScan
AppMutex=Local\PreClickAI_Downloads_v1
OutputDir=..\build
OutputBaseFilename=VexScan-Setup
VersionInfoDescription=VexScan Setup
VersionInfoProductName=VexScan
VersionInfoVersion={#AppVersion}.0
Compression=lzma2
SolidCompression=yes
MinVersion=10.0
AllowNoIcons=yes
UsePreviousTasks=no
ChangesAssociations=no

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
Name: "signIn"; Description: "Start minimized when I sign in to Windows"; Flags: unchecked; Check: NoStartupLink

[Files]
Source: "..\build\VexScan.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "Readme.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\VexScan"; Filename: "{app}\VexScan.exe"
Name: "{userdesktop}\VexScan"; Filename: "{app}\VexScan.exe"; Tasks: desktopicon
Name: "{userstartup}\VexScan"; Filename: "{app}\VexScan.exe"; Parameters: "--minimized"; Tasks: signIn; Check: NoStartupLink

[Run]
Filename: "{app}\VexScan.exe"; Description: "Open VexScan and check new downloads"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: files; Name: "{localappdata}\PreClick AI\workers-ai.bin"
Type: files; Name: "{localappdata}\PreClick AI\assistant-hotkey.on"

[Code]
function NoStartupLink: Boolean;
begin
  Result := not FileExists(ExpandConstant('{userstartup}\VexScan.lnk')) and
    not FileExists(ExpandConstant('{userstartup}\PreClick AI.lnk'));
end;

{ Only migrate shortcuts belonging to this installation. Never enable startup
  for someone who didn't already have a minimized shortcut. }
procedure UpgradeShortcut(Folder, Args: String);
var
  OldPath, NewPath, Target: String;
  ShellObj, OldLink, NewLink: Variant;
begin
  OldPath := ExpandConstant(Folder + '\PreClick AI.lnk');
  if not FileExists(OldPath) then exit;
  NewPath := ExpandConstant(Folder + '\VexScan.lnk');
  Target := ExpandConstant('{app}\VexScan.exe');
  try
    ShellObj := CreateOleObject('WScript.Shell');
    OldLink := ShellObj.CreateShortcut(OldPath);
    if (CompareText(OldLink.TargetPath, ExpandConstant('{app}\PreClick.exe')) <> 0)
      or (OldLink.Arguments <> Args) then exit;
    NewLink := ShellObj.CreateShortcut(NewPath);
    if not FileExists(NewPath) then begin
      NewLink.TargetPath := Target;
      NewLink.Arguments := Args;
      NewLink.WorkingDirectory := ExpandConstant('{app}');
      NewLink.Save;
    end;
    if FileExists(NewPath) and (CompareText(NewLink.TargetPath, Target) = 0)
      and (NewLink.Arguments = Args) then DeleteFile(OldPath);
  except
    Log('Old shortcut left unchanged because it could not be migrated.');
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
begin
  if (CurStep = ssPostInstall) and FileExists(ExpandConstant('{app}\PreClick.exe')) then begin
    UpgradeShortcut('{userprograms}', '');
    UpgradeShortcut('{userdesktop}', '');
    UpgradeShortcut('{userstartup}', '--minimized');
  end;
end;

procedure RemoveOwnedShortcut(Folder, Args: String);
var
  ShortcutPath: String;
  ShellObj, LinkObj: Variant;
begin
  ShortcutPath := ExpandConstant(Folder + '\VexScan.lnk');
  if not FileExists(ShortcutPath) then exit;
  try
    ShellObj := CreateOleObject('WScript.Shell');
    LinkObj := ShellObj.CreateShortcut(ShortcutPath);
    if (CompareText(LinkObj.TargetPath, ExpandConstant('{app}\VexScan.exe')) = 0) and
       (LinkObj.Arguments = Args) then DeleteFile(ShortcutPath);
  except
    Log('The shortcut could not be verified and was left alone.');
  end;
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
begin
  if Step <> usUninstall then exit;
  RemoveOwnedShortcut('{userstartup}', '--minimized');
  RemoveOwnedShortcut('{userdesktop}', '');
  RemoveOwnedShortcut('{userprograms}', '');
end;
