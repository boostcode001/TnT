import os
import shutil
import cv2
import numpy as np

from app.tnt_engine.processing.frame_extract import extract_frames, refine_thumbnail_frame
from app.tnt_engine.processing.ocr_extract import extract_text
from app.tnt_engine.processing.frame_features import extract_basic_frame_features, extract_full_frame_features
from app.tnt_engine.processing.frame_ranker import rank_basic_frames, rank_full_frames
from app.tnt_engine.processing.whisper_extract import extract_transcript, build_global_video_summary

from app.tnt_engine.models.clip_model import calculate_clip_score
from app.tnt_engine.models.videomae_model import calculate_importance

from app.tnt_engine.utils.text_cleaner import clean_ocr_texts
from app.tnt_engine.utils.context_tags import extract_context_tags
from app.tnt_engine.utils.title_filter import filter_titles
from app.tnt_engine.utils.title_generator import generate_title_candidates
from app.tnt_engine.utils.title_selector import rank_titles_for_thumbnail
from app.tnt_engine.utils.title_style_picker import pick_title_style
from app.tnt_engine.utils.ocr_boxes import extract_ocr_boxes
from app.tnt_engine.utils.title_context_builder import build_title_context_pack


def normalize_style(title_style, whisper_summary="", context_tags=None, top_title="", ocr_texts=None):
    context_tags = context_tags or []
    ocr_texts = ocr_texts or []

    text_blob = " ".join(context_tags) + " " + " ".join(ocr_texts) + " " + whisper_summary + " " + top_title

    if any(k in text_blob for k in ["먹", "맛", "식감", "음식", "고기", "라면", "볶음", "국물", "디저트"]):
        return "mukbang"

    if any(k in text_blob for k in ["경기", "승부", "역전", "골", "선수", "축구", "야구", "농구"]):
        return "sports"

    if any(k in text_blob for k in ["게임", "플레이", "보스", "랭크", "킬", "공략"]):
        if not any(k in text_blob for k in ["대화", "예능", "웃", "당황", "일상", "브이로그"]):
            return "game"

    if any(k in text_blob for k in ["인터뷰", "질문", "이야기", "대화", "고민", "생각"]):
        return "talk"

    if any(k in text_blob for k in ["놀라", "당황", "웃", "화", "억울", "반응", "소름", "긴박", "다급"]):
        return "reaction"

    if title_style in ["mukbang", "sports", "game"]:
        return title_style

    if title_style in ["reaction_entertainment", "reaction"]:
        return "reaction"

    if title_style in ["interview_talk", "talk"]:
        return "talk"

    return "reaction"


def build_frame_meta(image, ocr_boxes=None, genre="reaction", motion_score=0.0, importance_score=0.0):
    brightness = float(np.mean(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)))

    return {
        "ocr_count": len(ocr_boxes or []),
        "motion_score": float(motion_score),
        "importance_score": float(importance_score),
        "brightness": brightness,
        "genre": genre
    }


def make_static_url(path):
    path = path.replace("\\", "/")
    idx = path.find("/static/")
    if idx != -1:
        return path[idx:]
    return path


def process_video(
    video_path,
    output_dir=None,
    frame_dir=None,
    job_id=None,
    interval_sec=5,
    top_stage2=10,
    top_thumbnails=3
):
    base_dir = os.path.dirname(os.path.abspath(__file__))

    if output_dir is None:
        output_dir = os.path.join(base_dir, "results")

    if frame_dir is None:
        frame_dir = os.path.join(base_dir, "frames")

    os.makedirs(output_dir, exist_ok=True)
    os.makedirs(frame_dir, exist_ok=True)

    video_name = os.path.splitext(os.path.basename(video_path))[0]
    prefix = job_id if job_id else video_name

    print(f"\n===== TnT 처리 시작: {video_name} =====")

    transcript = extract_transcript(video_path)

    whisper_summary = build_global_video_summary(
        transcript,
        max_chunks=10,
        max_chars=None
    )

    print("Whisper 전체 기반 요약:", whisper_summary[:200] if whisper_summary else "없음")

    frame_paths, frame_infos = extract_frames(
        video_path,
        output_folder=frame_dir,
        interval_sec=interval_sec
    )

    if not frame_paths:
        return {
            "success": False,
            "message": "추출된 프레임이 없습니다.",
            "video_name": video_name,
            "thumbnail_candidates": [],
            "titles": []
        }

    basic_features = []
    frame_info_map = {item["frame_path"]: item for item in frame_infos}

    for idx, frame_path in enumerate(frame_paths):
        if idx % 20 == 0:
            print(f"1차 분석 진행률: {idx}/{len(frame_paths)}")

        feature = extract_basic_frame_features(frame_path)

        if feature is not None:
            info = frame_info_map.get(frame_path)
            if info is not None:
                feature["frame_idx"] = info["frame_idx"]
            basic_features.append(feature)

    ranked_basic = rank_basic_frames(basic_features)

    if not ranked_basic:
        return {
            "success": False,
            "message": "1차 분석 결과가 없습니다.",
            "video_name": video_name,
            "thumbnail_candidates": [],
            "titles": []
        }

    stage2_candidates = ranked_basic[:top_stage2]

    full_features = []
    all_ocr_texts = []

    clip_prompt = (
        "high impact youtube thumbnail, clear main subject, emotional moment, "
        "interesting scene, viral video, social media thumbnail"
    )

    ocr_meta_map = {}

    for idx, item in enumerate(stage2_candidates):
        frame_path = item["frame_path"]
        print(f"2차 분석 {idx + 1}/{len(stage2_candidates)} - {os.path.basename(frame_path)}")

        try:
            importance_score = calculate_importance(frame_path)
            if isinstance(importance_score, dict):
                importance_score = importance_score.get("score", 0.0)
        except Exception as e:
            print(f"importance error - {frame_path}: {e}")
            importance_score = 0.0

        try:
            clip_score = calculate_clip_score(frame_path, clip_prompt)
        except Exception as e:
            print(f"CLIP error - {frame_path}: {e}")
            clip_score = 0.0

        ocr_text = ""
        ocr_boxes = []

        try:
            ocr_result = extract_text(frame_path)

            if isinstance(ocr_result, list):
                pieces = []
                for entry in ocr_result:
                    if isinstance(entry, (list, tuple)) and len(entry) >= 2:
                        pieces.append(str(entry[1]))
                    else:
                        pieces.append(str(entry))
                ocr_text = " ".join(pieces)
            else:
                ocr_text = str(ocr_result)

            ocr_boxes = extract_ocr_boxes(ocr_result)

        except Exception as e:
            print(f"OCR error - {frame_path}: {e}")
            ocr_text = ""
            ocr_boxes = []

        feature = extract_full_frame_features(
            frame_path=frame_path,
            importance_score=importance_score,
            clip_score=clip_score,
            ocr_text=ocr_text
        )

        if feature is not None:
            feature["frame_idx"] = item.get("frame_idx", 0)
            full_features.append(feature)
            all_ocr_texts.append(ocr_text)

            ocr_meta_map[frame_path] = {
                "ocr_text": ocr_text,
                "ocr_boxes": ocr_boxes
            }

    ranked_full = rank_full_frames(full_features)

    if not ranked_full:
        return {
            "success": False,
            "message": "선택 가능한 프레임이 없습니다.",
            "video_name": video_name,
            "thumbnail_candidates": [],
            "titles": []
        }

    cleaned_ocr_texts = clean_ocr_texts(all_ocr_texts)
    raw_context_tags = extract_context_tags(whisper_summary, cleaned_ocr_texts)

    title_context_pack = build_title_context_pack(
        whisper_summary=whisper_summary,
        ocr_texts=cleaned_ocr_texts,
        context_tags=raw_context_tags
    )

    safe_whisper_summary = title_context_pack["safe_whisper"]
    safe_ocr_texts = title_context_pack["safe_ocr_texts"]
    safe_context_tags = title_context_pack["safe_context_tags"]

    top_thumbnail_candidates = ranked_full[:top_thumbnails]
    final_results = []
    all_titles_flat = []

    for i, candidate in enumerate(top_thumbnail_candidates, 1):
        frame_path = candidate["frame_path"]
        center_frame_idx = candidate.get("frame_idx", 0)

        raw_thumbnail_path = os.path.join(output_dir, f"{prefix}_thumbnail_candidate_{i}_raw.jpg")
        final_thumbnail_path = os.path.join(output_dir, f"{prefix}_thumbnail_candidate_{i}.jpg")

        refined_path, refined_score = refine_thumbnail_frame(
            video_path=video_path,
            center_frame_idx=center_frame_idx,
            output_path=raw_thumbnail_path,
            sample_step=3,
            window_frames=24
        )

        if refined_path is None:
            shutil.copy(frame_path, raw_thumbnail_path)

        candidate_ocr_boxes = ocr_meta_map.get(frame_path, {}).get("ocr_boxes", [])

        frame_descriptions = [
            f"{os.path.basename(candidate['frame_path'])} | "
            f"importance={candidate['importance_score']:.3f}, "
            f"clip={candidate['clip_score']:.3f}"
        ]

        title_style = pick_title_style(
            candidate,
            whisper_summary=safe_whisper_summary,
            ocr_texts=safe_ocr_texts,
            context_tags=safe_context_tags
        )

        candidate_titles = generate_title_candidates(
            frame_descriptions=frame_descriptions,
            ocr_texts=safe_ocr_texts,
            whisper_summary=safe_whisper_summary,
            context_tags=safe_context_tags,
            title_style=title_style,
            n=5
        )

        candidate_titles = filter_titles(candidate_titles)

        ranked_titles = rank_titles_for_thumbnail(
            candidate_titles=candidate_titles,
            frame_path=raw_thumbnail_path,
            calculate_clip_score=calculate_clip_score
        )

        ranked_titles = ranked_titles[:5]
        top_title = ranked_titles[0][0] if ranked_titles else ""

        normalized_style = normalize_style(
            title_style=title_style,
            whisper_summary=safe_whisper_summary,
            context_tags=safe_context_tags,
            top_title=top_title,
            ocr_texts=safe_ocr_texts
        )

        image = cv2.imread(raw_thumbnail_path)
        if image is None:
            print(f"썸네일 이미지 로드 실패: {raw_thumbnail_path}")
            continue

        frame_meta = build_frame_meta(
            image=image,
            ocr_boxes=candidate_ocr_boxes,
            genre=normalized_style,
            motion_score=candidate.get("clip_score", 0.0),
            importance_score=candidate.get("importance_score", 0.0)
        )

        final_image = image.copy()
        cv2.imwrite(final_thumbnail_path, final_image)

        titles_payload = [
            {
                "rank": idx,
                "title": title,
                "clip_score": float(score)
            }
            for idx, (title, score) in enumerate(ranked_titles, 1)
        ]

        all_titles_flat.extend(titles_payload)

        final_results.append({
            "rank": i,
            "thumbnail_path": final_thumbnail_path,
            "thumbnail_url": make_static_url(final_thumbnail_path),
            "raw_thumbnail_path": raw_thumbnail_path,
            "thumbnail_score": float(candidate.get("final_score", 0.0)),
            "breakdown": candidate.get("breakdown"),
            "raw": candidate.get("raw"),
            "title_style": normalized_style,
            "titles": titles_payload,
            "frame_meta": frame_meta
        })

    return {
        "success": True,
        "message": "TnT 분석 완료",
        "video_name": video_name,
        "frame_count": len(frame_paths),
        "stage2_count": len(stage2_candidates),
        "whisper_summary": whisper_summary,
        "title_context": {
            "safe_whisper": safe_whisper_summary,
            "safe_ocr_texts": safe_ocr_texts,
            "safe_context_tags": safe_context_tags,
            "ocr_used_for_title": title_context_pack.get("ocr_used_for_title", False)
        },
        "thumbnail_candidates": final_results,
        "titles": all_titles_flat[:5]
    }