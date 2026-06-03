@echo off
echo ====================================
echo   🔥 daka - 每日打卡背单词
echo ====================================
echo.
cd /d "%~dp0"
echo [1] 检查 Node.js...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [X] 未找到 Node.js，请先安装 Node.js
    echo     下载地址: https://nodejs.org/
    pause
    exit /b 1
)
echo [√] Node.js 已就绪
echo.
echo [2] 检查依赖...
if not exist "node_modules" (
    echo [!] 首次运行，正在安装依赖...
    call npm install
    if %errorlevel% neq 0 (
        echo [X] 依赖安装失败，请检查 npm 配置
        pause
        exit /b 1
    )
)
echo [√] 依赖已就绪
echo.
echo [3] 启动服务器...
start http://localhost:3000
node server.js
pause
