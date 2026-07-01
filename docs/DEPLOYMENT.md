# Deployment Guide

## Local Docker Compose (CPU)

```bash
docker compose up --build
```

This builds and runs two containers:
- `backend` — FastAPI + YOLOv8 inference, port 8000
- `frontend` — nginx serving the built React app, port 80, proxying `/api` and
  `/ws` to `backend`

Mount your video files and model weights before starting:

```bash
mkdir -p backend/videos backend/models
cp north.mp4 south.mp4 east.mp4 west.mp4 backend/videos/
cp yolov8s.pt backend/models/
```

## GPU acceleration

1. Install the [NVIDIA Container Toolkit](https://docs.nvidia.com/datacenter/cloud-native/container-toolkit/latest/install-guide.html)
   on the Docker host.
2. Build the backend image against a CUDA-enabled PyTorch base:
   ```bash
   docker build -f docker/Dockerfile.backend \
     --build-arg BASE_IMAGE=pytorch/pytorch:2.5.1-cuda12.1-cudnn9-runtime \
     -t trafficai-backend .
   ```
3. In `docker-compose.yml`, uncomment the `deploy.resources.reservations.devices`
   block under the `backend` service, and set `DEVICE=cuda:0` in its
   environment section.
4. Run with `docker compose up` as normal — Compose v2 honors the `deploy.resources`
   GPU reservation outside of Swarm mode on recent Docker Desktop/Engine
   versions. If your Docker version doesn't, run the container directly with
   `docker run --gpus all ...` instead of Compose.

Expect roughly an order-of-magnitude inference speedup over CPU for `yolov8s`
on a single modern NVIDIA GPU, easily enough headroom to process 4 streams in
real time at the configured `target_fps`.

## Scaling beyond one intersection

The `VideoEngine` is a process-local singleton holding live camera threads and
the shared YOLO model. It is **not** designed to be replicated across multiple
worker processes behind one Uvicorn/Gunicorn instance — each worker would open
its own redundant set of camera connections and load its own copy of the model
into memory.

Correct topologies:
- **One container per intersection.** Each `backend` container manages exactly
  one four-way junction's four camera feeds. This is what the provided
  `docker-compose.yml` assumes, and what `CMD [... "--workers", "1"]` in the
  backend Dockerfile enforces.
- **Horizontal scaling = more containers**, one per intersection, each behind
  its own nginx/ingress route or subdomain (e.g. `intersection-12.traffic.example.com`).
  A central fleet dashboard (out of scope here) would aggregate `/api/state`
  from each.

## Camera / video source configuration

`backend/.env` (copy from `.env.example`) controls each lane's source via
`VIDEO_NORTH`, `VIDEO_SOUTH`, `VIDEO_EAST`, `VIDEO_WEST`. Each can be:
- A local file path (demo/dev mode, looped via `VIDEO_LOOP=true`)
- An RTSP URL, e.g. `rtsp://user:pass@192.168.1.50:554/stream1`
- A webcam index as a string, e.g. `"0"` for `/dev/video0`

For RTSP cameras behind NAT or with intermittent connectivity, consider
fronting them with an `ffmpeg`-based restream/relay so `cv2.VideoCapture`
always sees a stable local stream rather than reconnecting raw RTSP itself
(OpenCV's RTSP handling is not robust to network blips).

## Calibration checklist per real intersection

Before going live on a real junction, calibrate per camera:

1. **Counting line position** (`COUNTING_LINE_POSITION`, 0–1 fraction) — set
   to the actual stop-line position in each camera's frame.
2. **Counting line axis** — `DEFAULT_AXIS` in `counting/line_counter.py`
   assumes north/south cameras look down a vertically-running road and
   east/west cameras look down a horizontally-running road. Override per
   camera if your mounting differs.
3. **Lane visible length** (`LANE_VISIBLE_LENGTH_M`) — measure the real-world
   distance from the camera's far visible point to the counting line, used to
   convert pixel occupancy into metres for queue length.
4. **Free-left zone** (`decision/free_left.py`) — if the junction has a
   permissive/free left-turn lane, set its bounding region per camera and
   flip `enabled=True` in `LanePipeline.__init__`.

## Logs and monitoring

Logs are written to `backend/logs/trafficai.log` (rotating, 10MB × 5 backups)
and to stdout. In Docker, `docker compose logs -f backend` tails them
directly. Watch for `EMERGENCY OVERRIDE` and `GREEN ->` log lines to verify
scheduler behavior in production before fully trusting it unattended.
