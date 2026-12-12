@echo off
title Thaban — D&D Campaign Codex Server
cd /d "%~dp0"
echo Starting Thaban DM Codex at http://localhost:3000 ...
start "" http://localhost:3000
node server.js
pause

