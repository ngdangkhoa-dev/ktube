; Ktube Windows installer (Inno Setup 6). Build the exe first:
;   cargo build --release
; Then compile this script with Inno Setup Compiler (ISCC.exe ktube.iss).
; The installer is per-user, no admin rights, unsigned unless you sign it.
#define AppName "Ktube"
#define AppVersion "0.2.0"
#define AppPublisher "K-tech"
#define AppExe "ktube.exe"

[Setup]
AppId={{7B4D2E62-6C51-4D2A-9E31-4B5455424501}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher={#AppPublisher}
DefaultDirName={localappdata}\Programs\Ktube
DefaultGroupName=Ktube
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=dist
OutputBaseFilename=Ktube-Setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayIcon={app}\{#AppExe}

[Files]
Source: "..\..\target\release\ktube.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\..\assets\logo.svg"; DestDir: "{app}\assets"; Flags: ignoreversion

[Dirs]
Name: "{app}\data"

[Icons]
Name: "{group}\Ktube"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"
Name: "{autodesktop}\Ktube"; Filename: "{app}\{#AppExe}"; WorkingDir: "{app}"; Tasks: desktopicon

[Tasks]
Name: "desktopicon"; Description: "Tạo biểu tượng Ktube trên Desktop"; GroupDescription: "Tuỳ chọn:"

[Run]
Filename: "{app}\{#AppExe}"; Description: "Mở Ktube"; Flags: nowait postinstall skipifsilent
