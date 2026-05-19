# utils/title_context_builder.py
import re
from collections import Counter


def normalize_text(text):
    if not text:
        return ""

    text = str(text)
    text = re.sub(r"[\r\n\t]", " ", text)
    text = re.sub(r"[^가-힣a-zA-Z0-9\s!?.,]", " ", text)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def split_korean_sentences(text):
    text = normalize_text(text)
    if not text:
        return []

    parts = re.split(r"[.!?]+|\s{2,}", text)
    result = []

    for p in parts:
        p = normalize_text(p)
        if len(p) >= 4:
            result.append(p)

    return result


def korean_ratio(text):
    compact = re.sub(r"\s+", "", text)
    if not compact:
        return 0.0

    korean = len(re.findall(r"[가-힣]", compact))
    return korean / max(1, len(compact))


def repeated_phrase_score(text):
    words = text.split()
    if len(words) < 4:
        return 0.0

    counter = Counter(words)
    most = counter.most_common(1)[0][1]
    return most / len(words)


def is_bad_sentence(sentence):
    sentence = normalize_text(sentence)

    if len(sentence) < 4:
        return True

    if korean_ratio(sentence) < 0.45:
        return True

    if repeated_phrase_score(sentence) >= 0.45:
        return True

    # 너무 깨진 OCR/ASR 같은 패턴
    weird_alpha = re.findall(r"[a-zA-Z]{2,}", sentence)
    if len(weird_alpha) >= 2 and len(sentence) < 40:
        return True

    # 의미 없는 웃음 반복
    if re.fullmatch(r"[ㅋㅎ\s]+", sentence):
        return True

    return False

def clean_whisper_for_title(whisper_summary, max_sentences=10, max_chars=650):
    """
    제목 생성용 Whisper 정제.
    핵심:
    - 반복 발화 제거
    - 너무 깨진 문장 제거
    - 앞부분만 쓰지 않고 의미 있는 문장들을 압축
    """
    sentences = split_korean_sentences(whisper_summary)

    cleaned = []
    seen_core = set()

    for s in sentences:
        if is_bad_sentence(s):
            continue

        # 너무 긴 문장은 앞부분만 사용
        if len(s) > 90:
            s = s[:90].strip()

        # 반복 문장 제거용 핵심 키
        core = re.sub(r"\s+", "", s[:20])
        if core in seen_core:
            continue

        seen_core.add(core)
        cleaned.append(s)

        if len(cleaned) >= max_sentences:
            break

    if not cleaned:
        return normalize_text(whisper_summary)[:max_chars]

    return " ".join(cleaned)[:max_chars]


def should_use_ocr_for_title(ocr_texts):
    """
    OCR은 품질이 좋을 때만 제목 생성에 사용.
    깨진 OCR이 많으면 아예 제목 생성에서 제외.
    """
    if not ocr_texts:
        return False

    valid = 0
    total = 0

    for raw in ocr_texts:
        for s in split_korean_sentences(raw):
            total += 1
            if not is_bad_sentence(s):
                valid += 1

    if total == 0:
        return False

    quality = valid / total
    return quality >= 0.55


def clean_ocr_for_title(ocr_texts, max_items=3):
    if not should_use_ocr_for_title(ocr_texts):
        return []

    result = []

    for raw in ocr_texts or []:
        for s in split_korean_sentences(raw):
            if is_bad_sentence(s):
                continue

            if s not in result:
                result.append(s)

            if len(result) >= max_items:
                return result

    return result


def infer_context_tags(whisper_text="", ocr_texts=None, original_tags=None):
    ocr_texts = ocr_texts or []
    original_tags = original_tags or []

    text_blob = normalize_text(
        whisper_text + " " + " ".join(ocr_texts) + " " + " ".join(original_tags)
    )

    tags = []

    rules = [
        ("긴박한 상황", ["빨리", "급", "서둘", "긴급", "다급", "위기", "늦"]),
        ("예능/리액션", ["웃", "ㅋㅋ", "당황", "놀라", "반응", "장난", "소리"]),
        ("미션/도전", ["해야", "하겠습니다", "도전", "미션", "성공", "실패", "시작"]),
        ("갈등/오해", ["왜", "아니", "근데", "오해", "억울", "말도 안", "착각"]),
        ("대화 중심", ["말", "이야기", "질문", "대답", "왜요", "뭐야"]),
        ("일상 상황", ["오늘", "하루", "집", "앞", "평상시", "원래"]),
        ("먹방/음식", ["먹", "맛", "음식", "고기", "라면", "볶음", "식감"]),
        ("게임/플레이", ["게임", "플레이", "보스", "킬", "랭크", "공략"]),
        ("스포츠/승부", ["경기", "승부", "역전", "골", "선수"]),
    ]

    for tag, keys in rules:
        if any(k in text_blob for k in keys):
            tags.append(tag)

    for tag in original_tags:
        tag = normalize_text(tag)
        if tag and tag not in tags:
            tags.append(tag)

    if not tags:
        tags.append("흥미로운 상황")

    return tags[:5]


def build_title_context_pack(whisper_summary="", ocr_texts=None, context_tags=None):
    safe_whisper = clean_whisper_for_title(whisper_summary)
    safe_ocr = clean_ocr_for_title(ocr_texts or [])
    safe_tags = infer_context_tags(
        whisper_text=safe_whisper,
        ocr_texts=safe_ocr,
        original_tags=context_tags or []
    )

    return {
        "safe_whisper": safe_whisper,
        "safe_ocr_texts": safe_ocr,
        "safe_context_tags": safe_tags,
        "ocr_used_for_title": bool(safe_ocr)
    }