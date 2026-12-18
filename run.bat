@echo off
rem Usage: double-click, or "run.bat start" / "run.bat dev" / "run.bat demo"
chcp 65001 >nul
setlocal
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
  echo [오류] Node.js가 없습니다. https://nodejs.org 에서 22 이상을 설치한 뒤 다시 실행하세요.
  goto fail
)
where uv >nul 2>nul
if errorlevel 1 (
  echo [오류] uv가 없습니다. https://docs.astral.sh/uv/ 를 보고 설치한 뒤 다시 실행하세요.
  goto fail
)

set "MODE=%~1"
if defined MODE goto chosen
echo.
echo   골목 외야석
echo.
echo   1. 실행       화면을 빌드해 서버 하나로 띄웁니다
echo   2. 개발 모드  코드를 저장하면 화면이 바로 바뀝니다
echo   3. 화면 데모  서버 없이 임시 자료로 예약부터 리포트까지 봅니다
echo.
choice /c 123 /n /m "번호를 누르세요: "
if errorlevel 3 (set "MODE=demo") else if errorlevel 2 (set "MODE=dev") else (set "MODE=start")

:chosen
if /i "%MODE%"=="demo" goto demo
netstat -ano | findstr /r /c:":8000 .*LISTENING" >nul
if not errorlevel 1 (
  echo [오류] 8000번 포트를 이미 쓰고 있습니다. 먼저 켜 둔 서버를 끄고 다시 실행하세요.
  goto fail
)

echo.
echo 패키지를 확인합니다. 처음에는 몇 분 걸릴 수 있습니다.
call npm run setup
if errorlevel 1 goto fail

if /i "%MODE%"=="dev" goto dev

call :open http://localhost:8000
echo.
echo http://localhost:8000 에서 열립니다. 끄려면 Ctrl+C를 누르세요.
call npm start
if errorlevel 1 goto fail
exit /b 0

:demo
netstat -ano | findstr /r /c:":5174 .*LISTENING" >nul
if not errorlevel 1 (
  echo 화면 데모가 이미 켜져 있습니다. http://localhost:5174/demo 를 엽니다.
  if not defined NO_BROWSER start "" http://localhost:5174/demo
  exit /b 0
)
echo.
echo 패키지를 확인합니다. 처음에는 몇 분 걸릴 수 있습니다.
call npm --prefix frontend install
if errorlevel 1 goto fail
echo.
echo http://localhost:5174/demo 에서 열립니다. 끄려면 Ctrl+C를 누르세요.
call npm --prefix frontend run dev:mock
if errorlevel 1 goto fail
exit /b 0

:dev
start "golmok-backend" cmd /k npm run dev:backend
echo.
echo 서버가 켜지기를 기다립니다.
call :wait http://127.0.0.1:8000/api/health
if errorlevel 1 (
  echo [오류] 서버가 켜지지 않았습니다. golmok-backend 창의 내용을 확인하세요.
  goto fail
)
start "golmok-frontend" cmd /k npm run dev:frontend
call :open http://localhost:5173
echo.
echo 창 두 개가 열렸습니다. http://localhost:5173 에서 봅니다. 끄려면 두 창을 닫으세요.
exit /b 0

rem Wait until the URL responds, up to about a minute.
:wait
powershell -NoProfile -Command "for ($i = 0; $i -lt 120; $i++) { try { Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 %1 | Out-Null; exit 0 } catch { Start-Sleep -Milliseconds 500 } }; exit 1"
exit /b %errorlevel%

rem Open the browser once the page responds. Set NO_BROWSER=1 to skip.
:open
if defined NO_BROWSER exit /b 0
start "" /min powershell -NoProfile -Command "for ($i = 0; $i -lt 90; $i++) { try { Invoke-WebRequest -UseBasicParsing %1 | Out-Null; Start-Process %1; break } catch { Start-Sleep 1 } }"
exit /b 0

:fail
echo.
echo 실행하지 못했습니다. 위의 내용을 확인하세요.
if not defined NO_BROWSER pause
exit /b 1
