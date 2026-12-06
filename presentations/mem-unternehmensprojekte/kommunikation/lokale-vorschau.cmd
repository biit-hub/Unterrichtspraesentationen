@echo off
pushd "%~dp0..\..\.." || exit /b 1
node "%~dp0lokale-vorschau.mjs"
if errorlevel 1 pause
popd
