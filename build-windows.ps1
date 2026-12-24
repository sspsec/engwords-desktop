# 在 Windows 上一键打包为独立「词根拼词.exe」（内嵌原版 100% UI + 11,697 词库 + pywebview 原生窗口）
# 使用方式：powershell -ExecutionPolicy Bypass -File build-windows.ps1

$ErrorActionPreference = "Stop"

Write-Host "==> 1. 安装打包依赖 (pyinstaller, pywebview)..." -ForegroundColor Cyan
python -m pip install --upgrade pip pyinstaller pywebview

Write-Host "==> 2. 生成桌面启动入口 desktop_main.py..." -ForegroundColor Cyan
@"
import os, sys, socket, threading, time, webview
from pathlib import Path

def free_port(start=8765, end=8775):
    for p in range(start, end):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", p))
                return p
            except OSError:
                continue
    return 8765

def main():
    base = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
    data_root = Path(os.environ.get("LOCALAPPDATA", Path.home())) / "EngWords"
    data_root.mkdir(parents=True, exist_ok=True)
    os.environ["WORDS_DATA"] = str(data_root)
    os.environ["WORDS_LIB"] = str(base / "words")

    sys.path.insert(0, str(base))
    import server
    from http.server import ThreadingHTTPServer
    from app import library, backup

    port = free_port()
    srv = ThreadingHTTPServer(("127.0.0.1", port), server.Handler)
    srv.daemon_threads = True
    library.load()
    backup.daily()
    server.PHONE.start()
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    url = f"http://127.0.0.1:{port}"
    window = webview.create_window("词根拼词", url, width=1280, height=840, min_size=(960, 640))
    webview.start()
    srv.shutdown()
    server.PHONE.stop()

if __name__ == "__main__":
    main()
"@ | Set-Content -Encoding UTF8 desktop_main.py

Write-Host "==> 3. 编译单文件 词根拼词.exe..." -ForegroundColor Cyan
pyinstaller --noconfirm --clean --onefile --windowed `
  --name "词根拼词" `
  --add-data "web;web" `
  --add-data "words;words" `
  --add-data "app;app" `
  --add-data "server.py;." `
  desktop_main.py

Write-Host "==> 打包完成！输出文件：dist\词根拼词.exe" -ForegroundColor Green
