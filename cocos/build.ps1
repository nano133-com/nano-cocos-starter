# Builds a Cocos Creator 3 project for the web, with no editor window.
#
#   powershell -ExecutionPolicy Bypass -File build.ps1 -Creator "C:\CocosCreator\CocosCreator.exe" -Project "C:\My Game"
#
# The settings are the project's build-web.json. The engine's words go to build.log in the project.
# It prints one line that starts with WEBBUILD. Exit code 0: a good build. 1: not.
# A path may have a space in it: put it in quotation marks, with no "\" at its end.
#
# With -Check it makes no build: it checks the types of the project's scripts, in a second or two.
#
#   powershell -ExecutionPolicy Bypass -File build.ps1 -Check -Creator "C:\CocosCreator\CocosCreator.exe" -Project "C:\My Game"
#
# It runs the editor's own TypeScript with Node.js on the scripts under assets, with the project's tsconfig.json, and
# prints each fault as a line with "error TS", then WEBBUILD check=ok (exit code 0) or WEBBUILD check=Failed (exit
# code 1). The project needs one build before the first check: the editor writes temp\tsconfig.cocos.json, which the
# project's tsconfig.json extends. While it runs, the file tsconfig.nano-check.json is in the project's top folder.
param(
  [string]$Creator = 'C:\CocosCreator\CocosCreator.exe',
  [string]$Project = (Get-Location).Path,
  [switch]$Check
)
$what = if ($Check) { 'check' } else { 'result' }
function Stop-Build([string]$reason) {
  "WEBBUILD $what=Failed reason=$reason"
  exit 1
}
# A "\" or a quotation mark at the end of a path would break the command's line.
$Creator = $Creator.Trim('"')
$Project = $Project.Trim('"').TrimEnd('\', '/')
if (-not (Test-Path -LiteralPath $Creator -PathType Leaf)) { Stop-Build "no editor at $Creator (give the place of CocosCreator.exe with -Creator)" }
if (-not (Test-Path -LiteralPath (Join-Path $Project 'assets') -PathType Container)) { Stop-Build "no Cocos Creator project at $Project (it has no assets folder; give the project's folder with -Project)" }
$Project = (Resolve-Path -LiteralPath $Project).Path.TrimEnd('\')
if ($Check) {
  $tsc = Join-Path (Split-Path -Parent $Creator) 'resources\app.asar.unpacked\node_modules\typescript\bin\tsc'
  if (-not (Test-Path -LiteralPath $tsc -PathType Leaf)) { Stop-Build "no TypeScript in the editor at $tsc" }
  if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Stop-Build 'no Node.js on this computer (the check runs the editor''s TypeScript with node)' }
  if (-not (Test-Path -LiteralPath (Join-Path $Project 'tsconfig.json') -PathType Leaf)) { Stop-Build "no tsconfig.json in $Project" }
  if (-not (Test-Path -LiteralPath (Join-Path $Project 'temp\tsconfig.cocos.json') -PathType Leaf)) { Stop-Build "no temp\tsconfig.cocos.json in $Project (the editor writes it: make one build first)" }
  $clock = [Diagnostics.Stopwatch]::StartNew()
  # The project's own settings, for the scripts under assets only: the project's tsconfig.json lists no files, so
  # alone it would take every .ts file of the project, the web folder's too. The file must be in the top folder: the
  # editor's settings name their type files from there.
  $only = Join-Path $Project 'tsconfig.nano-check.json'
  [IO.File]::WriteAllText($only, '{ "extends": "./tsconfig.json", "include": ["assets/**/*"] }')
  try {
    # --skipLibCheck: the engine's own declaration files have faults that are not the game's.
    $said = @(& node $tsc -p $only --noEmit --skipLibCheck 2>&1 | ForEach-Object { "$_" })
    $code = $LASTEXITCODE
  } finally {
    Remove-Item -LiteralPath $only -ErrorAction SilentlyContinue
  }
  $seconds = [int]$clock.Elapsed.TotalSeconds
  if ($code -eq 0) {
    "WEBBUILD check=ok seconds=$seconds"
    exit 0
  }
  $said
  $faults = @($said | Where-Object { $_ -match 'error TS' }).Count
  "WEBBUILD check=Failed faults=$faults seconds=$seconds"
  exit 1
}
$config = Join-Path $Project 'build-web.json'
if (-not (Test-Path -LiteralPath $config -PathType Leaf)) { Stop-Build "no build-web.json in $Project (copy the starter's)" }
$log = Join-Path $Project 'build.log'
$page = Join-Path $Project 'build\web-mobile\index.html'
if (Test-Path -LiteralPath $page) { Remove-Item -LiteralPath $page }
$clock = [Diagnostics.Stopwatch]::StartNew()
# One text for the whole line, with each path inside quotation marks: Start-Process puts no quotation marks round
# the parts of a list, so a path with a space would arrive as two words.
$line = "--project `"$Project`" --build `"configPath=$config;logDest=$log`""
$build = Start-Process -FilePath $Creator -PassThru -ArgumentList $line -RedirectStandardOutput (Join-Path $Project 'build.out') -RedirectStandardError (Join-Path $Project 'build.err')
# Read the handle now: without this line the exit code is empty after the wait.
$handle = $build.Handle
$build.WaitForExit()
$code = $build.ExitCode
$seconds = [int]$clock.Elapsed.TotalSeconds
# Cocos Creator ends a good build with exit code 36, not 0. 32: bad parameters. 34: a build error.
if ($code -eq 36 -and (Test-Path -LiteralPath $page)) {
  "WEBBUILD result=Succeeded exit=36 seconds=$seconds"
  exit 0
}
"WEBBUILD result=Failed exit=$code seconds=$seconds (read $log)"
exit 1
