import asyncio
import json
import re
import tempfile
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException
from pydantic import BaseModel

SAFE_ID_RE = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


class TempVideoEntry(BaseModel):
    file_id: str
    video_id: str
    filename: str
    file_path: str
    content_type: str = "video/mp4"
    size_bytes: int
    created_at: float
    expires_at: float


def is_valid_mp4_header(header: bytes) -> bool:
    """Validate ISO BMFF / MP4 'ftyp' box in the first 12 bytes."""
    if len(header) < 8:
        return False
    return header[4:8] == b"ftyp"


def validate_authorized_download_url(url: str) -> str:
    """Validate that an authorized MP4 URL uses HTTPS (or localhost for local dev)."""
    cleaned = url.strip()
    parsed = urlparse(cleaned)
    host = (parsed.hostname or "").lower()
    if parsed.scheme == "https" and host:
        return cleaned
    if parsed.scheme == "http" and host in ("localhost", "127.0.0.1"):
        return cleaned
    raise HTTPException(
        status_code=400,
        detail="Authorized MP4 URL must use HTTPS.",
    )


class TemporaryVideoManager:
    """
    Manages temporary MP4 files in the OS temp directory with a strict 24-hour TTL.
    No database and no permanent video storage.
    """

    def __init__(
        self,
        ttl_seconds: int = 43200,
        max_bytes: int = 100 * 1024 * 1024,
        temp_dir: Path | None = None,
    ) -> None:
        self.ttl_seconds = ttl_seconds
        self.max_bytes = max_bytes
        self.root_dir = (temp_dir or Path(tempfile.gettempdir()) / "bhaktireels_temp").resolve()
        self.root_dir.mkdir(parents=True, exist_ok=True)
        self.manifest_path = self.root_dir / "manifest.json"
        self._locks: dict[str, asyncio.Lock] = {}
        self._manifest_lock = asyncio.Lock()

    def _get_video_lock(self, video_id: str) -> asyncio.Lock:
        if video_id not in self._locks:
            self._locks[video_id] = asyncio.Lock()
        return self._locks[video_id]

    def _safe_path(self, filename: str) -> Path:
        candidate = (self.root_dir / filename).resolve()
        if not candidate.is_relative_to(self.root_dir):
            raise HTTPException(status_code=400, detail="Invalid temporary file path.")
        return candidate

    def _read_manifest_sync(self) -> dict[str, dict[str, Any]]:
        if not self.manifest_path.is_file():
            return {}
        try:
            data = json.loads(self.manifest_path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    def _write_manifest_sync(self, manifest: dict[str, dict[str, Any]]) -> None:
        tmp_manifest = self.root_dir / "manifest.json.tmp"
        tmp_manifest.write_text(json.dumps(manifest), encoding="utf-8")
        tmp_manifest.replace(self.manifest_path)

    async def cleanup_expired_and_orphans(self) -> int:
        """Delete expired MP4 files, incomplete .part files, and orphaned files."""
        now = time.time()
        removed = 0
        async with self._manifest_lock:
            manifest = self._read_manifest_sync()
            kept: dict[str, dict[str, Any]] = {}
            valid_paths: set[Path] = {self.manifest_path.resolve()}

            for file_id, raw in manifest.items():
                try:
                    entry = TempVideoEntry(**raw)
                    p = Path(entry.file_path).resolve()
                except Exception:
                    removed += 1
                    continue

                if not p.is_relative_to(self.root_dir) or now >= entry.expires_at or not p.is_file():
                    if p.is_file() and p.is_relative_to(self.root_dir):
                        p.unlink(missing_ok=True)
                    removed += 1
                    continue

                kept[file_id] = entry.model_dump()
                valid_paths.add(p)

            # Remove orphaned files or incomplete .part files
            for child in self.root_dir.iterdir():
                resolved = child.resolve()
                if resolved not in valid_paths and child.is_file():
                    if child.name.endswith(".part") or (now - child.stat().st_mtime) >= self.ttl_seconds:
                        child.unlink(missing_ok=True)
                        removed += 1

            self._write_manifest_sync(kept)
        return removed

    async def get_valid_by_file_id(self, file_id: str) -> TempVideoEntry:
        if not SAFE_ID_RE.fullmatch(file_id):
            raise HTTPException(status_code=400, detail="Invalid temporary file ID.")
        now = time.time()
        async with self._manifest_lock:
            manifest = self._read_manifest_sync()
            raw = manifest.get(file_id)
            if not raw:
                raise HTTPException(status_code=404, detail="Temporary video not found or expired.")
            entry = TempVideoEntry(**raw)
            p = Path(entry.file_path).resolve()
            if now >= entry.expires_at or not p.is_file() or not p.is_relative_to(self.root_dir):
                if p.is_file() and p.is_relative_to(self.root_dir):
                    p.unlink(missing_ok=True)
                manifest.pop(file_id, None)
                self._write_manifest_sync(manifest)
                raise HTTPException(status_code=410, detail="Temporary video has expired (12h limit).")
            return entry

    async def _find_reusable_entry(self, video_id: str) -> TempVideoEntry | None:
        now = time.time()
        async with self._manifest_lock:
            manifest = self._read_manifest_sync()
            for file_id, raw in list(manifest.items()):
                if raw.get("video_id") != video_id:
                    continue
                entry = TempVideoEntry(**raw)
                p = Path(entry.file_path).resolve()
                if now < entry.expires_at and p.is_file() and p.is_relative_to(self.root_dir):
                    return entry
                # Expired or missing: remove immediately, never extend TTL
                if p.is_file() and p.is_relative_to(self.root_dir):
                    p.unlink(missing_ok=True)
                manifest.pop(file_id, None)
            self._write_manifest_sync(manifest)
        return None

    async def prepare_authorized_mp4(
        self,
        video_id: str,
        mp4_url: str,
        timeout_seconds: float = 20.0,
    ) -> TempVideoEntry:
        """
        Download an authorized MP4 into temporary storage (24h max retention),
        validate size and MP4 header, and prevent duplicate concurrent downloads.
        """
        if not SAFE_ID_RE.fullmatch(video_id):
            raise HTTPException(status_code=400, detail="Invalid video ID.")

        safe_url = validate_authorized_download_url(mp4_url)
        lock = self._get_video_lock(video_id)

        async with lock:
            existing = await self._find_reusable_entry(video_id)
            if existing:
                return existing

            file_id = uuid.uuid4().hex
            final_name = f"{file_id}.mp4"
            final_path = self._safe_path(final_name)
            part_path = self._safe_path(f"{file_id}.mp4.part")

            total_bytes = 0
            first_chunk = b""

            try:
                async with httpx.AsyncClient(timeout=timeout_seconds, follow_redirects=True) as client:
                    async with client.stream("GET", safe_url) as resp:
                        if resp.status_code != 200:
                            raise HTTPException(
                                status_code=502,
                                detail=f"Authorized MP4 download failed (HTTP {resp.status_code}).",
                            )
                        content_type = resp.headers.get("content-type", "").lower()
                        if content_type and (
                            "text/html" in content_type or "application/json" in content_type
                        ):
                            raise HTTPException(
                                status_code=422,
                                detail="Source URL did not return a valid MP4 video.",
                            )

                        with part_path.open("wb") as handle:
                            async for chunk in resp.aiter_bytes(chunk_size=65536):
                                if not chunk:
                                    continue
                                if len(first_chunk) < 12:
                                    first_chunk += chunk[: 12 - len(first_chunk)]
                                total_bytes += len(chunk)
                                if total_bytes > self.max_bytes:
                                    raise HTTPException(
                                        status_code=413,
                                        detail="Video exceeds maximum temporary file size limit.",
                                    )
                                handle.write(chunk)

                if total_bytes < 16 or not is_valid_mp4_header(first_chunk):
                    raise HTTPException(
                        status_code=422,
                        detail="Downloaded file failed MP4 header validation.",
                    )

                part_path.replace(final_path)
            except HTTPException:
                part_path.unlink(missing_ok=True)
                final_path.unlink(missing_ok=True)
                raise
            except httpx.TimeoutException as exc:
                part_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=504,
                    detail="Authorized MP4 download timed out.",
                ) from exc
            except Exception as exc:
                part_path.unlink(missing_ok=True)
                final_path.unlink(missing_ok=True)
                raise HTTPException(
                    status_code=502,
                    detail=f"Temporary MP4 download failed: {exc}",
                ) from exc

            now = time.time()
            entry = TempVideoEntry(
                file_id=file_id,
                video_id=video_id,
                filename=final_name,
                file_path=str(final_path),
                content_type="video/mp4",
                size_bytes=total_bytes,
                created_at=now,
                expires_at=now + self.ttl_seconds,
            )

            async with self._manifest_lock:
                manifest = self._read_manifest_sync()
                manifest[file_id] = entry.model_dump()
                self._write_manifest_sync(manifest)

            return entry

    async def delete_temp_file(self, file_id: str) -> bool:
        if not SAFE_ID_RE.fullmatch(file_id):
            return False
        async with self._manifest_lock:
            manifest = self._read_manifest_sync()
            raw = manifest.pop(file_id, None)
            self._write_manifest_sync(manifest)
        if raw:
            p = Path(str(raw.get("file_path", ""))).resolve()
            if p.is_file() and p.is_relative_to(self.root_dir):
                p.unlink(missing_ok=True)
                return True
        return False
