"""
ProjectManager - handles project CRUD, atomic JSON writes, raw_ocr backups.

Cleaned version of original project_manager.py:
- Thread-safe via RLock
- Atomic writes (tmp + fsync + replace)
- Backup copy
- Same public API preserved for compatibility.
"""
import os
import json
import uuid
import shutil
import hashlib
import threading
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime

from .json_utils import dump_json, load_json


class ProjectManager:
    _SUMMARY_KEYS = ("id", "title", "author", "created_at", "page_count", "reviewed_count")

    def __init__(self, projects_dir="projects"):
        self.projects_dir = projects_dir
        self.lock = threading.RLock()
        self._cache_lock = threading.Lock()
        self._summary_cache = {}
        self._summary_locks = {}
        if not os.path.exists(self.projects_dir):
            os.makedirs(self.projects_dir)

    # --- Creation / Listing ---
    def create_project(self, metadata: dict):
        project_id = str(uuid.uuid4())
        project_path = os.path.join(self.projects_dir, project_id)
        os.makedirs(project_path)
        os.makedirs(os.path.join(project_path, "images"))

        project_data = {
            "id": project_id,
            "created_at": datetime.now().isoformat(),
            "metadata": metadata,
            "pdf_path": "",
            "pdf_hash": "",
            "pages": [],
            "dictionary": [],
        }
        self._save_project_file(project_id, project_data)
        return project_data

    def duplicate_project(self, project_id):
        """Duplicates an entire project with all assets and pages, giving it a unique ID."""
        with self.lock:
            src_dir = os.path.join(self.projects_dir, project_id)
            if not os.path.isdir(src_dir):
                return None
            new_id = str(uuid.uuid4())
            new_dir = os.path.join(self.projects_dir, new_id)
            shutil.copytree(src_dir, new_dir)

            data = self.load_project(new_id)
            if data:
                data["id"] = new_id
                data["created_at"] = datetime.now().isoformat()
                if "metadata" in data and isinstance(data["metadata"], dict):
                    orig_title = data["metadata"].get("title", "Project")
                    data["metadata"]["title"] = f"{orig_title} (نسخة)"
                self._save_project_file(new_id, data)
            return new_id

    def _get_summary_lock(self, project_id):
        """Return a per-project lock so summary generation coalesces without blocking global operations."""
        with self._cache_lock:
            lock = self._summary_locks.get(project_id)
            if lock is None:
                lock = threading.Lock()
                self._summary_locks[project_id] = lock
            return lock

    @classmethod
    def _clean_summary(cls, payload):
        """Return a public summary dict stripped of internal cache metadata."""
        return {k: payload[k] for k in cls._SUMMARY_KEYS if k in payload}

    @staticmethod
    def _extract_project_summary(project_id, data):
        """Build the lightweight project list summary from parsed project data."""
        if not isinstance(data, dict):
            return None
        metadata = data.get("metadata")
        if not isinstance(metadata, dict):
            return None
        pages = data.get("pages")
        if not isinstance(pages, list):
            pages = []
        total = len(pages)
        reviewed = sum(1 for p in pages if isinstance(p, dict) and p.get("status") == "reviewed")
        return {
            "id": data.get("id", project_id),
            "title": metadata.get("title", "Untitled"),
            "author": metadata.get("author", "Unknown"),
            "created_at": data.get("created_at", ""),
            "page_count": total,
            "reviewed_count": reviewed,
        }

    def _summary_path(self, project_id):
        return os.path.join(self.projects_dir, project_id, "summary.json")

    def _read_cached_summary(self, project_id, st_mtime_ns, st_size):
        """Return validated summary from memory or summary.json sidecar, else None."""
        with self._cache_lock:
            mem = self._summary_cache.get(project_id)
            if mem and mem[0] == st_mtime_ns and mem[1] == st_size:
                return dict(mem[2])

        summary_path = self._summary_path(project_id)
        if not os.path.exists(summary_path):
            return None
        try:
            cached = load_json(summary_path)
        except Exception:
            return None
        if not isinstance(cached, dict):
            return None
        if cached.get("_project_mtime_ns") != st_mtime_ns or cached.get("_project_size") != st_size:
            return None
        if not all(k in cached for k in self._SUMMARY_KEYS):
            return None

        clean = self._clean_summary(cached)
        with self._cache_lock:
            self._summary_cache[project_id] = (st_mtime_ns, st_size, clean)
        return dict(clean)

    def _persist_summary_locked(self, project_id, project_data, st):
        """Persist summary.json sidecar and update memory cache. Caller holds summary lock."""
        summary = self._extract_project_summary(project_id, project_data)
        summary_path = self._summary_path(project_id)
        if summary is None:
            with self._cache_lock:
                self._summary_cache.pop(project_id, None)
            if os.path.exists(summary_path):
                try:
                    os.remove(summary_path)
                except OSError:
                    pass
            return None

        payload = {
            **summary,
            "_project_mtime_ns": st.st_mtime_ns,
            "_project_size": st.st_size,
        }
        temp_path = summary_path + ".tmp"
        try:
            os.makedirs(os.path.dirname(summary_path), exist_ok=True)
            dump_json(payload, temp_path, indent=0)
            os.replace(temp_path, summary_path)
        except Exception as e:
            print(f"[Projects] Summary cache write warning {project_id}: {e}")
            try:
                if os.path.exists(temp_path):
                    os.remove(temp_path)
            except OSError:
                pass

        with self._cache_lock:
            self._summary_cache[project_id] = (st.st_mtime_ns, st.st_size, dict(summary))
        return summary

    def _invalidate_project_summary(self, project_id, remove_disk_cache=False):
        """Drop in-memory (and optionally disk) summary entry for a project."""
        with self._cache_lock:
            self._summary_cache.pop(project_id, None)
            self._summary_locks.pop(project_id, None)
        if remove_disk_cache:
            summary_path = self._summary_path(project_id)
            if os.path.exists(summary_path):
                try:
                    os.remove(summary_path)
                except OSError:
                    pass

    def _compute_and_cache_summary(self, project_id, proj_path, st):
        """Read project.json once on cache miss, coalesce concurrent readers, and write summary.json."""
        proj_lock = self._get_summary_lock(project_id)
        with proj_lock:
            try:
                st_now = os.stat(proj_path)
            except OSError:
                return None

            cached = self._read_cached_summary(project_id, st_now.st_mtime_ns, st_now.st_size)
            if cached is not None:
                return cached

            try:
                data = load_json(proj_path)
            except Exception as e:
                print(f"[Projects] Load error {project_id}: {e}")
                return None

            if not data:
                return None

            try:
                st_after = os.stat(proj_path)
            except OSError:
                st_after = st_now

            # Only persist the sidecar if project.json was not replaced mid-read.
            if st_after.st_mtime_ns == st_now.st_mtime_ns and st_after.st_size == st_now.st_size:
                return self._persist_summary_locked(project_id, data, st_now)

            cached_fresh = self._read_cached_summary(project_id, st_after.st_mtime_ns, st_after.st_size)
            if cached_fresh is not None:
                return cached_fresh
            return self._extract_project_summary(project_id, data)

    def list_projects(self):
        if not os.path.exists(self.projects_dir):
            return []

        entries = []
        misses = []
        results_by_id = {}

        try:
            with os.scandir(self.projects_dir) as it:
                for entry in it:
                    if not entry.is_dir():
                        continue
                    project_id = entry.name
                    proj_path = os.path.join(entry.path, "project.json")
                    try:
                        st = os.stat(proj_path)
                    except OSError:
                        continue
                    entries.append(project_id)
                    cached = self._read_cached_summary(project_id, st.st_mtime_ns, st.st_size)
                    if cached is not None:
                        results_by_id[project_id] = cached
                    else:
                        misses.append((project_id, proj_path, st))
        except OSError:
            return []

        if len(misses) == 1:
            pid, ppath, st = misses[0]
            summary = self._compute_and_cache_summary(pid, ppath, st)
            if summary is not None:
                results_by_id[pid] = summary
        elif len(misses) > 1:
            with ThreadPoolExecutor(max_workers=min(4, len(misses))) as pool:
                futures = {
                    pool.submit(self._compute_and_cache_summary, pid, ppath, st): pid
                    for pid, ppath, st in misses
                }
                for future, pid in futures.items():
                    try:
                        summary = future.result()
                        if summary is not None:
                            results_by_id[pid] = summary
                    except Exception as e:
                        print(f"[Projects] Summary worker error {pid}: {e}")

        return [results_by_id[pid] for pid in entries if pid in results_by_id]

    def load_project(self, project_id):
        """Fast load — reads only project.json (page metadata + image paths). No per-page OCR scanning."""
        with self.lock:
            path = os.path.join(self.projects_dir, project_id, "project.json")
            if os.path.exists(path):
                try:
                    return load_json(path)
                except Exception as e:
                    print(f"[Projects] Load error {project_id}: {e}")
                    return None
            return None

    def load_project_with_ocr(self, project_id):
        """Full load — reads project.json AND hydrates per-page OCR data from pages/page_{i}.json.
        Use only where OCR text data is needed (Review page, Export, Reapply processing).
        Never use in preprocessing, batch workers, or storage operations."""
        with self.lock:
            data = self.load_project(project_id)
            if not data or "pages" not in data:
                return data
            pages_dir = os.path.join(self.projects_dir, project_id, "pages")
            if not os.path.isdir(pages_dir):
                return data
            for idx, page in enumerate(data["pages"]):
                if page.get("ocr_data") is None:
                    page_file = os.path.join(pages_dir, f"page_{idx}.json")
                    if os.path.exists(page_file):
                        try:
                            page_ocr = load_json(page_file)
                            if page_ocr is not None:
                                page["ocr_data"] = page_ocr if isinstance(page_ocr, list) else page_ocr.get("ocr_data", [])
                        except Exception:
                            pass
            return data

    def migrate_project_ocr_to_pages(self, project_id):
        """
        Migrates inline ocr_data from project.json into modular pages/page_{i}.json files.
        Dramatically shrinks project.json (often from >20MB to <100KB) and accelerates project loading.
        """
        with self.lock:
            path = os.path.join(self.projects_dir, project_id, "project.json")
            if not os.path.exists(path):
                return {"ok": False, "error": "المشروع غير موجود."}

            orig_size = os.path.getsize(path)
            data = load_json(path)
            if not data or "pages" not in data:
                return {"ok": False, "error": "بيانات المشروع غير صالحة."}

            pages_dir = os.path.join(self.projects_dir, project_id, "pages")
            os.makedirs(pages_dir, exist_ok=True)

            migrated_count = 0
            for idx, page in enumerate(data.get("pages", [])):
                ocr = page.get("ocr_data")
                if ocr is not None:
                    page_file = os.path.join(pages_dir, f"page_{idx}.json")
                    temp_p = page_file + ".tmp"
                    dump_json(ocr, temp_p, indent=2)
                    os.replace(temp_p, page_file)
                    page["ocr_data"] = None
                    migrated_count += 1

            self._save_project_file(project_id, data)
            new_size = os.path.getsize(path)
            pct_reduction = round((orig_size - new_size) / max(1, orig_size) * 100, 1) if orig_size > 0 else 0.0
            return {
                "ok": True,
                "migrated_pages": migrated_count,
                "orig_size_bytes": orig_size,
                "new_size_bytes": new_size,
                "reduction_ratio": pct_reduction,
                "message": f"تم ترحيل {migrated_count} صفحة وتقليص حجم ملف المشروع بنسبة {pct_reduction}% بنجاح!"
            }

    def save_page_ocr(self, project_id, page_index, ocr_data):
        """Save OCR data for an individual page into pages/page_{page_index}.json, with snapshot versioning (F-5)."""
        with self.lock:
            pages_dir = os.path.join(self.projects_dir, project_id, "pages")
            os.makedirs(pages_dir, exist_ok=True)
            path = os.path.join(pages_dir, f"page_{page_index}.json")
            temp_path = path + ".tmp"
            dump_json(ocr_data, temp_path, indent=2)
            os.replace(temp_path, path)

            # Version History Snapshots (keep last 20 snapshots per page)
            try:
                history_dir = os.path.join(pages_dir, "history")
                os.makedirs(history_dir, exist_ok=True)
                import time
                ts = int(time.time() * 1000)
                snap_path = os.path.join(history_dir, f"page_{page_index}_{ts}.json")
                dump_json(ocr_data, snap_path, indent=2)

                # Prune oldest if > 20 snapshots
                prefix = f"page_{page_index}_"
                snaps = [
                    f for f in os.listdir(history_dir)
                    if f.startswith(prefix) and f.endswith(".json")
                ]
                if len(snaps) > 20:
                    snaps.sort()
                    for old_snap in snaps[:-20]:
                        try:
                            os.remove(os.path.join(history_dir, old_snap))
                        except Exception:
                            pass
            except Exception as e:
                print(f"[Projects] Snapshot warning for page {page_index}: {e}")

    def list_page_snapshots(self, project_id, page_index):
        """Returns list of timestamped snapshots for a page: [{filename, timestamp_ms, date_str}]."""
        with self.lock:
            history_dir = os.path.join(self.projects_dir, project_id, "pages", "history")
            if not os.path.exists(history_dir):
                return []
            prefix = f"page_{page_index}_"
            snaps = [
                f for f in os.listdir(history_dir)
                if f.startswith(prefix) and f.endswith(".json")
            ]
            snaps.sort(reverse=True)
            result = []
            for s in snaps:
                try:
                    ts_part = s[len(prefix):-5]
                    ts_val = int(ts_part)
                    result.append({
                        "filename": s,
                        "timestamp_ms": ts_val,
                    })
                except Exception:
                    continue
            return result

    def restore_page_snapshot(self, project_id, page_index, snapshot_filename):
        """Restores page OCR data from a snapshot file."""
        with self.lock:
            history_dir = os.path.join(self.projects_dir, project_id, "pages", "history")
            snap_path = os.path.join(history_dir, snapshot_filename)
            if not os.path.exists(snap_path):
                return {"ok": False, "error": "Snapshot file not found."}
            data = load_json(snap_path)
            target_path = os.path.join(self.projects_dir, project_id, "pages", f"page_{page_index}.json")
            dump_json(data, target_path, indent=2)
            return {"ok": True, "ocr_data": data}

    def load_page_ocr(self, project_id, page_index):
        """Load OCR data for a single page — checks pages/ first, falls back to project.json inline data."""
        with self.lock:
            path = os.path.join(self.projects_dir, project_id, "pages", f"page_{page_index}.json")
            if os.path.exists(path):
                try:
                    data = load_json(path)
                    return data if isinstance(data, list) else data.get("ocr_data", [])
                except Exception as e:
                    print(f"[Projects] Failed load page_ocr page {page_index}: {e}")
            project = self.load_project(project_id)
            if project and "pages" in project and 0 <= page_index < len(project["pages"]):
                return project["pages"][page_index].get("ocr_data", [])
            return []

    def ensure_project_thumbnails(self, project_id):
        """Ensure all pages in the project have corresponding thumbnail files in thumbs/ directory."""
        import cv2
        p_dir = os.path.join(self.projects_dir, project_id)
        images_dir = os.path.join(p_dir, "images")
        thumbs_dir = os.path.join(p_dir, "thumbs")
        if not os.path.isdir(images_dir):
            return
        os.makedirs(thumbs_dir, exist_ok=True)
        try:
            for img_name in os.listdir(images_dir):
                if not img_name.lower().endswith((".jpg", ".jpeg", ".png")):
                    continue
                thumb_path = os.path.join(thumbs_dir, img_name)
                if not os.path.exists(thumb_path):
                    img_full = os.path.join(images_dir, img_name)
                    img_mat = cv2.imread(img_full)
                    if img_mat is not None:
                        h, w = img_mat.shape[:2]
                        thumb_scale = 160.0 / max(w, h) if max(w, h) > 160 else 1.0
                        thumb_img = cv2.resize(img_mat, (max(1, int(round(w * thumb_scale))), max(1, int(round(h * thumb_scale)))), interpolation=cv2.INTER_AREA)
                        _, enc_thumb = cv2.imencode(".jpg", thumb_img, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
                        with open(thumb_path, "wb") as f:
                            f.write(enc_thumb.tobytes())
        except Exception as e:
            print(f"[Projects] ensure_project_thumbnails error {project_id}: {e}")

    def update_project(self, project_id, project_data):
        self._save_project_file(project_id, project_data)


    def update_project_metadata(self, project_id, new_metadata):
        with self.lock:
            project = self.load_project(project_id)
            if project:
                project["metadata"] = {**project.get("metadata", {}), **new_metadata}
                self._save_project_file(project_id, project)
                return {"ok": True}
            return {"ok": False, "error": "Project not found"}

    # --- Deletion ---
    def delete_project(self, project_id, delete_files=True):
        with self.lock:
            path = os.path.join(self.projects_dir, project_id)
            if os.path.exists(path):
                if delete_files:
                    shutil.rmtree(path, ignore_errors=True)
                else:
                    proj_file = os.path.join(path, "project.json")
                    if os.path.exists(proj_file):
                        try:
                            os.rename(proj_file, os.path.join(path, "project.json.disabled"))
                        except Exception:
                            pass
            self._invalidate_project_summary(project_id, remove_disk_cache=not delete_files)
            return {"ok": True}

    def delete_page(self, project_id, page_index, delete_files=False):
        with self.lock:
            project = self.load_project(project_id)
            if not project or "pages" not in project:
                return {"ok": False, "error": "المشروع غير موجود"}

            pages = project.get("pages", [])
            if 0 <= page_index < len(pages):
                removed_page = pages.pop(page_index)

                if delete_files:
                    project_dir = os.path.join(self.projects_dir, project_id)
                    images_dir = os.path.join(project_dir, "images")
                    rel_img = removed_page.get("image_path")
                    pdf_idx = removed_page.get("pdf_index")

                    possible_img_paths = []
                    if rel_img:
                        possible_img_paths.append(os.path.join(images_dir, rel_img))
                        possible_img_paths.append(os.path.join(project_dir, rel_img))
                        if os.path.isabs(rel_img):
                            possible_img_paths.append(rel_img)
                    if pdf_idx is not None:
                        possible_img_paths.append(os.path.join(images_dir, f"page_{pdf_idx}.jpg"))
                        possible_img_paths.append(os.path.join(images_dir, f"page_{pdf_idx}.png"))
                        possible_img_paths.append(os.path.join(images_dir, f"page_{page_index}.jpg"))
                        possible_img_paths.append(os.path.join(images_dir, f"page_{page_index}.png"))

                    for p_path in set(possible_img_paths):
                        if os.path.exists(p_path):
                            try:
                                os.remove(p_path)
                            except Exception as e:
                                print(f"[delete_page] img deletion error {p_path}: {e}")

                    raw_dir = os.path.join(project_dir, "raw_ocr")
                    possible_raw_paths = [os.path.join(raw_dir, f"page_{page_index}.json")]
                    if pdf_idx is not None:
                        possible_raw_paths.append(os.path.join(raw_dir, f"page_{pdf_idx}.json"))

                    for r_path in set(possible_raw_paths):
                        if os.path.exists(r_path):
                            try:
                                os.remove(r_path)
                            except Exception as e:
                                print(f"[delete_page] raw deletion error {r_path}: {e}")

                self._save_project_file(project_id, project)
                return {"ok": True, "pages_left": len(project["pages"])}
            return {"ok": False, "error": "رقم الصفحة غير صحيح"}

    # --- Password hashing ---
    @staticmethod
    def hash_password(password: str):
        salt = os.urandom(16)
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200000)
        return salt.hex() + ":" + dk.hex()

    @staticmethod
    def verify_password(password: str, stored: str):
        try:
            salt_hex, hash_hex = stored.split(":")
            salt = bytes.fromhex(salt_hex)
            dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 200000)
            return dk.hex() == hash_hex
        except Exception:
            return False

    # --- App settings (global) ---
    def load_app_settings(self):
        path = os.path.join(self.projects_dir, "app_settings.json")
        if os.path.exists(path):
            try:
                return load_json(path)
            except Exception:
                return {}
        return {}

    def save_app_settings(self, settings):
        path = os.path.join(self.projects_dir, "app_settings.json")
        dump_json(settings, path, indent=2)
        return True

    # --- Internal atomic save ---
    def _save_project_file(self, project_id, project_data):
        with self.lock:
            path = os.path.join(self.projects_dir, project_id, "project.json")
            temp_path = path + ".tmp"
            backup_path = os.path.join(self.projects_dir, project_id, "project_backup.json")

            if os.path.exists(path):
                try:
                    shutil.copy2(path, backup_path)
                except Exception as e:
                    print(f"[Projects] Backup failed: {e}")

            os.makedirs(os.path.dirname(path), exist_ok=True)
            dump_json(project_data, temp_path, indent=2)
            os.replace(temp_path, path)
            try:
                st = os.stat(path)
                with self._get_summary_lock(project_id):
                    self._persist_summary_locked(project_id, project_data, st)
            except OSError:
                self._invalidate_project_summary(project_id, remove_disk_cache=True)

    # --- Raw OCR backups ---
    def save_raw_ocr(self, project_id, page_index, raw_ocr_data):
        with self.lock:
            raw_dir = os.path.join(self.projects_dir, project_id, "raw_ocr")
            os.makedirs(raw_dir, exist_ok=True)
            path = os.path.join(raw_dir, f"page_{page_index}.json")
            temp_path = path + ".tmp"
            dump_json(raw_ocr_data, temp_path, indent=2)
            os.replace(temp_path, path)

    def load_raw_ocr(self, project_id, page_index):
        with self.lock:
            path = os.path.join(self.projects_dir, project_id, "raw_ocr", f"page_{page_index}.json")
            if os.path.exists(path):
                try:
                    return load_json(path)
                except Exception as e:
                    print(f"[Projects] Failed load raw_ocr page {page_index}: {e}")

            project = self.load_project(project_id)
            if project and "pages" in project and 0 <= page_index < len(project["pages"]):
                return project["pages"][page_index].get("ocr_data", [])
            return []
