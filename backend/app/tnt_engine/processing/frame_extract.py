import cv2
import os
import numpy as np


def extract_frames(video_path, output_folder="frames", interval_sec=5):
    """
    초고속 전체 프레임 추출:
    영상 전체에서 interval_sec 초마다 프레임 1장 추출
    반환값: frame_paths, frame_infos
    frame_infos = [{"frame_path": ..., "frame_idx": ...}, ...]
    """
    os.makedirs(output_folder, exist_ok=True)

    cap = cv2.VideoCapture(video_path)
    frame_images = []
    frame_infos = []

    video_name = os.path.splitext(os.path.basename(video_path))[0]

    fps = cap.get(cv2.CAP_PROP_FPS)
    if fps <= 0:
        fps = 30.0

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    frame_interval = max(1, int(fps * interval_sec))

    sample_positions = list(range(0, total_frames, frame_interval))
    total = len(sample_positions)

    for i, frame_idx in enumerate(sample_positions):
        if i % 10 == 0:
            print(f"프레임 추출 진행률: {i}/{total}")

        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ret, frame = cap.read()

        if ret and frame is not None:
            filename = os.path.join(output_folder, f"{video_name}_sample_{i}.jpg")
            cv2.imwrite(filename, frame, [cv2.IMWRITE_JPEG_QUALITY, 85])
            frame_images.append(filename)
            frame_infos.append({
                "frame_path": filename,
                "frame_idx": frame_idx
            })

    cap.release()
    return frame_images, frame_infos


def get_sharpness_score(frame):
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    return float(cv2.Laplacian(gray, cv2.CV_64F).var())


def get_brightness_score(frame):
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    return float(np.mean(gray) / 255.0)


def get_motion_penalty(prev_frame, current_frame):
    if prev_frame is None or current_frame is None:
        return 0.0

    prev_gray = cv2.cvtColor(prev_frame, cv2.COLOR_BGR2GRAY)
    curr_gray = cv2.cvtColor(current_frame, cv2.COLOR_BGR2GRAY)

    diff = cv2.absdiff(prev_gray, curr_gray)
    return float(np.mean(diff) / 255.0)


def score_candidate_frame(prev_frame, frame):
    sharpness = get_sharpness_score(frame)
    brightness = get_brightness_score(frame)
    motion_penalty = get_motion_penalty(prev_frame, frame)

    brightness_bonus = 1.0 - abs(brightness - 0.55)

    score = (
        0.60 * sharpness +
        0.25 * (brightness_bonus * 100.0) -
        0.15 * (motion_penalty * 100.0)
    )

    return score


def refine_thumbnail_frame(video_path, center_frame_idx, output_path, sample_step=3, window_frames=24):
    """
    최종 썸네일 후보 3개만 주변 프레임 재탐색
    center_frame_idx 기준 앞뒤 window_frames 범위 안에서 가장 좋은 프레임 선택
    """
    cap = cv2.VideoCapture(video_path)

    total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    left = max(0, int(center_frame_idx) - window_frames)
    right = min(total_frames - 1, int(center_frame_idx) + window_frames)

    best_frame = None
    best_score = -1e18

    for pos in range(left, right + 1, sample_step):
        prev_pos = max(0, pos - 1)

        cap.set(cv2.CAP_PROP_POS_FRAMES, prev_pos)
        ret_prev, prev_frame = cap.read()

        cap.set(cv2.CAP_PROP_POS_FRAMES, pos)
        ret_cur, cur_frame = cap.read()

        if not ret_cur or cur_frame is None:
            continue

        if not ret_prev:
            prev_frame = None

        score = score_candidate_frame(prev_frame, cur_frame)

        if score > best_score:
            best_score = score
            best_frame = cur_frame.copy()

    cap.release()

    if best_frame is not None:
        cv2.imwrite(output_path, best_frame, [cv2.IMWRITE_JPEG_QUALITY, 90])
        return output_path, best_score

    return None, None