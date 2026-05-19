# utils/emphasis_generator.py
import random
import re


def clean_text(text):
    if not text:
        return ""
    text = re.sub(r"[^가-힣a-zA-Z0-9\s!?]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def detect_content_style(title="", whisper_summary="", ocr_texts=None):
    ocr_texts = ocr_texts or []
    merged = " ".join([
        clean_text(title),
        clean_text(whisper_summary),
        clean_text(" ".join(ocr_texts))
    ])

    mukbang_keys = ["먹", "맛", "식감", "낙지", "볶음", "고기", "라면", "국밥", "디저트", "음식", "맛집"]
    game_keys = ["게임", "보스", "킬", "랭크", "승리", "패배", "레벨", "공략", "플레이"]
    sports_keys = ["골", "경기", "승부", "선수", "축구", "야구", "농구", "스포츠", "역전"]
    talk_keys = ["인터뷰", "질문", "이야기", "고민", "생각", "대화", "썰"]
    reaction_keys = ["반응", "놀람", "충격", "대박", "소름", "웃긴", "미쳤", "레전드"]

    if any(k in merged for k in mukbang_keys):
        return "mukbang"
    if any(k in merged for k in game_keys):
        return "game"
    if any(k in merged for k in sports_keys):
        return "sports"
    if any(k in merged for k in talk_keys):
        return "talk"
    if any(k in merged for k in reaction_keys):
        return "reaction"

    return "general"


def remove_duplicate_with_ocr(candidates, ocr_texts):
    cleaned = []
    ocr_joined = " ".join(ocr_texts or [])

    for c in candidates:
        if not c:
            continue

        c = c.strip()

        if len(c) < 3:
            continue

        # 화면 자막과 너무 비슷하면 제거
        if c in ocr_joined:
            continue

        # 너무 긴 문구 제거
        if len(c) > 12:
            continue

        if c not in cleaned:
            cleaned.append(c)

    return cleaned


def extract_keyword_hint(title="", whisper_summary="", ocr_texts=None):
    text = " ".join([
        clean_text(title),
        clean_text(whisper_summary),
        clean_text(" ".join(ocr_texts or []))
    ])

    priority_words = [
        "비밀", "충격", "반전", "진짜", "역대급", "레전드",
        "맛", "식감", "낙지", "고기", "라면",
        "승부", "역전", "실패", "성공",
        "고백", "질문", "반응"
    ]

    for word in priority_words:
        if word in text:
            return word

    return ""


def generate_emphasis_candidates(
    title="",
    whisper_summary="",
    ocr_texts=None,
    style=None,
    seed=None
):
    if seed is not None:
        random.seed(seed)

    ocr_texts = ocr_texts or []

    if style is None or style == "auto":
        style = detect_content_style(title, whisper_summary, ocr_texts)

    keyword = extract_keyword_hint(title, whisper_summary, ocr_texts)

    # 너무 특정 장르에 과적합되지 않는 안전한 범용 문구
    general = [
        "이 장면 뭐야",
        "진짜 이건 봐야 함",
        "순간 분위기 반전",
        "여기서 터졌다",
        "이건 예상 못했다",
        "반응이 진짜다",
        "표정이 다 했다",
        "이 순간 레전드",
        "갑자기 분위기 뭐야",
        "진짜 당황했다",
    ]

    mukbang = [
        "비주얼부터 반칙",
        "한입부터 다르다",
        "식감이 미쳤다",
        "이건 못 참지",
        "먹는 순간 끝",
        "진짜 맛있겠다",
        "침샘 폭발",
        "이 조합 뭐야",
    ]

    reaction = [
        "반응이 찐이다",
        "표정이 말해줌",
        "진짜 놀랐다",
        "여기서 터짐",
        "갑자기 정적",
        "분위기 반전",
        "이건 못 숨김",
    ]

    talk = [
        "말 속에 답 있다",
        "진짜 속마음",
        "분위기 묘해짐",
        "이 말이 핵심",
        "갑자기 진지함",
        "생각보다 솔직함",
    ]

    game = [
        "여기서 승부 갈림",
        "이 플레이 뭐야",
        "진짜 아슬했다",
        "한 끗 차이",
        "이건 레전드",
        "순간 판단 미쳤다",
    ]

    sports = [
        "승부가 갈렸다",
        "이 순간 역전",
        "진짜 아슬했다",
        "분위기 뒤집힘",
        "여기서 터졌다",
        "한 장면으로 끝",
    ]

    style_map = {
        "mukbang": mukbang,
        "reaction": reaction,
        "talk": talk,
        "game": game,
        "sports": sports,
        "general": general,
    }

    candidates = []

    # 1순위: 장르 문구
    candidates.extend(style_map.get(style, general))

    # 2순위: 범용 문구 섞기
    candidates.extend(general)

    # 3순위: 키워드 기반 문구
    if keyword:
        keyword_templates = [
            f"{keyword} 진짜다",
            f"{keyword} 미쳤다",
            f"{keyword} 뭐야",
        ]
        candidates.extend(keyword_templates)

    candidates = remove_duplicate_with_ocr(candidates, ocr_texts)

    if not candidates:
        candidates = general

    random.shuffle(candidates)
    return candidates[:8]


def select_best_emphasis(
    title="",
    whisper_summary="",
    ocr_texts=None,
    style=None,
    seed=None
):
    candidates = generate_emphasis_candidates(
        title=title,
        whisper_summary=whisper_summary,
        ocr_texts=ocr_texts,
        style=style,
        seed=seed
    )

    # 너무 과한 문구보다는 범용성 높은 문구 우선
    bad_words = ["개쩐다", "미친놈", "ㅈ", "존나", "개웃"]
    filtered = []

    for c in candidates:
        if any(b in c for b in bad_words):
            continue
        filtered.append(c)

    if not filtered:
        filtered = candidates

    return filtered[0]