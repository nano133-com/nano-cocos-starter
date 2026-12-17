# Builds a Cocos Creator 3 project for the web, with no editor window.
#
#   powershell -ExecutionPolicy Bypass -File build.ps1 -Creator C:\CocosCreator\CocosCreator.exe -Project C:\MyGame
#
# The settings are the project's build-web.json. The engine's words go to build.log in the project.
# Exit code 0: a good build. 1: not. (Use paths with no space in them.)
param(
  [string]$Creator = 'C:\CocosCreator\CocosCreator.exe',
  [string]$Project = (Get-Location).Path
)
$log = Join-Path $Project 'build.log'
$page = Join-Path $Project 'build\web-mobile\index.html'
if (Test-Path $page) { Remove-Item $page }
$clock = [Diagnostics.Stopwatch]::StartNew()
$build = Start-Process $Creator -PassThru -ArgumentList '--project', $Project, '--build', "`"configPath=$Project\build-web.json;logDest=$log`"" -RedirectStandardOutput "$Project\build.out" -RedirectStandardError "$Project\build.err"
# Read the handle now: without this line the exit code is empty after the wait.
$handle = $build.Handle
$build.WaitForExit()
$code = $build.ExitCode
$seconds = [int]$clock.Elapsed.TotalSeconds
# Cocos Creator ends a good build with exit code 36, not 0. 32: bad parameters. 34: a build error.
if ($code -eq 36 -and (Test-Path $page)) {
  "WEBBUILD result=Succeeded exit=36 seconds=$seconds"
  exit 0
}
"WEBBUILD result=Failed exit=$code seconds=$seconds (read $log)"
exit 1
