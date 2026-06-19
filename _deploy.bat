@echo off
cd /d "E:\code-project\jot"
echo === Building ===
"C:\Program Files\nodejs\node.exe" node_modules/vite/bin/vite.js build
echo === Build Exit: %ERRORLEVEL% ===
echo === Deploying ===
"C:\Program Files\nodejs\node.exe" "C:\Users\FREE\AppData\Roaming\npm\node_modules\wrangler\bin\wrangler.js" pages deploy dist --project-name=jot
echo === Deploy Exit: %ERRORLEVEL% ===
