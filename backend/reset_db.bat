@echo off
REM Farm2Home - Database Reset & Seed Script
cd /d "%~dp0"
if exist "venv\Scripts\python.exe" (
    echo Running database reset using project virtual environment...
    "venv\Scripts\python.exe" reset_db.py
) else (
    echo [ERROR] Virtual environment 'venv' not found. Please create it or install dependencies.
    python reset_db.py
)
pause
