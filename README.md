<p align="center">
  <img src="frontend/assets/logo.jpg" alt="BhaktiReels Logo" width="120" style="border-radius: 24px;" />
</p>

# BhaktiReels — Hindu Devotional Reels Web Application

A database-free, Instagram Reels-style Hindu devotional video discovery web application built with **React Native Web + Expo (TypeScript)** and **Python FastAPI**, powered exclusively by the **official YouTube Data API v3** and the **official YouTube embedded player**.

---

## Architecture Highlights

- **No Database**: No SQL, NoSQL, SQLite, Firebase, or Supabase. All video metadata is fetched live from the YouTube Data API v3 and temporarily cached in FastAPI's in-memory TTL cache (`cachetools.TTLCache`).
- **No Authentication / Profiles**: Personal-use application with zero login or registration screens. Only non-sensitive playback preferences (`autoplay`, `mutedByDefault`, `lastCategory`) are optionally stored in browser `localStorage`.
- **YouTube API & Player Compliance**:
  - Uses official YouTube Data API v3 (`/search` and `/videos` endpoints) with strict Hindu devotional filtering and embeddability checks.
  - Uses the official YouTube embedded IFrame player (`https://www.youtube.com/embed/{videoId}?enablejsapi=1`).
  - Never extracts, downloads, or rehosts YouTube video streams.
- **Authorized MP4 Download & WhatsApp Status Sharing**:
  - Download button and WhatsApp Status MP4 file sharing (`Web Share API` with `File` attachments) activate only when a separately authorized MP4 source (`downloadable: true`, `mp4_url`) is present.
  - YouTube-sourced videos disable direct MP4 download and share via YouTube's permitted URL sharing flow.

---

## Project Structure

```
HinduApp/
├── backend/
│   ├── app/
│   │   ├── __init__.py
│   │   ├── categories.py       # 18 Hindu devotional categories & keyword filter
│   │   ├── config.py           # Environment settings (Pydantic Settings)
│   │   ├── main.py             # FastAPI REST endpoints & CORS
│   │   ├── models.py           # Pydantic response models
│   │   └── youtube_service.py  # YouTube Data API v3 client + in-memory TTL cache
│   ├── tests/
│   │   └── test_api.py         # Pytest suite for endpoints, caching & error handling
│   ├── .env.example
│   ├── pyproject.toml
│   └── requirements.txt
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── ReelCard.tsx
    │   │   ├── ShareBottomSheet.tsx
    │   │   └── YouTubeReelPlayer.tsx
    │   ├── screens/
    │   │   ├── CategoriesScreen.tsx
    │   │   ├── ReelsFeedScreen.tsx
    │   │   ├── SearchScreen.tsx
    │   │   └── SettingsScreen.tsx
    │   ├── services/
    │   │   └── api.ts
    │   ├── theme/
    │   │   └── colors.ts
    │   ├── types/
    │   │   └── video.ts
    │   └── utils/
    │       ├── download.ts
    │       ├── share.ts
    │       └── storage.ts
    ├── .env.example
    ├── App.tsx
    ├── app.json
    └── package.json
```

---

## Local Setup & Running

### 1. Backend (Python FastAPI)

1. Navigate to `backend/` and create your `.env` from `.env.example`:
   ```powershell
   cd backend
   copy .env.example .env
   ```
2. Edit `backend/.env` and set your **YouTube Data API v3** key:
   ```env
   YOUTUBE_API_KEY=AIzaSy...your_key_here
   ```
3. Activate the virtual environment and start FastAPI:
   ```powershell
   .\.venv\Scripts\uvicorn.exe app.main:app --reload --host 0.0.0.0 --port 8000
   ```
4. Run backend tests:
   ```powershell
   .\.venv\Scripts\pytest.exe -v
   ```

### 2. Frontend (Expo + React Native Web)

1. Navigate to `frontend/` and optionally create `.env` from `.env.example`:
   ```powershell
   cd frontend
   copy .env.example .env
   ```
2. Start the Expo web server:
   ```powershell
   npm run web
   ```
   Open `http://localhost:8081` in your browser.

---

## Backend REST API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/api/health` | Service status, YouTube key status, `database: "none"`, cache TTL |
| `GET` | `/api/categories` | All 18 Hindu devotional categories |
| `GET` | `/api/videos` | Paginated Hindu devotional reels feed (`?category=&page_token=&max_results=`) |
| `GET` | `/api/videos/search?q=` | Search Hindu devotional videos (`?q=&page_token=&max_results=`) |
| `GET` | `/api/videos/category/{category}` | Reels filtered by category slug or name |
| `GET` | `/api/videos/{videoId}` | Single embeddable video metadata |

---

## Production Deployment (Vercel)

This repository is pre-configured for **one-click Vercel deployment** (`vercel.json` + `api/index.py` + `requirements.txt`):

1. Import `https://github.com/Erormaker/Hindudevesonal-` in Vercel.
2. Keep the **Root Directory** as `.` (the repository root). Vercel will automatically:
   - Build the Expo Web frontend (`cd frontend && npm install && npx expo export --platform web`) into `frontend/dist`.
   - Serve the FastAPI backend at `/api/*` via `api/index.py`.
3. *(Optional)* In Vercel **Project Settings → Environment Variables**, add `YOUTUBE_API_KEY` (or `AUTHORIZED_MP4_FEED_URL`).
4. Click **Deploy**.
