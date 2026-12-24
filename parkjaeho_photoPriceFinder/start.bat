@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 사진으로 최저가 찾기 (이 창을 닫으면 꺼져요)
where python >nul 2>nul && (python server.py & goto end)
where py >nul 2>nul && (py server.py & goto end)
echo 파이썬이 없어요. https://www.python.org 에서 설치한 뒤 다시 눌러 주세요.
:end
pause
