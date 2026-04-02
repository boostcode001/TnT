# processing/scene_detect.py
from scenedetect import VideoManager, SceneManager
from scenedetect.detectors import ContentDetector

def detect_scenes(video_path, threshold=30.0, min_scene_len=15):
    """
    video_path: 분석할 영상 경로
    threshold: 장면 전환 감지 민감도 (높을수록 변화 큰 경우만 탐지)
    min_scene_len: 최소 장면 길이 (프레임 수 기준)

    반환값: [(start_frame, end_frame), ...] 형식 장면 리스트
    """
    video_manager = VideoManager([video_path])
    scene_manager = SceneManager()
    scene_manager.add_detector(ContentDetector(threshold=threshold, min_scene_len=min_scene_len))

    # 영상 준비
    video_manager.start()
    scene_manager.detect_scenes(frame_source=video_manager)
    scenes = scene_manager.get_scene_list()

    # (start_frame, end_frame) 튜플로 변환
    scene_list = [(start.get_frames(), end.get_frames()) for start, end in scenes]

    # 리소스 해제
    video_manager.release()

    return scene_list