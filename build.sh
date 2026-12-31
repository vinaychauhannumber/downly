#!/usr/bin/env bash
# Render build script — installs yt-dlp to project directory before Next.js build
set -euo pipefail

echo "==> Setting up local project binaries..."

# Create project-local bin directory
mkdir -p bin
mkdir -p .tmp_downloads

# Download yt-dlp standalone binary into local bin folder
OS="$(uname -s)"
echo "==> Detected OS: $OS"

if [ "$OS" = "Linux" ] && [ "$(uname -m)" = "x86_64" ]; then
  # Unpack once at build time instead of decompressing Python for every request.
  archive=bin/yt-dlp_linux.zip
  curl -fsSL --retry 2 https://github.com/yt-dlp/yt-dlp/releases/download/2026.12.12/yt-dlp_linux.zip -o "$archive"
  echo "37490532c844b62736f0625b355ef7af7f9006ffc7a7fcb51a4a0edd07294367  $archive" | sha256sum -c -
  unzip -qo "$archive" -d bin
  mv -f bin/yt-dlp_linux bin/yt-dlp
  test -s bin/_internal/yt_dlp_ejs/yt/solver/core.min.js
else
  echo "==> Downloading yt-dlp..."
  curl -fsSL --retry 2 https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp -o ./bin/yt-dlp
fi

chmod +x ./bin/yt-dlp

# Verify yt-dlp
export PATH="$(pwd)/bin:$PATH"
echo "yt-dlp version: $(./bin/yt-dlp --version)"

# Check FFmpeg (available in Render or via @ffmpeg-installer npm package)
if command -v ffmpeg &> /dev/null; then
  echo "System FFmpeg: $(ffmpeg -version 2>&1 | head -n 1)"
else
  echo "Using bundled FFmpeg from npm packages"
fi

echo "==> Installing npm dependencies & building Next.js..."
npm ci --include=dev
npm run build

echo "==> Build completed successfully!"
