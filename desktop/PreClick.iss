#define AppVersion "1.3.0"
[Setup]
AppId=PreClickAI.Windows
AppName=PreClick AI
AppVersion={#AppVersion}
AppPublisher=PreClick AI
AppPublisherURL=https://preclickai.github.io/
AppSupportURL=https://github.com/PreClickAI/PreClickAI.github.io
DefaultDirName={localappdata}\Programs\PreClick AI
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
DisableWelcomePage=no
DefaultGroupName=PreClick AI
WizardStyle=modern dynamic
WizardSmallImageFile=..\public\mark-192.png
SetupIconFile=..\build\PreClick.ico
UninstallDisplayIcon={app}\PreClick.exe
UninstallDisplayName=PreClick AI
AppMutex=Local\PreClickAI_Downloads_v1
OutputDir=..\build
OutputBaseFilename=PreClick-Setup
VersionInfoDescription=PreClick AI Setup
VersionInfoProductName=PreClick AI
VersionInfoVersion={#AppVersion}.0
Compression=lzma2
SolidCompression=yes
MinVersion=10.0
AllowNoIcons=yes
ChangesAssociations=no

[Tasks]
Name: "desktopicon"; Description: "Create a desktop shortcut"; Flags: unchecked
Name: "signIn"; Description: "Start minimized when I sign in to Windows"; Flags: unchecked; Check: NoStartupLink

[Files]
Source: "..\build\PreClick.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "Readme.txt"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{userprograms}\PreClick AI"; Filename: "{app}\PreClick.exe"
Name: "{userdesktop}\PreClick AI"; Filename: "{app}\PreClick.exe"; Tasks: desktopicon
Name: "{userstartup}\PreClick AI"; Filename: "{app}\PreClick.exe"; Parameters: "--minimized"; Tasks: signIn; Check: NoStartupLink

[Run]
Filename: "{app}\PreClick.exe"; Description: "Open PreClick AI and check new downloads"; Flags: nowait postinstall skipifsilent

[UninstallDelete]
Type: files; Name: "{localappdata}\PreClick AI\workers-ai.bin"
Type: files; Name: "{localappdata}\PreClick AI\assistant-hotkey.on"

[Code]
function NoStartupLink: Boolean;
begin
  Result := not FileExists(ExpandConstant('{userstartup}\PreClick AI.lnk'));
end;

procedure CurUninstallStepChanged(Step: TUninstallStep);
var
  ShortcutPath: String;
  ShellObj, LinkObj: Variant;
begin
  if Step <> usUninstall then exit;
  ShortcutPath := ExpandConstant('{userstartup}\PreClick AI.lnk');
  if not FileExists(ShortcutPath) then exit;
  try
    ShellObj := CreateOleObject('WScript.Shell');
    LinkObj := ShellObj.CreateShortcut(ShortcutPath);
    if (CompareText(LinkObj.TargetPath, ExpandConstant('{app}\PreClick.exe')) = 0) and
       (LinkObj.Arguments = '--minimized') then DeleteFile(ShortcutPath);
  except
    Log('The shortcut could not be verified and was left alone.');
  end;
end;
