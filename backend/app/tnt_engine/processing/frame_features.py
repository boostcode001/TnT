import cv2
import numpy as np

FACE_CASCADE_PATH = cv2.data.haarcascades + "haarcascade_frontalface_default.xml"
face_cascade = cv2.CascadeClassifier(FACE_CASCADE_PATH)


def get_brightness_score(image):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return float(np.mean(gray) / 255.0)


def get_sharpness_score(image):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def get_face_score(image):
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    faces = face_cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)

    if len(faces) == 0:
        return 0.0

    img_area = image.shape[0] * image.shape[1]
    max_face_area = max(w * h for (_, _, w, h) in faces)

    return min(max_face_area / img_area * 10, 1.0)


def get_text_density_score(ocr_text):
    if not ocr_text:
        return 1.0

    text_len = len(str(ocr_text).strip())

    if text_len == 0:
        return 1.0
    elif text_len < 10:
        return 0.9
    elif text_len < 25:
        return 0.7
    elif text_len < 50:
        return 0.4
    else:
        return 0.2


def extract_basic_frame_features(frame_path):
    """
    1차 빠른 분석용:
    밝기 / 선명도 / 얼굴 점수만 계산
    """
    image = cv2.imread(frame_path)
    if image is None:
        return None

    brightness = get_brightness_score(image)
    sharpness = get_sharpness_score(image)
    face_score = get_face_score(image)

    return {
        "frame_path": frame_path,
        "brightness_score": float(brightness),
        "sharpness_score": float(sharpness),
        "face_score": float(face_score),
    }


def extract_full_frame_features(frame_path, importance_score, clip_score, ocr_text):
    """
    2차 정밀 분석용:
    importance / clip / ocr + 기본 품질 점수 계산
    """
    image = cv2.imread(frame_path)
    if image is None:
        return None

    brightness = get_brightness_score(image)
    sharpness = get_sharpness_score(image)
    face_score = get_face_score(image)
    text_density_score = get_text_density_score(ocr_text)

    return {
        "frame_path": frame_path,
        "importance_score": float(importance_score),
        "clip_score": float(clip_score),
        "ocr_text": ocr_text if ocr_text else "",
        "brightness_score": float(brightness),
        "sharpness_score": float(sharpness),
        "face_score": float(face_score),
        "text_density_score": float(text_density_score),
    }