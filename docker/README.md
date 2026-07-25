# Star Reader NAS Service

Bookmark sync + link health check + screenshot cache service for [Star Reader](../star-reader.html).

## Quick Start

```bash
cd docker/
cp .env.example .env
# Edit .env: set API_KEY if you want auth
docker compose up -d --build
```

Service will be available at `http://<NAS-IP>:3721`.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/health` | Service health (no auth) |
| `GET` | `/api/stats` | Bookmark count, screenshot cache stats |
| `GET` | `/api/sync` | Pull full bookmark JSON |
| `PUT` | `/api/sync` | Push (overwrite) bookmark JSON |
| `GET` | `/api/sync/meta` | Check if data exists + last saved timestamp |
| `POST` | `/api/sync/merge` | Merge incoming bookmarks (union by id) |
| `POST` | `/api/check` | Batch link health check `{urls:[], screenshot:bool}` |
| `GET` | `/api/screenshot?url=...` | Get/capture screenshot for a URL |

## Auth

Set `API_KEY` in `.env`. When set, all endpoints except `/api/health` require:

```
Authorization: Bearer <your-api-key>
```

In Star Reader Settings, fill the API key into the "API Key" field.

## Data Storage

All data lives in a Docker volume (`star-reader-data`):

```
/data/
├── bookmarks.json      # Synced bookmark data
└── screenshots/        # Cached page screenshots (JPEG)
```

To back up: `docker cp star-reader-nas:/data ./backup`

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3721` | Listen port |
| `API_KEY` | _(empty)_ | Bearer token auth; empty = no auth |
| `DATA_DIR` | `/data` | Persistent data directory |
| `CHECK_TIMEOUT` | `12000` | Link check timeout (ms) |
| `CONCURRENCY` | `3` | Max parallel Puppeteer pages |
| `SCREENSHOT_TTL` | `604800000` | Screenshot cache TTL (ms, 7 days) |

## Connecting from Star Reader

1. Open `star-reader.html` (or the browser extension)
2. Click the sync pill (top-right) or go to Settings
3. Select **NAS 直连 (REST)** as sync mode
4. Fill in:
   - **NAS 地址**: `http://192.168.1.100:3721`
   - **API Key**: your key (if configured)
5. Click **测试连接** to verify
6. Use **推送** / **拉取** to sync

The NAS link checker is also configured in the same Settings panel under "NAS 链接检测服务".
