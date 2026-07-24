@echo off
setlocal
cd /d "%~dp0"
set "WECHAT_ACTIVE_ROOT=D:\WeChatData\xwechat_files"
set "WECHAT_LEGACY_ROOT=C:\Users\Administrator\Documents\WeChat Files"
start "" "http://127.0.0.1:43127"
echo.
echo WeChat Data Viewer: http://127.0.0.1:43127
echo Keep this window open. Press Ctrl+C to stop.
echo.
node "%~dp0node_modules\next\dist\bin\next" start -H 127.0.0.1 -p 43127
