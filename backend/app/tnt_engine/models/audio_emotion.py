def emotion_score(text):
    emotion_keywords = [
        "미쳤", "대박", "와", "헉", "뭐야",
        "진짜", "레전드", "설마", "충격"
    ]

    score = 0
    for word in emotion_keywords:
        if word in text:
            score += 1

    return score