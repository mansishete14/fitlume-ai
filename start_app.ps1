# Launch FitLume AI (FastAPI backend + Vite React frontend)
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting FitLume AI Backend on http://127.0.0.1:8000 ..." -ForegroundColor Magenta
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root'; & '.\.venv\Scripts\uvicorn.exe' app.main:app --app-dir backend --port 8000"

Write-Host "Starting FitLume AI Frontend on http://localhost:5173 ..." -ForegroundColor Cyan
Start-Process powershell -ArgumentList "-NoExit", "-Command", "cd '$root\frontend'; npm run dev"
