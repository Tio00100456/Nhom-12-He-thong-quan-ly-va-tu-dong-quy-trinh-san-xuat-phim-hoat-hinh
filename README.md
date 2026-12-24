# AI Animation Studio — Virtual Agent Office

Ứng dụng web không gian văn phòng ảo trực quan cho phép quan sát **5 AI Agent** phối hợp theo thời gian thực để tự động sản xuất **video hoạt hình 2D kể chuyện hoàn chỉnh dài 3–4 phút (180–240 giây, Full HD 1080×1920 @ 30fps, phụ đề song ngữ Việt–Anh, nhép miệng theo âm thanh & nhạc nền auto-ducking)**.

## Kiến trúc hệ thống

```text
ai-animation-studio/
├── .env.example                 # Cấu hình mẫu API Keys & Render Settings
├── start-studio.ps1             # Script khởi chạy nhanh cả Backend + Frontend
├── backend/                     # Python 3.12 + FastAPI + Pillow + Edge-TTS + imageio-ffmpeg
│   ├── requirements.txt
│   ├── .env
│   └── app/
│       ├── main.py              # FastAPI REST + Server-Sent Events (SSE) + Static /media
│       ├── config.py            # Cấu hình .env & bundled FFmpeg
│       ├── models.py            # Pydantic Schemas (SceneSpec, JobSummary, AgentState)
│       ├── events.py            # Async SSE Event Bus & Handoff Orchestration
│       ├── agents/
│       │   ├── showrunner.py    # Agent 1: Biên kịch 36-42 phân cảnh (Gemini/OpenAI hoặc Local Engine)
│       │   ├── art_designer.py  # Agent 2: Tạo bộ 3 nhân vật 2D nhất quán + bối cảnh 2D overscan
│       │   ├── voice_director.py# Agent 3: Giọng đọc phân vai Edge-TTS + đo biên độ 10Hz + BGM
│       │   ├── animator.py      # Agent 4: Dựng clip 1080p@30fps, lip-sync, Ken Burns, phụ đề ASS/SRT
│       │   └── render_qa.py     # Agent 5: Kiểm duyệt QA 180-240s, nối FFmpeg + Auto-Ducking MP4
│       └── pipeline/
│           ├── art_engine.py    # Engine vẽ bối cảnh & nhân vật 2D Procedural bằng Pillow
│           ├── audio_engine.py  # Edge-TTS + fallback offline + tổng hợp BGM đa phong cách
│           ├── video_engine.py  # FFmpeg 1080x1920@30fps renderer + ASS bilingual subtitles + Auto-Ducking
│           └── orchestrator.py  # Điều phối luồng bàn giao giữa 5 Agent
└── frontend/                    # Next.js 15 + React 19 + Tailwind CSS v4 + Framer Motion
    └── src/
        ├── app/page.tsx         # Bố cục 3 cột (20% | 55% | 25%) + SSE Client
        ├── types/studio.ts      # TypeScript types đồng bộ với Backend
        └── components/
            ├── ControlPanel.tsx         # Cột trái (20%): Đề tài, Style, 9:16, 3-4 phút, Simulation Mode
            ├── VirtualStudioCanvas.tsx  # Cột giữa (55%): Văn phòng 2D 5 bàn, Thought Bubble, Data Packets
            ├── PreviewPanel.tsx         # Cột phải (25%): Live Storyboard + Trình phát MP4 + Nút tải xuống
            └── AgentInspectorModal.tsx  # Drawer xem chi tiết Output từng Agent khi bấm vào bàn
```

## Khởi chạy nhanh

### Cách 1: Dùng script khởi chạy 1 lệnh (Windows PowerShell)
```powershell
cd d:\DVibeCoding\ai-animation-studio
.\start-studio.ps1
```

### Cách 2: Chạy thủ công 2 terminal
**Terminal 1 — Backend FastAPI (`http://127.0.0.1:8000`):**
```powershell
cd d:\DVibeCoding\ai-animation-studio\backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

**Terminal 2 — Frontend Next.js (`http://127.0.0.1:3000`):**
```powershell
cd d:\DVibeCoding\ai-animation-studio\frontend
npm.cmd run dev
```

Mở trình duyệt tại `http://127.0.0.1:3000`, bật **Simulation Mode** (mặc định đang bật sẵn) và bấm **"Bắt đầu Sản xuất"** để xem 5 AI Agent phối hợp xuất ra file `output_final.mp4` dài 3–4 phút ngay lập tức!
