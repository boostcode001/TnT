import os
from dotenv import load_dotenv
from openai import OpenAI

# 환경변수 로드
load_dotenv()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


# ---------------------------------
# 1️⃣ 음성 하이라이트 추출
# ---------------------------------
def extract_voice_highlights(transcript):
    if not transcript or len(transcript.strip()) < 20:
        return []

    prompt = f"""
다음은 영상의 전체 음성 내용이다.

이 중에서:
- 감정이 폭발하는 순간
- 긴장감이 높은 장면
- 반전이나 결정적 순간
- 강한 표현이 있는 문장

핵심 문장 5개만 추출하라.
설명 없이 문장만 출력.

음성:
{transcript[:3000]}
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.3
    )

    text = response.choices[0].message.content.strip()

    highlights = [
        line.strip("- ").strip()
        for line in text.split("\n")
        if line.strip()
    ]

    return highlights[:5]


# ---------------------------------
# 2️⃣ scene1 핵심 내용 추출
# ---------------------------------
def extract_scene1_focus(frame_descriptions):
    if isinstance(frame_descriptions, list):
        if not frame_descriptions:
            return ""
        scene1_text = frame_descriptions[0]
    else:
        scene1_text = str(frame_descriptions)

    prompt = f"""
다음은 영상에서 가장 점수가 높은 핵심 장면(scene1) 정보다.

{scene1_text}

이 장면의 핵심 내용을 15~30자 정도로 한 줄 요약하라.
과장 없이, 장면의 본질이 드러나게 작성하라.
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.4
    )

    return response.choices[0].message.content.strip()


# ---------------------------------
# 3️⃣ 핵심 순간 압축 요약
# ---------------------------------
def generate_core_moment(frame_desc, voice_highlights, scene1_focus=""):
    prompt = f"""
다음은 영상의 장면 분석과 음성 하이라이트이다.

[장면 분석]
{frame_desc}

[음성 하이라이트]
{voice_highlights}

[가장 중요한 장면(scene1) 핵심]
{scene1_focus}

이 영상에서 가장 임팩트 있는 순간을
감정 중심으로 20~40자 한 문장으로 요약하라.

조건:
- scene1의 핵심이 반드시 반영되어야 함
- 음성에서 느껴지는 긴장감이나 갈등도 반영
- 설명형보다 클릭하고 싶게 작성
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7
    )

    return response.choices[0].message.content.strip()


# ---------------------------------
# 4️⃣ 제목 점수 계산
# ---------------------------------
def score_titles(titles, keywords, scene1_focus=""):
    scores = []

    trigger_words = [
        "충격", "결국", "미쳤다", "실화", "소름",
        "대반전", "긴장", "폭발", "레전드", "논란"
    ]

    for title in titles:
        score = 0

        # 키워드 포함 점수
        for k in keywords:
            if k and k in title:
                score += 2

        # scene1 핵심 포함 보너스
        if scene1_focus:
            for token in scene1_focus.split():
                if token and token in title:
                    score += 2

        # 길이 점수
        if 15 <= len(title) <= 45:
            score += 3

        # 자극 단어 보너스
        if any(w in title for w in trigger_words):
            score += 2

        # 물음표/호기심 유발 약간 보너스
        if "?" in title or "무슨" in title or "왜" in title:
            score += 1

        scores.append(score)

    return scores


# ---------------------------------
# 5️⃣ 메인 제목 생성 함수
# ---------------------------------
def generate_title(frame_descriptions, ocr_texts, transcript, force_scene=False):
    # 문자열 정리
    frame_text = "\n".join(frame_descriptions) if isinstance(frame_descriptions, list) else str(frame_descriptions)
    ocr_text = ", ".join(ocr_texts) if isinstance(ocr_texts, list) else str(ocr_texts)

    # 1️⃣ 음성 하이라이트 추출
    voice_highlights = extract_voice_highlights(transcript)

    # 2️⃣ scene1 핵심 추출
    scene1_focus = extract_scene1_focus(frame_descriptions) if force_scene else ""

    # 3️⃣ 핵심 순간 생성
    core_moment = generate_core_moment(frame_text, voice_highlights, scene1_focus)

    # 4️⃣ 제목 생성 프롬프트
    system_prompt = """
너는 CTR 최적화 유튜브 제목 설계 전문가다.
설명형 제목보다 클릭하고 싶어지는 제목을 잘 만든다.
너무 과장하지 말고, 실제 장면과 감정이 느껴지게 제목을 만든다.
"""

    user_prompt = f"""
영상의 가장 강력한 순간:
{core_moment}

가장 중요한 장면(scene1):
{scene1_focus}

보조 키워드:
{ocr_text[:200]}

음성 하이라이트:
{voice_highlights}

조건:
- 감정 자극형 3개
- 정보형 3개
- 15~45자
- 과장 금지
- 유튜브 스타일
- 장면과 무관한 일반 제목 금지
"""

    if force_scene:
        user_prompt += "\n- 반드시 scene1의 핵심 내용을 제목에 반영하라."

    user_prompt += """

출력 형식:
1. 제목
2. 제목
3. 제목
4. 제목
5. 제목
6. 제목
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        temperature=0.9
    )

    raw = response.choices[0].message.content

    titles = [
        t.strip().lstrip("1234567890. ").strip()
        for t in raw.split("\n")
        if t.strip()
    ]

    # 5️⃣ 점수 평가
    keyword_list = ocr_texts[:5] if isinstance(ocr_texts, list) else []
    scores = score_titles(titles, keyword_list, scene1_focus)

    best_idx = scores.index(max(scores)) if scores else 0
    best_title = titles[best_idx] if titles else "제목 생성 실패"

    return best_title, titles, scores