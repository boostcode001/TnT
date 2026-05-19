import numpy as np

def calculate_importance(frame_path):

    # 실제 VideoMAE 대신 간단한 중요도 계산 (prototype)
    # 밝기 / 대비 기반 중요도

    import cv2

    img = cv2.imread(frame_path)
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)

    brightness = np.mean(gray)
    contrast = np.std(gray)

    importance = (brightness + contrast) / 255

    return importance