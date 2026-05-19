import re


def clean_ocr_texts(ocr_texts):
    cleaned = []

    for text in ocr_texts:
        if not text:
            continue

        text = str(text).strip()
        text = text.replace("\n", " ")
        text = re.sub(r"\s+", " ", text)

        if len(text) < 2:
            continue

        strange_count = sum(
            1 for ch in text
            if not (ch.isalnum() or ch.isspace() or ch in "?!.,'\"-~가-힣")
        )

        if len(text) > 0 and strange_count / len(text) > 0.3:
            continue

        if text in ["?", "!", ".", ",", "-", "_", "...."]:
            continue

        cleaned.append(text)

    unique = []
    for t in cleaned:
        if t not in unique:
            unique.append(t)

    return unique[:10]