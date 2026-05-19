from scenedetect import VideoManager, SceneManager
from scenedetect.detectors import ContentDetector


def detect_scenes(video_path):
    video_manager = VideoManager([video_path])
    scene_manager = SceneManager()

    # 컷 덜 쪼개게 설정
    scene_manager.add_detector(
        ContentDetector(
            threshold=45.0,
            min_scene_len=60
        )
    )

    # 🔥 핵심: 해상도 낮춰서 분석 (속도 ↑)
    video_manager.set_downscale_factor(4)

    video_manager.start()

    scene_manager.detect_scenes(frame_source=video_manager)

    scene_list = scene_manager.get_scene_list()

    result = []
    for start_time, end_time in scene_list:
        result.append((start_time.get_frames(), end_time.get_frames()))

    video_manager.release()

    return result