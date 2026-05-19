import cv2
import numpy as np

def calculate_importance(frame_path):

    img = cv2.imread(frame_path)

    if img is None:
        return 0

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    # 엣지 검출
    edges = cv2.Canny(gray, 100, 200)

    # 엣지 밀도 계산
    edge_score = np.sum(edges) / (edges.shape[0] * edges.shape[1])

    return float(edge_score)