def detect_content_category(context_tags, whisper_summary):
    """
    범용 카테고리 판별
    """
    text = ((whisper_summary or "") + " " + " ".join(context_tags or [])).lower()

    sports_terms = [
        "경기", "선수", "골", "팀", "전반", "후반", "중계", "하이라이트",
        "리그", "컵", "승부", "스코어", "득점", "결승", "8강", "16강", "매치"
    ]
    gaming_terms = [
        "게임", "킬", "보스", "레벨", "스킬", "아이템", "랭크", "매치",
        "클리어", "공략", "챌린지", "캐릭터", "서바이벌", "플레이"
    ]
    food_terms = [
        "먹", "맛", "요리", "식당", "메뉴", "한입", "리뷰", "배달", "먹방",
        "맛집", "레시피", "디저트", "식감"
    ]
    music_terms = [
        "노래", "무대", "가수", "보컬", "랩", "댄스", "라이브", "공연",
        "퍼포먼스", "콘서트", "음악", "cover", "커버"
    ]
    education_terms = [
        "설명", "방법", "정리", "강의", "가이드", "튜토리얼", "사용법",
        "팁", "원리", "비교", "개념", "학습", "공부"
    ]
    talk_terms = [
        "인터뷰", "대화", "질문", "답변", "토크", "이야기", "게스트",
        "출연", "토론", "썰", "해설", "위원"
    ]
    travel_terms = [
        "여행", "풍경", "장소", "숙소", "호텔", "공항", "비행기", "투어",
        "관광", "해외", "국내", "캠핑", "드라이브", "뷰"
    ]

    if sum(term in text for term in sports_terms) >= 2:
        return "sports"
    if sum(term in text for term in gaming_terms) >= 2:
        return "gaming"
    if sum(term in text for term in food_terms) >= 2:
        return "food"
    if sum(term in text for term in music_terms) >= 2:
        return "music"
    if sum(term in text for term in education_terms) >= 2:
        return "education"
    if sum(term in text for term in talk_terms) >= 2:
        return "talk"
    if sum(term in text for term in travel_terms) >= 2:
        return "travel"

    return "entertainment"


CATEGORY_TEXT = {
    "entertainment": [
        "왜 저래",
        "실화냐?",
        "분위기 뭐임",
        "갑자기 왜",
        "표정 뭐야"
    ],
    "sports": [
        "분위기 바뀜",
        "흐름 갈림",
        "이 장면",
        "승부처",
        "레전드각"
    ],
    "gaming": [
        "이게 되네",
        "여기서?",
        "뒤집혔다",
        "클러치",
        "레전드각"
    ],
    "food": [
        "이건 못 참지",
        "맛 뭐임?",
        "한입컷",
        "이건 된다",
        "반응 옴"
    ],
    "music": [
        "분위기 미쳤다",
        "무대 찢었다",
        "몰입감 뭐야",
        "소름인데",
        "이건 된다"
    ],
    "education": [
        "핵심만",
        "이거면 됨",
        "바로 이해",
        "포인트는",
        "쉽게 정리"
    ],
    "talk": [
        "이 말 뭐야",
        "의외인데?",
        "분위기 바뀜",
        "이건 크다",
        "답변 뭐야"
    ],
    "travel": [
        "여기 뭐임",
        "분위기 좋다",
        "가볼만함",
        "뷰 미쳤다",
        "생각보다 좋음"
    ],
}

STYLE_BONUS = {
    "reaction": [
        "왜 저래",
        "표정 뭐임",
        "실화냐?"
    ],
    "reaction_entertainment": [
        "왜 저래",
        "표정 뭐임",
        "실화냐?"
    ],
    "meme": [
        "이건 못 참지",
        "뭐임 이거",
        "레전드 찍음"
    ],
    "tense": [
        "갑자기 왜",
        "이상한데?",
        "큰일 났다"
    ],
    "sports": [
        "승부처",
        "분위기 바뀜"
    ],
    "gaming": [
        "레전드각",
        "뒤집혔다"
    ],
    "food": [
        "맛 뭐임?",
        "한입컷"
    ],
    "music_performance": [
        "무대 찢었다",
        "소름인데"
    ],
    "news_info": [
        "핵심 정리",
        "지금 중요"
    ],
    "education_howto": [
        "핵심만",
        "바로 이해"
    ],
    "interview_talk": [
        "답변 뭐야",
        "의외인데?"
    ],
    "travel_outdoor": [
        "뷰 미쳤다",
        "분위기 좋다"
    ],
    "general": [
        "실화냐?",
        "이게 뭐야"
    ]
}


def _safe_texts(items):
    out = []
    for text in items:
        if not text:
            continue
        text = text.strip()
        if len(text) > 10:
            continue
        if text.endswith("다") or text.endswith("요"):
            continue
        if text not in out:
            out.append(text)
    return out


def _contains_any(text, keywords):
    return any(k in text for k in keywords)


def _pick_by_rules(category, title_style, top_title, context_tags, whisper_summary):
    text = ((top_title or "") + " " + (whisper_summary or "") + " " + " ".join(context_tags or [])).lower()

    # 카테고리별 우선 규칙
    if category == "food":
        if _contains_any(text, ["맵", "매운", "화끈", "얼큰"]):
            return "이건 쎄다"
        if _contains_any(text, ["식감", "쫄깃", "통통", "바삭", "부드럽"]):
            return "식감 뭐임?"
        if _contains_any(text, ["맛", "맛있", "맛집"]):
            return "맛 뭐임?"
        return "이건 못 참지"

    if category == "sports":
        if _contains_any(text, ["골", "득점", "선제"]):
            return "여기서 터짐"
        if _contains_any(text, ["전반", "후반", "스코어"]):
            return "흐름 갈림"
        if _contains_any(text, ["승부", "결승", "8강", "16강"]):
            return "승부처"
        return "분위기 바뀜"

    if category == "gaming":
        if _contains_any(text, ["역전", "뒤집", "반전"]):
            return "뒤집혔다"
        if _contains_any(text, ["킬", "클러치", "마무리"]):
            return "클러치"
        if _contains_any(text, ["보스", "공략", "클리어"]):
            return "여기서?"
        return "레전드각"

    if category == "music":
        if _contains_any(text, ["무대", "공연", "라이브"]):
            return "무대 찢었다"
        if _contains_any(text, ["보컬", "가창", "노래"]):
            return "소름인데"
        return "분위기 미쳤다"

    if category == "education":
        if _contains_any(text, ["핵심", "정리", "포인트"]):
            return "핵심만"
        if _contains_any(text, ["방법", "사용법", "가이드"]):
            return "이거면 됨"
        return "바로 이해"

    if category == "talk":
        if _contains_any(text, ["답변", "질문"]):
            return "답변 뭐야"
        if _contains_any(text, ["대화", "토크", "이야기"]):
            return "이 말 뭐야"
        return "의외인데?"

    if category == "travel":
        if _contains_any(text, ["뷰", "풍경"]):
            return "뷰 미쳤다"
        if _contains_any(text, ["숙소", "호텔", "장소"]):
            return "여기 뭐임"
        return "분위기 좋다"

    # entertainment / general
    if "reaction" in title_style:
        if _contains_any(text, ["당황", "표정", "반응"]):
            return "표정 뭐야"
        if _contains_any(text, ["웃", "웃참", "터짐"]):
            return "실화냐?"
        return "왜 저래"

    if "tense" in title_style:
        if _contains_any(text, ["긴장", "압박", "위험", "실수"]):
            return "큰일 났다"
        return "갑자기 왜"

    if "meme" in title_style:
        if _contains_any(text, ["조합", "분위기", "레전드"]):
            return "이건 못 참지"
        return "뭐임 이거"

    return "실화냐?"


def generate_emphasis_text(
    top_title,
    context_tags,
    whisper_summary="",
    title_style="general"
):
    """
    다음 우선순위로 강조문구 선정:
    1. 카테고리 판별
    2. 카테고리별 규칙 기반 선택
    3. 스타일 보정
    4. fallback
    """
    category = detect_content_category(context_tags, whisper_summary)

    picked = _pick_by_rules(
        category=category,
        title_style=title_style,
        top_title=top_title,
        context_tags=context_tags,
        whisper_summary=whisper_summary
    )

    if picked:
        return picked

    base = _safe_texts(CATEGORY_TEXT.get(category, CATEGORY_TEXT["entertainment"]))
    bonus = _safe_texts(STYLE_BONUS.get(title_style, []))

    if base:
        return base[0]
    if bonus:
        return bonus[0]

    return "실화냐?"