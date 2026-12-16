@echo off
setlocal EnableExtensions
cd /d "%~dp0"
title TransObra - Iniciar tudo

echo ============================================
echo  TRANSOBRA - INICIALIZACAO COMPLETA
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Node.js 20 ou superior nao encontrado no PATH.
  echo Instale em https://nodejs.org e execute este .bat novamente.
  pause
  exit /b 1
)

echo [1/5] Dependencias...
if not exist "node_modules" (
  call npm ci
  if errorlevel 1 goto falha
) else echo      OK - node_modules ja existe

echo [2/5] Configuracao...
if not exist ".env" (
  copy /Y ".env.example" ".env" >nul
  echo      .env criado a partir do exemplo
) else echo      .env ja existe

echo [3/5] Evolution API - opcional...
if exist "evolution-api\.env" (
  where docker >nul 2>nul
  if not errorlevel 1 (
    pushd evolution-api
    docker compose version >nul 2>nul
    if not errorlevel 1 (
      docker compose up -d
    ) else (
      docker-compose up -d
    )
    popd
    echo      Evolution API iniciada
  ) else echo      AVISO - Docker nao encontrado; Evolution nao iniciada
) else echo      AVISO - evolution-api\.env ausente; copie .env.example e preencha

echo [4/5] Tunel ngrok - opcional...
where ngrok >nul 2>nul
if not errorlevel 1 (
  start "TransObra ngrok" cmd /c "ngrok http http://localhost:8080"
  echo      ngrok iniciado
) else echo      AVISO - ngrok nao encontrado no PATH; tunel nao iniciado

echo [5/5] Aplicacao web em http://localhost:2999 ...
if not exist "dist\index.html" (
  call npm run build
  if errorlevel 1 goto falha
)
start "TransObra Web" cmd /c "set PORT=2999&& npm run serve"
timeout /t 6 >nul
start "" "http://localhost:2999"

echo.
echo ============================================
echo  PRONTO - TRANSOBRA ATIVO
echo ============================================
echo  Web:     http://localhost:2999
echo  LAN:     http://192.168.0.94:2999
echo  API:     http://localhost:2999/api/health
echo  Teste:   npm run test:smoke
echo  Parar:   feche a janela "TransObra Web"
echo ============================================
echo.
pause
exit /b 0

:falha
echo.
echo [FALHA] Corrija os erros acima e tente novamente.
pause
exit /b 1
