import cv2
import numpy as np
from typing import List, Tuple, Optional
from PIL import Image, ImageDraw, ImageFont

FACE_CASCADE_PATH = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
face_cascade = cv2.CascadeClassifier(FACE_CASCADE_PATH)


def apply_basic_enhancement(img: np.ndarray) -> np.ndarray:
    # 밝기/대비
    img = cv2.convertScaleAbs(img, alpha=1.12, beta=10)

    # 샤프닝
    kernel = np.array([
        [0, -1, 0],
        [-1, 5, -1],
        [0, -1, 0]
    ])
    img = cv2.filter2D(img, -1, kernel)

    # 채도 증가
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV).astype(np.float32)
    hsv[:, :, 1] = np.clip(hsv[:, :, 1] * 1.10, 0, 255)
    hsv = hsv.astype(np.uint8)
    img = cv2.cvtColor(hsv, cv2.COLOR_HSV2BGR)

    return img


def apply_vignette(img: np.ndarray, strength: float = 0.20) -> np.ndarray:
    rows, cols = img.shape[:2]
    kernel_x = cv2.getGaussianKernel(cols, cols / 2.2)
    kernel_y = cv2.getGaussianKernel(rows, rows / 2.2)
    kernel = kernel_y @ kernel_x.T
    mask = kernel / kernel.max()

    mask = (1.0 - strength) + strength * mask
    out = np.empty_like(img)

    for i in range(3):
        out[:, :, i] = np.clip(img[:, :, i] * mask, 0, 255)

    return out.astype(np.uint8)


def detect_primary_face(img: np.ndarray) -> Optional[Tuple[int, int, int, int]]:
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)

    if len(faces) == 0:
        return None

    x, y, w, h = max(faces, key=lambda f: f[2] * f[3])
    return int(x), int(y), int(w), int(h)


def apply_face_emphasis(img: np.ndarray) -> np.ndarray:
    face = detect_primary_face(img)
    if face is None:
        return img

    x, y, fw, fh = face
    h, w = img.shape[:2]

    dark = cv2.convertScaleAbs(img, alpha=0.93, beta=-4)
    result = dark.copy()

    cx = x + fw // 2
    cy = y + fh // 2
    radius = int(max(fw, fh) * 1.7)

    mask = np.zeros((h, w), dtype=np.uint8)
    cv2.circle(mask, (cx, cy), radius, 255, -1)
    mask = cv2.GaussianBlur(mask, (0, 0), sigmaX=25, sigmaY=25)

    for c in range(3):
        result[:, :, c] = np.where(
            mask > 0,
            np.clip(img[:, :, c] * 1.06 + 5, 0, 255),
            result[:, :, c]
        )

    return result.astype(np.uint8)


def get_korean_font(font_size=52):
    font_candidates = [
        "C:/Windows/Fonts/malgunbd.ttf",
        "C:/Windows/Fonts/malgun.ttf",
        "C:/Windows/Fonts/gulim.ttc",
        "C:/Windows/Fonts/batang.ttc",
        "C:/Windows/Fonts/NanumGothic.ttf",
    ]

    for path in font_candidates:
        try:
            return ImageFont.truetype(path, font_size)
        except Exception:
            continue

    return None


def measure_text_pil(text: str, font) -> Tuple[int, int]:
    dummy = Image.new("RGB", (1400, 400), (0, 0, 0))
    draw = ImageDraw.Draw(dummy)
    bbox = draw.textbbox((0, 0), text, font=font, stroke_width=4)
    w = bbox[2] - bbox[0]
    h = bbox[3] - bbox[1]
    return w, h


def _intersects(rect1, rect2):
    x1, y1, x2, y2 = rect1
    a1, b1, a2, b2 = rect2
    return not (x2 < a1 or a2 < x1 or y2 < b1 or b2 < y1)


def analyze_image_color(img: np.ndarray):
    small = cv2.resize(img, (50, 50))
    avg_color = np.mean(small, axis=(0, 1))  # BGR
    brightness = float(np.mean(avg_color))
    return avg_color, brightness


def pick_text_colors(img: np.ndarray, emphasis_text: str):
    """
    이미지 전체 밝기 기준으로 글자색/외곽선/박스색 선택
    """
    _, brightness = analyze_image_color(img)

    warm_accent = (255, 235, 80)   # 노랑 계열
    cool_accent = (120, 220, 255)  # 하늘색 계열
    hot_accent = (255, 120, 120)   # 빨강 계열

    strong_keywords = ["레전드", "실화", "못 참", "승부", "골", "뒤집", "클러치", "미쳤", "맛 뭐임", "한입컷"]
    tense_keywords = ["큰일", "급변", "이상", "왜", "뭐야"]

    if brightness > 150:
        # 밝은 배경
        text_color = (15, 15, 15)
        stroke_color = (255, 255, 255)
        box_color = (255, 255, 255, 105)
    else:
        # 어두운 배경
        text_color = (255, 255, 255)
        stroke_color = (0, 0, 0)
        box_color = (0, 0, 0, 110)

    accent_color = None
    if any(k in emphasis_text for k in strong_keywords):
        accent_color = warm_accent if brightness < 150 else hot_accent
    elif any(k in emphasis_text for k in tense_keywords):
        accent_color = hot_accent if brightness < 150 else cool_accent

    return text_color, stroke_color, box_color, accent_color


def split_emphasis_text(text: str) -> Tuple[str, Optional[str]]:
    """
    너무 길면 2줄로 분리
    """
    text = text.strip()

    if len(text) <= 6:
        return text, None

    if " " in text:
        parts = text.split()
        if len(parts) >= 2:
            first = parts[0]
            second = " ".join(parts[1:])
            if len(first) <= 8 and len(second) <= 8:
                return first, second

    if len(text) >= 7:
        mid = len(text) // 2
        return text[:mid], text[mid:]

    return text, None


def pick_dynamic_font_size(img: np.ndarray, text: str) -> int:
    h, w = img.shape[:2]
    base = max(38, min(64, w // 18))

    text_len = len(text.strip())

    if text_len <= 4:
        base += 8
    elif text_len <= 6:
        base += 2
    elif text_len >= 9:
        base -= 6

    face = detect_primary_face(img)
    if face is not None:
        _, _, fw, fh = face
        face_area_ratio = (fw * fh) / float(w * h)

        if face_area_ratio > 0.10:
            base += 4
        elif face_area_ratio < 0.03:
            base -= 2

    return max(34, min(72, base))


def find_safe_text_position(
    img: np.ndarray,
    text: str,
    ocr_boxes: List[Tuple[int, int, int, int]],
    font_size: int = 52
):
    font = get_korean_font(font_size)
    h, w = img.shape[:2]
    face = detect_primary_face(img)

    if font is None:
        return "top_center", (w // 2 - 120, int(h * 0.10)), True

    line1, line2 = split_emphasis_text(text)
    tw1, th1 = measure_text_pil(line1, font)
    tw = tw1
    th = th1

    if line2:
        tw2, th2 = measure_text_pil(line2, font)
        tw = max(tw1, tw2)
        th = th1 + th2 + 10

    # 하단 자막 영역 감지
    bottom_text_heavy = False
    for box in ocr_boxes:
        x1, y1, x2, y2 = box
        box_h = y2 - y1
        box_w = x2 - x1

        # 하단 30% 안에 있고, 길이가 어느 정도 길면 자막 강한 프레임으로 판단
        if y1 > h * 0.65 and box_w > w * 0.25 and box_h > 20:
            bottom_text_heavy = True
            break

    candidates = []

    # 얼굴이 있으면 얼굴 주변 우선
    if face is not None:
        fx, fy, fw, fh = face

        candidates.extend([
            ("face_right_top", (fx + fw + 20, max(20, fy - 10))),
            ("face_left_top", (max(20, fx - tw - 20), max(20, fy - 10))),
            ("face_right_bottom", (fx + fw + 20, min(h - th - 20, fy + fh - 10))),
            ("face_left_bottom", (max(20, fx - tw - 20), min(h - th - 20, fy + fh - 10))),
        ])

    # 기본 후보
    candidates.extend([
        ("top_center", (w // 2 - tw // 2, int(h * 0.10))),
        ("top_left", (int(w * 0.06), int(h * 0.10))),
        ("top_right", (int(w * 0.94) - tw, int(h * 0.10))),
    ])

    # 하단 자막이 심하지 않을 때만 bottom 후보 허용
    if not bottom_text_heavy:
        candidates.extend([
            ("bottom_center", (w // 2 - tw // 2, int(h * 0.82))),
            ("bottom_left", (int(w * 0.06), int(h * 0.80))),
            ("bottom_right", (int(w * 0.94) - tw, int(h * 0.80))),
        ])

    best = None
    best_overlap = 10**9

    for name, (x, y) in candidates:
        rect = (x - 14, y - 12, x + tw + 14, y + th + 14)

        if rect[0] < 0 or rect[1] < 0 or rect[2] > w or rect[3] > h:
            continue

        overlap_count = 0

        for box in ocr_boxes:
            if _intersects(rect, box):
                overlap_count += 1

        # 얼굴 중앙 직접 가리면 큰 패널티
        if face is not None:
            fx, fy, fw, fh = face
            face_core = (
                fx + int(fw * 0.15),
                fy + int(fh * 0.15),
                fx + int(fw * 0.85),
                fy + int(fh * 0.85),
            )
            if _intersects(rect, face_core):
                overlap_count += 3

        # 하단 자막 심한 프레임에서 bottom 후보는 패널티 더 크게
        if bottom_text_heavy and "bottom" in name:
            overlap_count += 5

        if overlap_count == 0:
            return name, (x, y), False

        if overlap_count < best_overlap:
            best_overlap = overlap_count
            best = (name, (x, y), True)

    if best is not None:
        return best

    return "top_center", (w // 2 - tw // 2, int(h * 0.10)), True

def draw_text_with_style(
    img: np.ndarray,
    text: str,
    pos: Tuple[int, int],
    use_box: bool = False,
    font_size: int = 52
) -> np.ndarray:
    font = get_korean_font(font_size)

    if font is None:
        print("한글 폰트를 찾지 못했습니다. 텍스트 삽입을 건너뜁니다.")
        return img

    x, y = pos

    pil_img = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
    draw = ImageDraw.Draw(pil_img)

    text_color, stroke_color, box_color, accent_color = pick_text_colors(img, text)

    line1, line2 = split_emphasis_text(text)
    tw1, th1 = measure_text_pil(line1, font)
    total_w = tw1
    total_h = th1

    if line2:
        tw2, th2 = measure_text_pil(line2, font)
        total_w = max(tw1, tw2)
        total_h = th1 + th2 + 10

    if use_box:
        padding_x = 18
        padding_y = 14
        box = (
            x - padding_x,
            y - padding_y,
            x + total_w + padding_x,
            y + total_h + padding_y
        )

        overlay = Image.new("RGBA", pil_img.size, (0, 0, 0, 0))
        overlay_draw = ImageDraw.Draw(overlay)
        overlay_draw.rounded_rectangle(
            box,
            radius=18,
            fill=box_color
        )
        pil_img = Image.alpha_composite(pil_img.convert("RGBA"), overlay).convert("RGB")
        draw = ImageDraw.Draw(pil_img)

    draw.text(
        (x, y),
        line1,
        font=font,
        fill=accent_color if accent_color else text_color,
        stroke_width=4,
        stroke_fill=stroke_color
    )

    if line2:
        draw.text(
            (x, y + th1 + 8),
            line2,
            font=font,
            fill=text_color,
            stroke_width=4,
            stroke_fill=stroke_color
        )

    result = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
    return result


def enhance_thumbnail_with_text(
    input_path: str,
    output_path: str,
    emphasis_text: Optional[str] = None,
    ocr_boxes: Optional[List[Tuple[int, int, int, int]]] = None
) -> str:
    img = cv2.imread(input_path)
    if img is None:
        return input_path

    img = apply_basic_enhancement(img)
    img = apply_vignette(img, strength=0.20)
    img = apply_face_emphasis(img)

    if emphasis_text:
        ocr_boxes = ocr_boxes or []
        font_size = pick_dynamic_font_size(img, emphasis_text)

        _, pos, use_box = find_safe_text_position(
            img=img,
            text=emphasis_text,
            ocr_boxes=ocr_boxes,
            font_size=font_size
        )

        img = draw_text_with_style(
            img=img,
            text=emphasis_text,
            pos=pos,
            use_box=use_box,
            font_size=font_size
        )

    cv2.imwrite(output_path, img, [cv2.IMWRITE_JPEG_QUALITY, 92])
    return output_path