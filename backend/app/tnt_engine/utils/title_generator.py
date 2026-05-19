import os
from dotenv import load_dotenv
from openai import OpenAI

load_dotenv()

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))


STYLE_GUIDES = {
    "reaction_entertainment": """
- 예능/리액션형 제목
- 표정, 반응, 당황, 웃음 포인트 강조
- 너무 설명적이지 않게
- SNS 말투를 자연스럽게 섞어도 됨
- 예시 느낌:
  - 왜 저렇게 당황함
  - 이 반응은 못 참지
  - 표정부터 이미 끝남
""",
    "sports": """
- 스포츠/경기형 제목
- 특정 팀명/선수명은 확실할 때만 사용
- 팀명보다 경기 흐름, 스코어, 선제골, 승부 포인트를 우선
- 밈보다 정보성과 긴장감을 우선
- 예시 느낌:
  - 전반부터 분위기 갈렸다
  - 선제골 이후 흐름 바뀜
  - 이 경기 생각보다 치열했다
""",
    "gaming": """
- 게임/플레이형 제목
- 클러치, 실수, 보스, 랭크, 역전, 공략 같은 느낌
- 너무 딱딱하지 않게
- 예시 느낌:
  - 이 판 진짜 레전드였다
  - 여기서 이렇게 뒤집힌다고?
  - 보스전이 생각보다 빡셌다
""",
    "vlog_lifestyle": """
- 브이로그/라이프스타일형 제목
- 일상 포인트를 자연스럽게
- 너무 과장하지 말 것
- 예시 느낌:
  - 오늘 왜 이렇게 정신없냐
  - 생각보다 하루가 길었다
  - 별거 없는데 자꾸 보게 됨
""",
    "food": """
- 먹방/요리형 제목
- 맛 반응, 비주얼, 한입, 예상 밖 반응
- 예시 느낌:
  - 한입 먹자마자 반응 나옴
  - 이 조합은 진짜 못 참지
  - 생각보다 더 미친 맛인데?
""",
    "music_performance": """
- 음악/공연/퍼포먼스형 제목
- 무대 분위기, 보컬, 퍼포먼스, 몰입감 강조
- 예시 느낌:
  - 시작하자마자 분위기 달라짐
  - 이 무대는 진짜 몰입된다
  - 보컬 한 번에 분위기 끝남
""",
    "news_info": """
- 뉴스/시사/이슈형 제목
- 정보 전달 우선
- 밈은 최소화
- 핵심 내용이 바로 보이게
- 예시 느낌:
  - 지금 가장 중요한 핵심 정리
  - 이 이슈, 포인트는 이거다
  - 상황이 이렇게 바뀌고 있다
""",
    "education_howto": """
- 설명/튜토리얼/강의형 제목
- 핵심 주제와 결과를 짧게
- 너무 자극적이지 않게
- 예시 느낌:
  - 이 개념은 이렇게 보면 쉽다
  - 핵심만 보면 바로 이해됨
  - 이 차이만 알면 된다
""",
    "interview_talk": """
- 인터뷰/토크형 제목
- 말의 포인트, 의외의 답변, 분위기 변화
- 예시 느낌:
  - 여기서 이런 답이 나온다고?
  - 말 한마디로 분위기 바뀜
  - 이 대화 은근 재밌다
""",
    "travel_outdoor": """
- 여행/야외형 제목
- 장소보다 느낌과 포인트를 같이 살리기
- 예시 느낌:
  - 여기 분위기 생각보다 좋다
  - 가보니까 왜 유명한지 알겠음
  - 이 코스는 진짜 괜찮다
""",
    "tense": """
- 긴장/이상상황형 제목
- 분위기 급변, 실수, 이상한 흐름, 압박감 강조
- 예시 느낌:
  - 갑자기 왜 이럼
  - 이게 이렇게 됨?
  - 분위기 심상치 않은데
""",
    "meme": """
- 밈/SNS 말투형 제목
- 자연스럽게 반말/짧은 말투 가능
- 너무 과한 인터넷체는 금지
- 예시 느낌:
  - 이건 진짜 못 참지
  - 아니 이게 이렇게 됨?
  - 이 조합 좀 센데
""",
    "general": """
- 범용형 제목
- 너무 밋밋하지 않게
- 상황 + 궁금증 + 감정 중 2가지는 살릴 것
- 예시 느낌:
  - 여기서 분위기 달라졌다
  - 생각보다 더 강한 장면
  - 이건 그냥 지나칠 수 없음
"""
}


def generate_title_candidates(frame_descriptions, ocr_texts, whisper_summary, context_tags, title_style="general", n=5):
    joined_descriptions = "\n".join(frame_descriptions[:5]) if frame_descriptions else "장면 설명 없음"
    joined_ocr = "\n".join(ocr_texts[:6]) if ocr_texts else "텍스트 없음"
    whisper_summary = whisper_summary if whisper_summary else "음성 요약 없음"
    joined_tags = ", ".join(context_tags) if context_tags else "상황 중심"
    style_guide = STYLE_GUIDES.get(title_style, STYLE_GUIDES["general"])

    prompt = f"""
다음 영상 정보를 바탕으로 한국어 유튜브 제목 후보를 {n}개 생성하라.

목표:
- 사람들이 스크롤하다 멈추게 만들 것
- 너무 평범한 설명문처럼 쓰지 말 것
- 짧고 강하게, 궁금증이 생기게 만들 것
- 하지만 내용과 어긋나는 낚시는 금지

공통 규칙:
- Whisper/OCR 원문 단어를 그대로 복붙하지 말 것
- 발음이 애매한 오인식 단어는 사용하지 말 것
- 영상의 핵심 단서 1~2개는 자연스럽게 반영할 것
- 사람 말투처럼 자연스럽게 쓸 것
- 너무 신문기사 말투 금지
- 8~18자 우선, 길어도 22자 이내
- 같은 느낌의 제목만 반복하지 말 것
- 고유명사/팀명/인명은 확실할 때만 사용할 것

현재 영상 제목 스타일 가이드:
{style_guide}

장면 설명:
{joined_descriptions}

OCR 요약:
{joined_ocr}

Whisper 핵심 요약:
{whisper_summary}

상황 태그:
{joined_tags}

출력 형식:
1. 제목
2. 제목
3. 제목
4. 제목
5. 제목
"""

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {
                "role": "system",
                "content": "너는 유튜브 상위 카테고리별 제목 톤을 구분해서, 콘텐츠에 맞는 클릭형 제목을 만드는 전문가다."
            },
            {"role": "user", "content": prompt}
        ],
        temperature=1.15
    )

    text = response.choices[0].message.content.strip()

    titles = []
    for line in text.split("\n"):
        line = line.strip()
        if not line:
            continue
        if "." in line[:3]:
            line = line.split(".", 1)[1].strip()
        line = line.strip('"').strip("'")
        if line:
            titles.append(line)

    return titles[:n]