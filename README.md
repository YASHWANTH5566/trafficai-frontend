# TrafficAI — Intelligent Adaptive Traffic Signal Control System

An autonomous, priority-based traffic signal controller for a four-way
intersection. Four camera feeds (North/South/East/West) are each run through
YOLOv8 detection + ByteTrack tracking; per-lane vehicle counts, queue length,
density, and waiting time feed a dynamic priority scheduler that replaces
fixed-time signals, with hard overrides for emergency vehicles and built-in
starvation prevention. A React + Tailwind dashboard shows all four live feeds,
a central intersection visualization, and system-wide stats over a WebSocket.

```
Camera(s) → YOLOv8 detect → ByteTrack → counting-line crossing → per-lane state
                                                                        │
                                                                        ▼
                                                          Priority scheduler (decision/)
                                                                        │
                                                       ┌────────────────┴───────────────┐
                                                       ▼                                ▼
                                              Signal colors per lane          IntersectionState
                                                       │                                │
                                                       ▼                                ▼
                                              Wait-time tracker              FastAPI REST + WebSocket
                                                                                         │
                                                                                         ▼
                                                                          React dashboard (4 panels + center viz)
```

## Project layout

```
TrafficAI/
├── backend/
│   ├── app/
│   │   ├── core/         # config, shared models, logging, video engine, lane pipeline
│   │   ├── detection/     # Module 1 — YOLOv8 wrapper
│   │   ├── tracking/      # Module 2 — ByteTrack wrapper
│   │   ├── counting/      # Module 3/4 — counting-line crossing, queue/density estimation
│   │   ├── decision/      # Module 5 — wait tracker, priority scoring, scheduler, free-left logic
│   │   ├── emergency/     # Module 6 — emergency vehicle detection & override
│   │   └── api/           # FastAPI routes, WebSocket manager
│   ├── tests/             # pytest unit tests for counting + priority logic
│   ├── models/            # place yolov8s.pt (or a fine-tuned weights file) here
│   ├── videos/            # place north.mp4 / south.mp4 / east.mp4 / west.mp4 here
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── components/    # LanePanel, IntersectionVisual, StatsBar, EmergencyBanner, SignalLight
│       ├── hooks/          # useIntersectionFeed (WebSocket + reconnect + REST fallback)
│       ├── lib/             # formatting/style helpers
│       └── types/           # TS types mirroring the backend's Pydantic models
├── docker/                 # Dockerfiles + nginx config
├── docker-compose.yml
└── docs/
    ├── DEPLOYMENT.md
    └── MODEL_TRAINING.md
```

## Quickstart (local development)

### 1. Backend

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# Place your 4 video files (or RTSP URLs in .env) and a YOLO weights file:
mkdir -p videos models
cp /path/to/north.mp4 videos/north.mp4   # ...and south/east/west
cp /path/to/yolov8s.pt models/yolov8s.pt

cp .env.example .env   # adjust paths/device as needed
uvicorn app.main:app --reload --port 8000
```

Visit `http://localhost:8000/api/health` to confirm it's up, and
`http://localhost:8000/api/state` for a raw JSON snapshot.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`. Vite's dev proxy forwards `/api` and `/ws` to
the backend on port 8000 (see `vite.config.ts`).

### 3. Docker (both services together)

```bash
docker compose up --build
```

Frontend on `http://localhost`, backend API directly on `http://localhost:8000`.
See `docs/DEPLOYMENT.md` for GPU acceleration and production notes.

## Important caveat: vehicle classes

Stock COCO-pretrained YOLOv8 weights (`yolov8s.pt`) only recognize
`{car, bus, truck, motorcycle, bicycle}` — they have **no concept** of
ambulance, fire truck, police vehicle, or auto-rickshaw. The emergency
override and auto-rickshaw counting are fully implemented end-to-end, but they
need a model that actually emits those class labels to have real input to act
on. Two options:

1. **Fine-tune YOLOv8** on a dataset containing those classes (see
   `docs/MODEL_TRAINING.md` for a from-scratch walkthrough and public dataset
   pointers).
2. For a fast demo without training: a simple heuristic add-on (vehicle color +
   flashing-light detection, or a small secondary classifier on top of "car"/
   "truck" boxes) can approximate emergency detection — not implemented here
   since it's a meaningfully different, lower-precision approach, but the
   `EmergencyDetector` class accepts any class names you map to in
   `core/config.py:vehicle_classes` / `emergency_classes`, so swapping it in
   is a config + small adapter change, not a rewrite.

## Design notes

- **Counting is crossing-based, not frame-based.** Each tracked vehicle is
  counted exactly once, the moment its centroid crosses the configured
  counting line — see `counting/line_counter.py`. This was the central bug in
  the original prototype script (it counted every detected box in every
  frame, producing wildly inflated counts and a `yield` inside a generator
  that's passed straight to `Response()`, which doesn't work the way Flask's
  streaming response expects).
- **The scheduler is RL-ready by construction.** `decision/scheduler.py`'s
  `_select_next_lane()` is the single method that decides which lane goes
  green next. Swapping the current priority-score rule for a trained policy
  means replacing that one method's body — nothing upstream (detection,
  tracking, counting) or downstream (signal application, dashboard) changes.
- **Threading, not asyncio, for video.** Each lane's capture+inference loop
  blocks (OpenCV decode, YOLO inference), so each lane runs on its own thread;
  FastAPI's async event loop only ever reads the latest published snapshot,
  never blocks on a frame.

## Running tests

```bash
cd backend
pip install -r requirements.txt
pytest tests/ -v
```
