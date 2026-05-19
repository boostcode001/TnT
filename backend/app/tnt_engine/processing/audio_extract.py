import subprocess

def extract_audio(video_path, output_audio="temp_audio.wav"):
    command = [
        "ffmpeg",
        "-i", video_path,
        "-vn",
        "-acodec", "pcm_s16le",
        output_audio,
        "-y"
    ]

    subprocess.run(command,
                   stdout=subprocess.DEVNULL,
                   stderr=subprocess.DEVNULL)

    return output_audio