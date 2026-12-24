# Mở đường hầm HTTPS miễn phí cho Backend (cổng 8000) mà KHÔNG cần cài thêm phần mềm hay tạo tài khoản!
# Link HTTPS sẽ hiện ra dạng: https://xxxxxxxx.lhr.life
# Sau đó dán vào Zalo Developers Console: https://xxxxxxxx.lhr.life/api/zalo/webhook

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "  Mo HTTPS Tunnel cho AI Anime Studio Backend (port 8000) " -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Cho 3 giay de nhan link https://... (giu cua so nay mo khi dung Zalo)" -ForegroundColor Gray
Write-Host ""

ssh -o StrictHostKeyChecking=no -o ServerAliveInterval=30 -R 80:127.0.0.1:8000 nokey@localhost.run
