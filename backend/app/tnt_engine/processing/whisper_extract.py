import torch
import whisper
import re
from collections import Counter


device = "cuda" if torch.cuda.is_available() else "cpu"

# medium 추천 (4080이면 충분히 가능)
model = whisper.load_model("medium", device=device)


def extract_transcript(video_path):
    """
    Whisper 전체 대본 추출
    """
    try:
        result = model.transcribe(
            video_path,
            language="ko",
            fp16=torch.cuda.is_available(),
            temperature=0.0,
            condition_on_previous_text=True
        )

        return result

    except Exception as e:
        print("Whisper error:", e)
        return ""


def extract_transcript_text(transcript):
    """
    whisper 결과가 str이든 dict든 전체 텍스트를 안정적으로 추출
    """
    if transcript is None:
        return ""

    if isinstance(transcript, str):
        return transcript

    if isinstance(transcript, dict):

        # segment 기반 전체 대본 우선
        if "segments" in transcript and transcript["segments"]:
            texts = []

            for seg in transcript["segments"]:
                text = seg.get("text", "").strip()

                if text:
                    texts.append(text)

            return " ".join(texts)

        return transcript.get("text", "")

    return str(transcript)


def clean_transcript_text(text):
    """
    기본 텍스트 정리
    """
    if not text:
        return ""

    text = text.replace("\n", " ")

    text = re.sub(r"\[(.*?)\]", " ", text)
    text = re.sub(r"\((.*?)\)", " ", text)

    text = re.sub(r"\s+", " ", text).strip()

    # 반복 웃음 정리
    text = re.sub(r"(ㅋㅋ\s*){2,}", "ㅋㅋ ", text)
    text = re.sub(r"(ㅎㅎ\s*){2,}", "ㅎㅎ ", text)

    # 의미 없는 반복 감탄사 제거
    text = re.sub(r"(아\s*){3,}", "아 ", text)
    text = re.sub(r"(어\s*){3,}", "어 ", text)

    return text


def split_text_chunks(text, chunk_size=450):
    """
    전체 대본을 일정 길이 단위로 분할
    초반 편향 방지 목적
    """
    text = text.replace("\n", " ").strip()

    words = text.split()

    chunks = []
    current = []

    for w in words:
        current.append(w)

        if len(" ".join(current)) >= chunk_size:
            chunks.append(" ".join(current))
            current = []

    if current:
        chunks.append(" ".join(current))

    return chunks


def repeated_phrase_score(text):
    words = text.split()

    if len(words) < 4:
        return 0.0

    counter = Counter(words)

    most_common_count = counter.most_common(1)[0][1]

    return most_common_count / len(words)


def simple_chunk_summary(chunk):
    """
    각 구간에서 제목 생성에 유효한 문장만 추출
    """
    chunk = re.sub(r"\s+", " ", chunk).strip()

    sentences = re.split(r"[.!?]+", chunk)

    picked = []

    important_keys = [
        "근데",
        "갑자기",
        "왜",
        "진짜",
        "빨리",
        "해야",
        "했다",
        "성공",
        "실패",
        "시작",
        "끝",
        "문제",
        "상황",
        "반전",
        "웃",
        "놀라",
        "당황",
        "화",
        "억울",
        "미션",
        "도전",
        "위기",
        "긴급",
        "급",
        "결국",
        "드디어",
        "마침내"
    ]

    for s in sentences:
        s = s.strip()

        if len(s) < 5:
            continue

        # 반복 이상문장 제거
        if repeated_phrase_score(s) > 0.55:
            continue

        # 중요한 키워드 포함 문장 우선
        if any(k in s for k in important_keys):
            picked.append(s)

        if len(picked) >= 2:
            break

    # 중요 문장이 없으면 최소 1개는 사용
    if not picked:
        picked = [
            s.strip()
            for s in sentences
            if len(s.strip()) >= 5
        ][:1]

    return " ".join(picked)


def auto_summary_length(full_text):
    """
    영상 길이에 따라 요약 길이 자동 조절
    """
    length = len(full_text)

    if length < 1000:
        return 650

    elif length < 3000:
        return 1000

    elif length < 6000:
        return 1400

    else:
        return 1800


def build_global_video_summary(
    transcript,
    max_chunks=10,
    max_chars=None
):
    """
    영상 전체 흐름 기반 Whisper 요약 생성

    핵심:
    - 초반만 쓰지 않음
    - 영상 전체를 여러 구간으로 분할
    - 각 구간 핵심 문장만 추출
    - 전체 흐름 기반 제목 생성 가능
    """

    full_text = extract_transcript_text(transcript)

    if not full_text:
        return ""

    full_text = clean_transcript_text(full_text)

    if max_chars is None:
        max_chars = auto_summary_length(full_text)

    chunks = split_text_chunks(
        full_text,
        chunk_size=450
    )

    # 긴 영상이면 전체 구간 샘플링
    if len(chunks) > max_chunks:

        step = max(1, len(chunks) // max_chunks)

        sampled_chunks = chunks[::step][:max_chunks]

    else:
        sampled_chunks = chunks

    summaries = []

    for chunk in sampled_chunks:

        summary = simple_chunk_summary(chunk)

        if summary:
            summaries.append(summary)

    result = " ".join(summaries)

    result = result[:max_chars].strip()

    return result


# 기존 summarize_transcript 호환용
def summarize_transcript(text, max_chars=260):

    text = clean_transcript_text(text)

    if not text:
        return ""

    return text[:max_chars]