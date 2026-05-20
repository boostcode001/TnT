import os
import shutil
import numpy as np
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
    elif isinstance(obj, (list, tuple)):
        return [convert_to_native(i) for i in obj]
    return obj


def _get_collection():
    client = MongoClient(settings.MONGO_URI)
    db = client[settings.DB_NAME]
    return client, db.analysis_jobs


def _map_candidates_to_frame_scores(candidates):
    """
    새 pipeline의 thumbnail_candidates[] → 기존 MongoDB frame_scores[] 스키마.
    프론트(RealResultViewV3/DetailModal)는 frame_scores 의 clip_score/importance_score/ocr_count 를
    3분할 점수 바에 사용. 프론트 무수정 유지 위해 동일 키 이름 보존.

    함정: pipeline.py 의 frame_meta.motion_score 는 실제로는 clip_score 값.
    pipeline.py build_frame_meta(motion_score=candidate.get('clip_score', 0.0)) 참조.
    """
    frame_scores = []
    for i, c in enumerate(candidates):
        meta = c.get("frame_meta", {})
        frame_scores.append({
            "timestamp": 0.0,
            "scene_index": i,
            "score": round(float(c.get("thumbnail_score", 0.0)), 4),
            # raw 값 (디버깅/안전망용 — 백엔드에서 breakdown 안 보낼 때 프론트 폴백)
            "clip_score": float(meta.get("motion_score", 0.0)),
            "importance_score": float(meta.get("importance_score", 0.0)),
            "ocr_count": int(meta.get("ocr_count", 0)),
            # 팀원 ML 인수인계 결정: 백엔드 단일 공식 (CLIP×0.5+Imp×0.4+OCR×0.1)
            # breakdown {clip, importance, ocr} → 프론트에서 그대로 표시 (만점 50/40/10)
            # raw {clip_score, importance_score, ocr_count} → 디버깅용
            "breakdown": c.get("breakdown"),
            "raw": c.get("raw"),
            "thumbnail_url": c.get("thumbnail_url"),
            "title_style": c.get("title_style"),
            "titles": c.get("titles", []),
        })
    return frame_scores


def _update_projects_on_failure(client_db_uri, db_name, project_id):
    """v12 7.3 권장 패치 — 실패 시 projects 컬렉션도 failed 동기화."""
    try:
        pc = MongoClient(client_db_uri)
        pd_db = pc[db_name]
        pd_db.projects.update_one(
            {"_id": ObjectId(project_id)},
            {"$set": {"status": "failed", "updated_at": datetime.utcnow()}}
        )
        pc.close()
    except Exception:
        pass


@celery_app.task(name="run_analysis_pipeline")
def run_analysis_pipeline(job_id: str, video_path: str):
    client, col = _get_collection()
    frames_dir = f"/tmp/frames_{job_id}"
    oid = ObjectId(job_id)

    try:
        # 1단계: 분석 시작
        col.update_one({"_id": oid}, {"$set": {
            "status": "processing",
            "pipeline_step": "scene_detect"
        }})

        # 2단계: 새 tnt_engine pipeline 호출 (1회)
        # 내부: Whisper → 1차 프레임 추출 → 기본 점수 → 2차 정밀(CLIP/importance/OCR)
        # → 최종 랭킹 → GPT-4o-mini 제목 생성 → CLIP 제목 재랭킹
        from app.tnt_engine.pipeline import process_video

        static_dir = "/app/static/thumbnails"
        os.makedirs(static_dir, exist_ok=True)

        result = process_video(
            video_path=video_path,
            output_dir=static_dir,
            frame_dir=frames_dir,
            job_id=str(job_id),
            interval_sec=5,
            top_stage2=10,
            top_thumbnails=3,
        )

        if not result.get("success"):
            raise RuntimeError(f"pipeline 실패: {result.get('message', 'unknown')}")

        # 2.5단계: 썸네일 후처리 — 보정 효과만 적용 (강조문구 X)
        # pipeline.py는 보정 없이 원본을 저장하므로 어댑터에서 후처리.
        # enhance_thumbnail_with_text(emphasis_text=None) → basic + vignette + face emphasis만.
        from app.tnt_engine.processing.thumbnail_enhancer import enhance_thumbnail_with_text
        print("[enhance] 보정 후처리 시작")
        for c in result.get("thumbnail_candidates", []):
            try:
                final_path = c.get("thumbnail_path")
                if final_path and os.path.exists(final_path):
                    enhance_thumbnail_with_text(
                        input_path=final_path,
                        output_path=final_path,
                        emphasis_text=None,
                    )
                    print(f"[enhance] OK: {final_path}")
                else:
                    print(f"[enhance] SKIP (파일 없음): {final_path}")
            except Exception as enhance_err:
                print(f"[enhance] FAIL (원본 유지): {enhance_err}")

        # 3단계: 결과 스키마 매핑
        candidates = result.get("thumbnail_candidates", [])
        frame_scores = _map_candidates_to_frame_scores(candidates)
        top_thumbnail_url = candidates[0].get("thumbnail_url") if candidates else None

        # 4단계: MongoDB 업데이트 (완료)
        col.update_one({"_id": oid}, {"$set": {
            "status": "done",
            "pipeline_step": "done",
            "completed_at": datetime.utcnow(),
            "result": convert_to_native({
                "scene_count": result.get("stage2_count", 0),
                "frame_count": result.get("frame_count", 0),
                "frame_scores": frame_scores,
                "top_thumbnail_url": top_thumbnail_url,
                # 프론트 호환: result.titles 는 평문 string list (DetailModal/RealResultViewV3 옛 가정)
                "titles": [t.get("title", "") if isinstance(t, dict) else str(t)
                           for t in result.get("titles", [])],
                # 원본 dict 형식은 별도 필드에 보존 (rank/clip_score 노출 필요할 때 사용)
                "titles_detailed": result.get("titles", []),
                "whisper_summary": result.get("whisper_summary", ""),
                "title_context": result.get("title_context", {}),
            })
        }})

        # 5단계: projects 컬렉션 동기화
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
        # v12 7.3 권장 패치 동시 적용
        try:
            job_doc = col.find_one({"_id": oid})
            if job_doc and job_doc.get("project_id"):
                _update_projects_on_failure(
                    settings.MONGO_URI,
                    settings.DB_NAME,
                    job_doc["project_id"]
                )
        except Exception:
            pass
        raise

    finally:
        if os.path.exists(video_path):
            os.remove(video_path)
        if os.path.exists(frames_dir):
            shutil.rmtree(frames_dir)
        client.close()
