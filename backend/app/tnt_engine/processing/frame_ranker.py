def minmax_normalize_features(feature_list, key):
    values = [f[key] for f in feature_list]
    min_val = min(values)
    max_val = max(values)

    for f in feature_list:
        if max_val - min_val == 0:
            f[f"{key}_norm"] = 0.0
        else:
            f[f"{key}_norm"] = (f[key] - min_val) / (max_val - min_val)


def rank_basic_frames(feature_list):
    if not feature_list:
        return []

    normalize_keys = [
        "brightness_score",
        "sharpness_score",
        "face_score",
    ]

    for key in normalize_keys:
        minmax_normalize_features(feature_list, key)

    for f in feature_list:
        penalty = 0.0

        if f["brightness_score"] < 0.25:
            penalty += 0.08

        if f["sharpness_score"] < 50:
            penalty += 0.08

        f["basic_score"] = (
            0.40 * f["face_score_norm"] +
            0.35 * f["sharpness_score_norm"] +
            0.25 * f["brightness_score_norm"] -
            penalty
        )

    feature_list.sort(key=lambda x: x["basic_score"], reverse=True)
    return feature_list


def rank_full_frames(feature_list):
    if not feature_list:
        return []

    for f in feature_list:
        # -----------------------------
        # RAW 값
        # -----------------------------
        clip_raw = float(f.get("clip_score", 0.0))
        importance_raw = float(f.get("importance_score", 0.0))

        ocr_text = str(f.get("ocr_text", "") or "")
        ocr_count = len(ocr_text.strip())

        # -----------------------------
        # Normalize
        # -----------------------------
        clip_norm = min(clip_raw / 30.0, 1.0)

        # importance는 현재 모델 출력 스케일 기준
        importance_norm = min(importance_raw / 2.0, 1.0)

        ocr_norm = min(ocr_count / 50.0, 1.0)

        # -----------------------------
        # Breakdown (50 / 40 / 10)
        # -----------------------------
        clip_part = round(clip_norm * 50)
        importance_part = round(importance_norm * 40)
        ocr_part = round(ocr_norm * 10)

        # -----------------------------
        # breakdown 저장
        # -----------------------------
        f["breakdown"] = {
            "clip": clip_part,
            "importance": importance_part,
            "ocr": ocr_part,
        }

        # -----------------------------
        # raw 디버깅용 저장
        # -----------------------------
        f["raw"] = {
            "clip_score": clip_raw,
            "importance_score": importance_raw,
            "ocr_count": ocr_count,
        }

        # -----------------------------
        # 최종 점수 (0~1)
        # -----------------------------
        total_score = clip_part + importance_part + ocr_part
        f["final_score"] = total_score / 100.0

        # 확인용 로그, 정상 확인 후 삭제 가능
        print("[score breakdown]", f["breakdown"], "final:", f["final_score"])

    # -----------------------------
    # 정렬
    # -----------------------------
    feature_list.sort(
        key=lambda x: x["final_score"],
        reverse=True
    )

    return feature_list
