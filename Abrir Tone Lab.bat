@echo off
title Tone Lab
cd /d "%~dp0"

rem Se ja estiver aberto, so mostra no navegador.
curl -s -o nul http://localhost:5317/ && (
  start "" http://localhost:5317/
  exit /b 0
)

where npm >nul 2>nul
if errorlevel 1 (
  echo O Node.js nao foi encontrado. Instale em https://nodejs.org e tente de novo.
  pause
  exit /b 1
)

if not exist "node_modules\.bin\vite.cmd" (
  echo Primeira vez: instalando as dependencias. Isso precisa de internet.
  call npm install
  if errorlevel 1 (
    echo A instalacao falhou. Veja a mensagem acima.
    pause
    exit /b 1
  )
)

echo.
echo Tone Lab em http://localhost:5317
echo Deixe esta janela aberta enquanto usa. Feche para encerrar.
echo.
call npm run dev -- --open
echo.
echo O Tone Lab foi encerrado.
pause
