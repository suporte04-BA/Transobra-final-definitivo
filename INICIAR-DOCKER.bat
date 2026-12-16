@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title TransObra - Iniciar via Docker

echo ============================================
echo  TRANSOBRA - INICIAR VIA DOCKER
echo ============================================
echo.

REM ---------- 1. Docker instalado? ----------
where docker >nul 2>nul
if errorlevel 1 (
  echo [ERRO] Docker nao encontrado.
  echo Instale o Docker Desktop: https://www.docker.com/products/docker-desktop/
  echo Depois feche e abra este arquivo novamente.
  pause
  exit /b 1
)

docker info >nul 2>nul
if errorlevel 1 (
  echo [ERRO] O Docker esta instalado, mas o servico nao esta rodando.
  echo Inicie o Docker Desktop e tente novamente.
  pause
  exit /b 1
)
echo [1/4] Docker OK
docker compose version >nul 2>nul
if errorlevel 1 (set "DC=docker-compose") else (set "DC=docker compose")
echo       usando: !DC!

REM ---------- 2. Carregar imagem pre-construida (se houver) ----------
set "TAR="
for %%F in (docker\*.tar docker\*.tar.gz) do (
  if exist "%%F" set "TAR=%%F"
)
if defined TAR (
  echo [2/4] Carregando imagem: !TAR!
  docker load -i "!TAR!"
  if errorlevel 1 (
    echo       AVISO: falha ao carregar a imagem; sera construido do codigo-fonte.
  ) else (
    echo       Imagem carregada OK
  )
) else (
  echo [2/4] Nenhuma imagem pre-construida na pasta docker\
  echo       sera construida a partir do codigo-fonte (pode demorar alguns minutos).
)

REM ---------- 3. Subir ----------
echo [3/4] Subindo o container...
!DC! -f docker-compose.yml up -d
if errorlevel 1 (
  echo.
  echo [FALHA] O container nao subiu. Detalhes:
  !DC! -f docker-compose.yml logs --tail=30
  pause
  exit /b 1
)

echo       containers:
!DC! -f docker-compose.yml ps

REM ---------- 4. URL de acesso ----------
echo [4/4] Descobrindo o endereco de rede...
if "%PORT%"=="" set "PORT=2999"
set "IP=localhost"
for /f "delims=" %%I in ('powershell -NoProfile -Command "(Get-NetIPAddress -AddressFamily IPv4 ^| Where-Object {^$_.IPAddress -notlike '127.*'} ^| Select-Object -First 1 -ExpandProperty IPAddress)" 2^>nul') do set "IP=%%I"

echo.
echo ============================================
echo  PRONTO - TRANSOBRA ATIVO VIA DOCKER
echo ============================================
echo  Nesta maquina:  http://localhost:%PORT%
echo  Outro PC (LAN): http://!IP!:%PORT%
echo  Teste:          http://localhost:%PORT%/__local/health
echo.
echo  Ver logs:      !DC! -f docker-compose.yml logs -f
echo  Parar:         !DC! -f docker-compose.yml down
echo ============================================
echo.

timeout /t 3 >nul
start "" "http://localhost:%PORT%"
pause
exit /b 0
