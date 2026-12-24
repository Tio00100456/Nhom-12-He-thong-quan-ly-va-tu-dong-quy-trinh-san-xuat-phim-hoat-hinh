# AI Animation Studio — Virtual Agent Office
# Run this script from PowerShell to start both Backend (FastAPI :8000) and Frontend (Next.js :3000)

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
Write-Host "Starting AI Animation Studio Backend on http://127.0.0.1:8000 ..." -ForegroundColor Amber
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\backend'; & '.\.venv\Scripts\python.exe' -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload"

Write-Host "Starting AI Animation Studio Frontend on http://127.0.0.1:3000 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$Root\frontend'; npm.cmd run dev"

Write-Host "Studio launched! Open http://127.0.0.1:3000 in your browser." -ForegroundColor Green
