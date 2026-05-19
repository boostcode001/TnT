BAD_WORDS = [
    "새끼", "씨발", "병신", "미친놈", "좆", "개새끼"
]

BORING_PATTERNS = [
    "놓치지 마세요",
    "비하인드 스토리",
    "특별한 순간",
    "현장",
    "대참사",
]

TOO_AWKWARD = [
    "분위기 초토화",
    "웃음 폭발 보장",
    "강렬해",
]


def filter_titles(titles):
    filtered = []

    for t in titles:
        if not t:
            continue

        t = t.strip()

        if any(bad in t for bad in BAD_WORDS):
            continue

        if any(p in t for p in BORING_PATTERNS):
            continue

        if any(p in t for p in TOO_AWKWARD):
            continue

        filtered.append(t)

    return filtered if filtered else titles