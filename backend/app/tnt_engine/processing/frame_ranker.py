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

    normalize_keys = [
        "importance_score",
        "clip_score",
        "brightness_score",
        "sharpness_score",
        "face_score",
        "text_density_score",
    ]

    for key in normalize_keys:
        minmax_normalize_features(feature_list, key)

    for f in feature_list:
        penalty = 0.0

        if f["brightness_score"] < 0.25:
            penalty += 0.08

        if f["sharpness_score"] < 50:
            penalty += 0.08

        f["final_score"] = (
            0.30 * f["importance_score_norm"] +
            0.25 * f["clip_score_norm"] +
            0.15 * f["face_score_norm"] +
            0.10 * f["sharpness_score_norm"] +
            0.10 * f["brightness_score_norm"] +
            0.10 * f["text_density_score_norm"] -
            penalty
        )

    feature_list.sort(key=lambda x: x["final_score"], reverse=True)
    return feature_list