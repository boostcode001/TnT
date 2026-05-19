from typing import List, Tuple, Any


def extract_ocr_boxes(ocr_result: Any) -> List[Tuple[int, int, int, int]]:
    """
    OCR 결과에서 텍스트 bbox를 추출.
    EasyOCR 스타일:
    [
      ([[x1,y1],[x2,y2],[x3,y3],[x4,y4]], "text", conf),
      ...
    ]
    """
    boxes = []

    if not ocr_result:
        return boxes

    if isinstance(ocr_result, list):
        for item in ocr_result:
            try:
                if isinstance(item, (list, tuple)) and len(item) >= 2:
                    box = item[0]
                    if isinstance(box, (list, tuple)) and len(box) == 4:
                        xs = [int(p[0]) for p in box]
                        ys = [int(p[1]) for p in box]
                        boxes.append((min(xs), min(ys), max(xs), max(ys)))
            except Exception:
                continue

    return boxes