# utils/box_utils.py
def convert_faces_to_boxes(face_results):
    boxes = []
    if not face_results:
        return boxes

    for f in face_results:
        if len(f) != 4:
            continue

        x1, y1, a, b = map(int, f)

        if a > 0 and b > 0:
            if a > x1 and b > y1 and (a - x1 > 10 and b - y1 > 10):
                boxes.append((x1, y1, a, b))
            else:
                boxes.append((x1, y1, x1 + a, y1 + b))

    cleaned = []
    for x1, y1, x2, y2 in boxes:
        if x2 > x1 and y2 > y1:
            cleaned.append((max(0, x1), max(0, y1), max(0, x2), max(0, y2)))

    return cleaned