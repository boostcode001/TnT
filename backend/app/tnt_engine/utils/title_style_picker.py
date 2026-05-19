import re


def _count_hits(text, keywords):
    return sum(1 for kw in keywords if kw in text)


def _has_score_pattern(text):
    # 예: 1-0, 2:1, 3 : 2
    return bool(re.search(r"\b\d+\s*[-:]\s*\d+\b", text))


def pick_title_style(candidate, whisper_summary="", ocr_texts=None, context_tags=None):
    """
    범용 장르/카테고리 기반 제목 스타일 선택
    반환값 예:
    - reaction_entertainment
    - sports
    - gaming
    - vlog_lifestyle
    - food
    - music_performance
    - news_info
    - education_howto
    - interview_talk
    - travel_outdoor
    - tense
    - meme
    - general
    """
    ocr_texts = ocr_texts or []
    context_tags = context_tags or []

    text = ((whisper_summary or "") + " " + " ".join(ocr_texts) + " " + " ".join(context_tags)).lower()

    face_score = candidate.get("face_score", 0.0)
    brightness = candidate.get("brightness_score", 0.5)
    clip_score = candidate.get("clip_score", 0.0)
    importance_score = candidate.get("importance_score", 0.0)
    text_density = candidate.get("text_density_score", 1.0)

    sports_terms = [
        "vs", "전반", "후반", "경기", "골", "하이라이트", "중계", "선수",
        "리그", "컵", "결승", "준결승", "8강", "16강", "승부", "pk", "세트", "득점"
    ]
    gaming_terms = [
        "레벨", "보스", "킬", "데미지", "아이템", "스킬", "랭크", "매치", "게임",
        "플레이", "공략", "챌린지", "클리어", "캐릭터", "서바이벌", "배그", "롤", "fps"
    ]
    vlog_terms = [
        "일상", "브이로그", "하루", "오늘", "준비", "출근", "퇴근", "집", "카페",
        "쇼핑", "루틴", "주말", "기록"
    ]
    food_terms = [
        "먹방", "맛집", "음식", "요리", "먹어", "먹기", "식당", "레시피", "한입",
        "매운맛", "디저트", "리뷰", "배달"
    ]
    music_terms = [
        "노래", "가사", "뮤직", "라이브", "공연", "무대", "보컬", "랩", "댄스",
        "cover", "커버", "퍼포먼스", "콘서트", "음악"
    ]
    news_info_terms = [
        "속보", "뉴스", "보도", "발표", "정리", "이슈", "브리핑", "사건", "논란",
        "분석", "전망", "현황", "업데이트"
    ]
    edu_terms = [
        "강의", "설명", "정리", "개념", "공부", "학습", "가이드", "튜토리얼",
        "사용법", "방법", "팁", "설정", "비교", "원리"
    ]
    interview_terms = [
        "인터뷰", "대화", "토크", "질문", "답변", "이야기", "썰", "토론",
        "게스트", "출연", "진행", "위원"
    ]
    travel_terms = [
        "여행", "숙소", "호텔", "공항", "비행기", "해외", "국내", "풍경",
        "코스", "투어", "관광", "캠핑", "바다", "산", "드라이브"
    ]
    reaction_terms = [
        "왜", "뭐야", "진짜", "당황", "웃", "형", "야", "반응", "표정", "리액션",
        "어이", "미쳤", "실화", "웃참", "터짐"
    ]
    tense_terms = [
        "긴장", "위험", "급", "당황", "어떡", "큰일", "실수", "사고", "망함", "압박"
    ]

    sports_score = _count_hits(text, sports_terms) + (2 if _has_score_pattern(text) else 0)
    gaming_score = _count_hits(text, gaming_terms)
    vlog_score = _count_hits(text, vlog_terms)
    food_score = _count_hits(text, food_terms)
    music_score = _count_hits(text, music_terms)
    news_score = _count_hits(text, news_info_terms)
    edu_score = _count_hits(text, edu_terms)
    interview_score = _count_hits(text, interview_terms)
    travel_score = _count_hits(text, travel_terms)
    reaction_score = _count_hits(text, reaction_terms)
    tense_score = _count_hits(text, tense_terms)

    # 1. 스포츠
    if sports_score >= 2:
        return "sports"

    # 2. 게임
    if gaming_score >= 2:
        return "gaming"

    # 3. 먹방/요리
    if food_score >= 2:
        return "food"

    # 4. 음악/퍼포먼스
    if music_score >= 2:
        return "music_performance"

    # 5. 뉴스/시사/정보형 이슈
    if news_score >= 2:
        return "news_info"

    # 6. 강의/설명/튜토리얼
    if edu_score >= 2:
        return "education_howto"

    # 7. 여행/야외
    if travel_score >= 2:
        return "travel_outdoor"

    # 8. 인터뷰/토크
    if interview_score >= 2 or ("인물 간 대화 중심 장면" in context_tags and face_score < 0.55):
        return "interview_talk"

    # 9. 브이로그/라이프스타일
    if vlog_score >= 2:
        return "vlog_lifestyle"

    # 10. 리액션/예능
    if face_score >= 0.6 and (reaction_score >= 2 or clip_score >= 20):
        return "reaction_entertainment"

    # 11. 긴장/이상상황
    if tense_score >= 2 or (importance_score >= 0.7 and brightness < 0.5):
        return "tense"

    # 12. 가볍고 밈스러운 기본값
    if face_score >= 0.45:
        return "meme"

    # 13. 진짜 아무 쪽도 아니면 일반형
    return "general"