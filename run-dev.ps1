# WannaCut - Windows dev launcher
# Adds the bundled ffmpeg/ffprobe (src-tauri/bin) to PATH so the Rust
# `Command::new("ffmpeg")` / `Command::new("ffprobe")` calls resolve, then
# starts the Tauri dev build (Vite on :1420 + native window).

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$bin  = Join-Path $root "src-tauri\bin"

$env:PATH = "$bin;$env:PATH"
Write-Host "[run-dev] Added to PATH: $bin" -ForegroundColor Green
Write-Host "[run-dev] Starting: npm run tauri dev" -ForegroundColor Green

Set-Location $root
npm run tauri dev
