# utils/text_placement.py
import os
import cv2
import numpy as np

from PIL import Image, ImageDraw, ImageFont, ImageEnhance

def box_iou(a, b):
    ax1, ay1, ax2, ay2 = a
    bx1, by1, bx2, by2 = b

    inter_x1 = max(ax1, bx1)
    inter_y1 = max(ay1, by1)
    inter_x2 = min(ax2, bx2)
    inter_y2 = min(ay2, by2)

    inter_w = max(0, inter_x2 - inter_x1)
    inter_h = max(0, inter_y2 - inter_y1)
    inter_area = inter_w * inter_h

    a_area = max(0, ax2 - ax1) * max(0, ay2 - ay1)
    b_area = max(0, bx2 - bx1) * max(0, by2 - by1)

    union = a_area + b_area - inter_area
    if union <= 0:
        return 0.0
    return inter_area / union

def clamp(v, low, high):
    return max(low, min(v, high))

def normalize_boxes(boxes):
    out = []
    for b in boxes or []:
        if len(b) == 4:
            x1, y1, x2, y2 = map(int, b)
            if x2 > x1 and y2 > y1:
                out.append((x1, y1, x2, y2))
    return out

def _get_font_path():
    candidates = [
        "C:/Windows/Fonts/malgunbd.ttf",
        "C:/Windows/Fonts/malgun.ttf",
        "C:/Windows/Fonts/NanumGothicBold.ttf",
        "C:/Windows/Fonts/NanumGothic.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return path
    return None

def auto_font_size(text, img_w):
    if len(text) <= 6:
        return int(img_w * 0.06)
    if len(text) <= 10:
        return int(img_w * 0.05)
    return int(img_w * 0.042)

def build_forbidden_zones(img_w, img_h, ocr_boxes=None):
    zones = []
    zones.extend(normalize_boxes(ocr_boxes))

    bottom_h = int(img_h * 0.22)
    zones.append((0, img_h - bottom_h, img_w, img_h))

    top_h = int(img_h * 0.05)
    zones.append((0, 0, img_w, top_h))

    return zones

def estimate_text_box_pil(text, font):
    dummy = Image.new("RGB", (10, 10))
    draw = ImageDraw.Draw(dummy)
    bbox = draw.textbbox((0, 0), text, font=font, stroke_width=6)
    tw = bbox[2] - bbox[0]
    th = bbox[3] - bbox[1]
    return tw, th

def generate_candidate_positions(img_w, img_h, text_w, text_h, face_boxes=None):
    candidates = []
    margin = int(min(img_w, img_h) * 0.03)
    face_boxes = normalize_boxes(face_boxes)

    if face_boxes:
        face_boxes = sorted(face_boxes, key=lambda b: (b[2]-b[0]) * (b[3]-b[1]), reverse=True)
        fx1, fy1, fx2, fy2 = face_boxes[0]
        fw = fx2 - fx1
        fh = fy2 - fy1

        local_positions = [
            (fx1 - text_w - 30, fy1 - 10),
            (fx2 + 25, fy1 - 10),
            (fx1 + fw // 2 - text_w // 2, fy1 - text_h - 25),
            (fx1 - text_w - 25, fy1 + fh // 2 - text_h // 2),
            (fx2 + 25, fy1 + fh // 2 - text_h // 2),
        ]

        for x1, y1 in local_positions:
            x1 = clamp(x1, margin, img_w - text_w - margin)
            y1 = clamp(y1, margin, img_h - text_h - margin)
            candidates.append((x1, y1, x1 + text_w, y1 + text_h))

    generic_positions = [
        (int(img_w * 0.08), int(img_h * 0.14)),
        (int(img_w * 0.60), int(img_h * 0.14)),
        (int(img_w * 0.08), int(img_h * 0.30)),
        (int(img_w * 0.58), int(img_h * 0.30)),
        (int(img_w * 0.10), int(img_h * 0.48)),
        (int(img_w * 0.56), int(img_h * 0.48)),
    ]

    for x1, y1 in generic_positions:
        x1 = clamp(x1, margin, img_w - text_w - margin)
        y1 = clamp(y1, margin, img_h - text_h - margin)
        candidates.append((x1, y1, x1 + text_w, y1 + text_h))

    uniq = []
    seen = set()
    for c in candidates:
        key = tuple(map(int, c))
        if key not in seen:
            seen.add(key)
            uniq.append(c)

    return uniq

def score_candidate_box(candidate_box, face_boxes, forbidden_zones, img_w, img_h):
    x1, y1, x2, y2 = candidate_box
    score = 0.0

    for z in forbidden_zones:
        iou = box_iou(candidate_box, z)
        if iou > 0:
            score -= 120.0 * iou

    cx = (x1 + x2) / 2
    cy = (y1 + y2) / 2

    if face_boxes:
        min_dist = 1e9
        for fx1, fy1, fx2, fy2 in face_boxes:
            fcx = (fx1 + fx2) / 2
            fcy = (fy1 + fy2) / 2
            dist = ((cx - fcx) ** 2 + (cy - fcy) ** 2) ** 0.5
            min_dist = min(min_dist, dist)

            iou = box_iou(candidate_box, (fx1, fy1, fx2, fy2))
            if iou > 0:
                score -= 40.0 * iou

        diag = (img_w ** 2 + img_h ** 2) ** 0.5
        proximity_bonus = max(0, 1.0 - (min_dist / (diag * 0.45))) * 22.0
        score += proximity_bonus

    if cy > img_h * 0.70:
        score -= 15.0

    return score

def find_best_text_position(image, text, face_boxes=None, ocr_boxes=None):
    img_h, img_w = image.shape[:2]
    font_path = _get_font_path()
    font_size = auto_font_size(text, img_w)

    if font_path is None:
        raise RuntimeError("한글 폰트를 찾을 수 없습니다. Windows Fonts 확인 필요")

    font = ImageFont.truetype(font_path, font_size)

    tw, th = estimate_text_box_pil(text, font)
    pad_x = int(img_w * 0.02)
    pad_y = int(img_h * 0.018)

    text_w = tw + pad_x * 2
    text_h = th + pad_y * 2

    forbidden_zones = build_forbidden_zones(img_w, img_h, ocr_boxes=ocr_boxes)
    candidates = generate_candidate_positions(img_w, img_h, text_w, text_h, face_boxes=face_boxes)

    best_box = None
    best_score = -1e9

    for box in candidates:
        s = score_candidate_box(box, face_boxes, forbidden_zones, img_w, img_h)
        if s > best_score:
            best_score = s
            best_box = box

    if best_box is None:
        best_box = (
            int(img_w * 0.08),
            int(img_h * 0.14),
            int(img_w * 0.08) + text_w,
            int(img_h * 0.14) + text_h
        )

    x1, y1, x2, y2 = map(int, best_box)

    return {
        "box": (x1, y1, x2, y2),
        "font_path": font_path,
        "font_size": font_size,
        "pad_x": pad_x,
        "pad_y": pad_y
    }

def recommend_text_style(image, layout, style="basic"):
    x1, y1, x2, y2 = layout["box"]
    h, w = image.shape[:2]

    sample_x1 = max(0, x1)
    sample_y1 = max(0, y1)
    sample_x2 = min(w, x2)
    sample_y2 = min(h, y2)

    crop = image[sample_y1:sample_y2, sample_x1:sample_x2]
    if crop.size == 0:
        mean_brightness = 127
        mean_saturation = 120
    else:
        hsv = cv2.cvtColor(crop, cv2.COLOR_BGR2HSV)
        mean_brightness = float(np.mean(hsv[:, :, 2]))
        mean_saturation = float(np.mean(hsv[:, :, 1]))

    # 기본
    text_color = (255, 255, 255)
    stroke_color = (0, 0, 0)
    box_color = (0, 0, 0)
    box_alpha = 0.18

    # 스타일 기반 추천
    if style == "mukbang":
        if mean_brightness > 150:
            text_color = (255, 255, 255)
            stroke_color = (140, 30, 10)
            box_color = (50, 20, 10)
            box_alpha = 0.15
        else:
            text_color = (255, 230, 120)
            stroke_color = (80, 20, 10)
            box_color = (30, 10, 10)
            box_alpha = 0.12

    elif style == "reaction_entertainment":
        text_color = (255, 255, 255)
        stroke_color = (20, 20, 20)
        box_color = (0, 0, 0)
        box_alpha = 0.14

    elif style == "interview_talk":
        text_color = (255, 255, 255)
        stroke_color = (0, 0, 0)
        box_color = (0, 0, 0)
        box_alpha = 0.16

    # 너무 밝은 배경이면 노란색/흰색 대신 흰색 유지 + 진한 외곽선
    if mean_brightness > 180:
        text_color = (255, 255, 255)
        stroke_color = (0, 0, 0)

    return {
        "text_color": text_color,
        "stroke_color": stroke_color,
        "box_color": box_color,
        "box_alpha": box_alpha
    }

def enhance_thumbnail_style(image, style="basic"):
    # BGR -> RGB
    rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    pil_img = Image.fromarray(rgb)

    # 유튜브/SNS 감성용 약한 보정
    if style == "mukbang":
        pil_img = ImageEnhance.Color(pil_img).enhance(1.22)
        pil_img = ImageEnhance.Contrast(pil_img).enhance(1.14)
        pil_img = ImageEnhance.Sharpness(pil_img).enhance(1.18)
        pil_img = ImageEnhance.Brightness(pil_img).enhance(1.03)

    elif style == "reaction_entertainment":
        pil_img = ImageEnhance.Color(pil_img).enhance(1.18)
        pil_img = ImageEnhance.Contrast(pil_img).enhance(1.16)
        pil_img = ImageEnhance.Sharpness(pil_img).enhance(1.15)
        pil_img = ImageEnhance.Brightness(pil_img).enhance(1.02)

    elif style == "interview_talk":
        pil_img = ImageEnhance.Color(pil_img).enhance(1.08)
        pil_img = ImageEnhance.Contrast(pil_img).enhance(1.10)
        pil_img = ImageEnhance.Sharpness(pil_img).enhance(1.08)

    else:
        pil_img = ImageEnhance.Color(pil_img).enhance(1.10)
        pil_img = ImageEnhance.Contrast(pil_img).enhance(1.10)
        pil_img = ImageEnhance.Sharpness(pil_img).enhance(1.10)

    enhanced = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)

    # 아주 약한 비네팅 느낌
    h, w = enhanced.shape[:2]
    y, x = np.ogrid[:h, :w]
    center_x, center_y = w / 2, h / 2
    dist = np.sqrt((x - center_x) ** 2 + (y - center_y) ** 2)
    max_dist = np.sqrt(center_x ** 2 + center_y ** 2)
    vignette = 1.0 - 0.10 * (dist / max_dist)
    vignette = np.clip(vignette, 0.88, 1.0)

    for c in range(3):
        enhanced[:, :, c] = np.clip(enhanced[:, :, c] * vignette, 0, 255)

    return enhanced.astype(np.uint8)

def draw_text_with_box(
    image,
    text,
    position,
    font_path="C:/Windows/Fonts/malgunbd.ttf",
    font_size=72,
    text_color=(255, 255, 255),
    stroke_color=(0, 0, 0),
    stroke_width=7,
    shadow=True,
    use_box=False
):
    from PIL import Image, ImageDraw, ImageFont
    import cv2
    import numpy as np

    if image is None:
        return image

    if isinstance(image, np.ndarray):
        image_pil = Image.fromarray(cv2.cvtColor(image, cv2.COLOR_BGR2RGB))
    else:
        image_pil = image.convert("RGB")

    draw = ImageDraw.Draw(image_pil)

    try:
        font = ImageFont.truetype(font_path, font_size)
    except:
        font = ImageFont.truetype("C:/Windows/Fonts/malgun.ttf", font_size)

    x, y = position

    # 회색 반투명 박스 기본 제거
    if use_box:
        bbox = draw.textbbox((x, y), text, font=font, stroke_width=stroke_width)
        padding_x = 22
        padding_y = 12
        box = (
            bbox[0] - padding_x,
            bbox[1] - padding_y,
            bbox[2] + padding_x,
            bbox[3] + padding_y,
        )

        overlay = Image.new("RGBA", image_pil.size, (0, 0, 0, 0))
        overlay_draw = ImageDraw.Draw(overlay)
        overlay_draw.rounded_rectangle(
            box,
            radius=18,
            fill=(0, 0, 0, 115)
        )
        image_pil = Image.alpha_composite(image_pil.convert("RGBA"), overlay).convert("RGB")
        draw = ImageDraw.Draw(image_pil)

    # 유튜브식 자연스러운 그림자
    if shadow:
        shadow_offset = max(3, font_size // 18)
        draw.text(
            (x + shadow_offset, y + shadow_offset),
            text,
            font=font,
            fill=(0, 0, 0),
            stroke_width=stroke_width,
            stroke_fill=(0, 0, 0)
        )

    # 메인 텍스트: 흰 글자 + 검정 외곽선
    draw.text(
        (x, y),
        text,
        font=font,
        fill=text_color,
        stroke_width=stroke_width,
        stroke_fill=stroke_color
    )

    result = cv2.cvtColor(np.array(image_pil), cv2.COLOR_RGB2BGR)
    return result