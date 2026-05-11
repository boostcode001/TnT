import os
import shutil
import numpy as np
import subprocess
import json
import sys
from datetime import datetime
from bson import ObjectId
from pymongo import MongoClient
from app.workers.celery_app import celery_app
from app.core.config import settings



def convert_to_native(obj):
    if isinstance(obj, np.integer):
        return int(obj)
    elif isinstance(obj, np.floating):
        return float(obj)
    elif isinstance(obj, np.ndarray):
        return obj.tolist()
    elif isinstance(obj, dict):
        return {k: convert_to_native(v) for k, v in obj.items()}
    elif isinstance(obj, list) or isinstance(obj, tuple):
        return [convert_to_native(i) for i in obj]
    return obj

def _get_collection():
    client = MongoClient(settings.MONGO_URI)
    db = client[settings.DB_NAME]
    return client, db.analysis_jobs


def _detect_scenes_safe(video_path):
    script = f"""
import sys, json
sys.path.insert(0, '/app')
try:
    from app.ml.processing.scene_detect import detect_scenes
    scenes = detect_scenes('{video_path}')
    print(json.dumps(scenes))
except Exception as e:
    print(json.dumps([]))
"""
    try:
        result = subprocess.run(
            [sys.executable, '-c', script],
            capture_output=True, text=True, timeout=10
        )
        lines = result.stdout.strip().split('\n')
        for line in reversed(lines):
            try:
                return json.loads(line)
            except:
                continue
        return []
    except:
        return []


def _fallback_scenes(video_path, interval_sec=5):
    import cv2
    cap = cv2.VideoCapture(video_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30
    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()
    interval = int(fps * interval_sec)
    scenes = []
    start = 0
    while start < total_frames:
        end = min(start + interval, total_frames)
        scenes.append([start, end])
        start = end
    return scenes


@celery_app.task(name="run_analysis_pipeline")
def run_analysis_pipeline(job_id: str, video_path: str):
    client, col = _get_collection()
    frames_dir = f"/tmp/frames_{job_id}"
    try:
        oid = ObjectId(job_id)
        from app.ml.processing.frame_extract import extract_frames
        from app.ml.processing.ocr_extract import extract_text
        from app.ml.models.clip_model import calculate_clip_score
        from app.ml.models.importance_model import calculate_importance

        # 1단계: 장면 분할
        col.update_one({"_id": oid}, {"$set": {"status": "processing", "pipeline_step": "scene_detect"}})
        try:
            scenes = _detect_scenes_safe(video_path)
            if not scenes:
                raise ValueError("Scene detection returned empty.")
        except Exception as e:
            print(f"[Fallback] SceneDetect 실패 ({e}), 기본 추출기로 전환")
            scenes = _fallback_scenes(video_path)

        # 2단계: 프레임 추출
        col.update_one({"_id": oid}, {"$set": {"pipeline_step": "embedding"}})
        raw_frames, _ = extract_frames(video_path, output_folder=frames_dir)

        os.makedirs(frames_dir, exist_ok=True)
        frame_paths = []
        for i, frame in enumerate(raw_frames):
            new_path = f"{frames_dir}/scene_{i}.jpg"
            if os.path.exists(frame):
                shutil.move(frame, new_path)
                frame_paths.append(new_path)

        # 3단계: 점수 계산
        col.update_one({"_id": oid}, {"$set": {"pipeline_step": "scoring"}})
        clip_scores = []
        importance_scores = []
        ocr_counts = []

        for frame in frame_paths:
            clip = calculate_clip_score(frame, "youtube thumbnail")
            importance = calculate_importance(frame)
            ocr_raw = extract_text(frame)
            ocr_filtered = [t for t in ocr_raw.split() if len(t) > 1]
            clip_scores.append(clip)
            importance_scores.append(importance)
            ocr_counts.append(len(ocr_filtered))

        # 4단계: LightGBM 랭킹 (실패 시 직접 계산으로 우회)
        features = [[clip_scores[i], ocr_counts[i], importance_scores[i]] for i in range(len(frame_paths))]
        try:
            from app.ml.ranking.lightgbm_ranker import rank_scenes
            scores = rank_scenes(features)
            if scores.max() == 0:
                raise ValueError("scores all zero")
        except Exception as e:
            print(f"[Fallback] LightGBM 실패 ({e}), 직접 계산으로 전환")
            scores = np.array([
                (clip_scores[i] / 30.0) * 0.5 +
                (min(importance_scores[i] / 20.0, 1.0)) * 0.4 +
                (min(ocr_counts[i] / 50.0, 1.0)) * 0.1
                for i in range(len(frame_paths))
            ]) if frame_paths else np.array([])

        sorted_idx = np.argsort(scores)[::-1]

        # 5단계: 썸네일 저장
        static_dir = "/app/static/thumbnails"
        os.makedirs(static_dir, exist_ok=True)

        top_thumbnail_url = None
        frame_scores = []

        for rank, idx in enumerate(sorted_idx[:10]):
            score = float(scores[idx]) if len(scores) > idx else 0.0
            frame_scores.append({
                "timestamp": round(idx * 2.0, 1),
                "scene_index": idx,
                "score": round(min(score, 1.0), 2),
                "clip_score": float(clip_scores[idx]) if idx < len(clip_scores) else 0.0,
                "importance_score": float(importance_scores[idx]) if idx < len(importance_scores) else 0.0,
                "ocr_count": int(ocr_counts[idx]) if idx < len(ocr_counts) else 0,
            })
            if rank == 0 and idx < len(frame_paths):
                thumb_filename = f"{job_id}_top1.jpg"
                thumb_path = f"{static_dir}/{thumb_filename}"
                shutil.copy(frame_paths[idx], thumb_path)
                top_thumbnail_url = f"/static/thumbnails/{thumb_filename}"

        # 6단계: 완료
        col.update_one({"_id": oid}, {"$set": {
            "status": "done",
            "pipeline_step": "done",
            "completed_at": datetime.utcnow(),
            "result": convert_to_native({
                "scene_count": len(scenes),
                "frame_count": len(frame_paths),
                "frame_scores": frame_scores,
                "top_thumbnail_url": top_thumbnail_url,
            })
        }})

        job_doc = col.find_one({"_id": oid})
        if job_doc and job_doc.get("project_id"):
            pc = MongoClient(settings.MONGO_URI)
            pd_db = pc[settings.DB_NAME]
            pd_db.projects.update_one(
                {"_id": ObjectId(job_doc["project_id"])},
                {"$set": {
                    "status": "done",
                    "thumbnail_count": len(frame_scores),
                    "updated_at": datetime.utcnow(),
                }}
            )
            pc.close()

    except Exception:
        col.update_one({"_id": oid}, {"$set": {"status": "failed"}})
        raise
    finally:
        if os.path.exists(video_path):
            os.remove(video_path)
        if os.path.exists(frames_dir):
            shutil.rmtree(frames_dir)
        client.close()
# 이 줄은 무시 (EOF 확인용)
