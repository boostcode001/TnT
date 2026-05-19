def extract_context_tags(transcript, ocr_texts):
    text = (transcript or "") + " " + " ".join(ocr_texts or [])
    tags = []

    laugh_keywords = ["하하", "웃", "예능", "재밌", "웃음"]
    mission_keywords = ["미션", "찾", "승부", "대결", "1위", "도전", "성공", "실패"]
    tension_keywords = ["빨리", "긴장", "급", "당황", "위험", "어떡", "큰일"]
    conversation_keywords = ["형", "야", "너", "왜", "진짜", "말", "들어"]

    if any(k in text for k in laugh_keywords):
        tags.append("유머/예능 분위기")

    if any(k in text for k in mission_keywords):
        tags.append("미션 또는 대결 요소")

    if any(k in text for k in tension_keywords):
        tags.append("긴박하거나 다급한 상황")

    if any(k in text for k in conversation_keywords):
        tags.append("인물 간 대화 중심 장면")

    if not tags:
        tags.append("상황 중심 영상")

    return tags[:4]