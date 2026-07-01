# Free Deployment: Hugging Face Spaces (backend) + Vercel (frontend)

This is the cheapest realistic way to get TrafficAI live on the public
internet: $0/month, no credit card required for either side.

**Set expectations first:** the free HF Spaces CPU tier (2 vCPU, 16GB RAM) is
running 4 simultaneous YOLOv8 inference loops. It will be slow — think
1-3 fps total, not per lane — and the Space ships with synthetic placeholder
video by default (see below), not real traffic footage. This setup is for
demoing the architecture, dashboard, and decision logic publicly, not for
production traffic control.

---

## Part 1 — Backend on Hugging Face Spaces

### 1. Create the Space

1. Go to [huggingface.co/new-space](https://huggingface.co/new-space) (free
   account required, no payment info).
2. Name it something like `trafficai-backend`.
3. **SDK: Docker**. Template: "Blank."
4. Visibility: Public (or Private if you have a paid plan that supports it).
5. Hardware: leave on the free **CPU basic** tier.

### 2. Push the backend code

The `trafficai-hf-space/` folder is a self-contained Space repo — it already
has the `README.md` with the required YAML frontmatter (`sdk: docker`,
`app_port: 7860`) and a `Dockerfile` at its root, which is exactly what HF
Spaces expects.

```bash
cd trafficai-hf-space
git init
git remote add origin https://huggingface.co/spaces/YOUR_USERNAME/trafficai-backend
git add .
git commit -m "Initial TrafficAI backend"
git push origin main
```

You'll be prompted for credentials — use a Hugging Face **access token** (not
your account password): create one at
[huggingface.co/settings/tokens](https://huggingface.co/settings/tokens)
with "Write" access, and use it as the password when git asks.

### 3. Watch the build

On the Space's page, the **Logs** tab shows the Docker build in real time.
First build takes a few minutes (installing PyTorch is the slow part). Once
it switches to "Running," check:

```
https://YOUR_USERNAME-trafficai-backend.hf.space/api/health
```

You should get `{"status": "ok", ...}`. If it's stuck "Building" for a very
long time or fails, check the Logs tab for the actual error — the most common
free-tier failure is the build running out of disk space or time; if that
happens, the fix is usually trimming `requirements.txt` (e.g. confirm
`torch` is pulling the CPU-only wheel, not a multi-GB CUDA build — see note
below).

> **Note on `torch` size:** the default `pip install torch` can pull a CUDA
> build that's several GB, which may be slow or fail to fit in the free
> build's resource limits. If the build is failing or timing out on the
> torch install step, edit `requirements.txt` in the Space to pin the CPU
> wheel explicitly:
> ```
> --extra-index-url https://download.pytorch.org/whl/cpu
> torch==2.5.1+cpu
> torchvision==0.20.1+cpu
> ```

### 4. Set CORS once you know your Vercel URL

After Part 2 gives you a Vercel URL, come back here:
1. Space page → **Settings** → **Variables and secrets** → **New variable**.
2. Name: `CORS_ORIGINS`, Value: `["https://your-app.vercel.app"]` (JSON list
   syntax, matching how `pydantic-settings` parses tuple env vars).
3. Save — this triggers an automatic restart (not a full rebuild, much
   faster).

---

## Part 2 — Frontend on Vercel

### 1. Push the frontend to a GitHub repo

Vercel deploys from a Git repository (GitHub/GitLab/Bitbucket), not direct
file upload, for its free tier's standard flow.

```bash
cd frontend
git init
git add .
git commit -m "TrafficAI dashboard"
# create a new repo on github.com, then:
git remote add origin https://github.com/YOUR_USERNAME/trafficai-frontend.git
git push -u origin main
```

### 2. Import into Vercel

1. Go to [vercel.com/new](https://vercel.com/new) (free account, GitHub
   login is the fastest signup path).
2. Import the `trafficai-frontend` repo.
3. Framework preset: Vercel should auto-detect **Vite**. If not, set:
   - Build command: `npm run build`
   - Output directory: `dist`
4. **Before clicking Deploy**, expand "Environment Variables" and add:
   - `VITE_API_BASE_URL` = `https://YOUR_USERNAME-trafficai-backend.hf.space`
     (your Space's URL from Part 1, no trailing slash)
5. Click **Deploy**.

### 3. Verify

Once deployed, Vercel gives you a URL like `https://trafficai-frontend.vercel.app`.
Open it — the dashboard should connect to your Space's WebSocket and start
showing live (synthetic placeholder) video + scheduler state.

If it loads but never connects ("Connecting to intersection feed…" forever),
it's almost always CORS: go back to step 4 of Part 1 and confirm
`CORS_ORIGINS` exactly matches your Vercel URL (including `https://`, no
trailing slash).

---

## Updating either side later

- **Backend**: `git push` to the Space repo → triggers a rebuild automatically.
- **Frontend**: `git push` to the GitHub repo → Vercel redeploys automatically.
- **Swap in real video**: see `trafficai-hf-space/videos/README.md` — upload
  real clips through the Space's Files UI to replace the synthetic
  placeholders.

## Known limitations of this free setup

- **CPU-only inference** — 4 lanes sharing 2 vCPUs will be visibly laggy.
  `target_fps`, frame size, and the model (`yolov8n`, the smallest variant)
  are already tuned down for this in the Space's Dockerfile; you can tune
  further via the Space's environment variables if needed.
- **HF Spaces free tier can sleep** after a period of inactivity and takes
  ~30-60s to wake on the next request — the dashboard's auto-reconnect logic
  handles this gracefully (it'll show "Reconnecting…" and recover once the
  Space wakes), but the first visit after idle time will be slow.
- **No real cameras** — this setup processes looping video files, not live
  RTSP streams, since a free Space has no way to reach cameras on a private
  network. For a real deployment behind real cameras, see the main
  `docs/DEPLOYMENT.md` (self-hosted/Docker Compose, with RTSP source
  support already built into `LanePipeline`).
