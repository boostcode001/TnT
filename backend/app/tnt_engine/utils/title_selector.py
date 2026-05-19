def rank_titles_for_thumbnail(candidate_titles, frame_path, calculate_clip_score):
    scored_titles = []

    for title in candidate_titles:
        try:
            score = calculate_clip_score(frame_path, title)
            print(f"[Title-CLIP] \"{title}\" → {score}")
            scored_titles.append((title, score))
        except Exception as e:
            print(f"title clip error - {title}: {e}")

    scored_titles.sort(key=lambda x: x[1], reverse=True)
    return scored_titles