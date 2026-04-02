import cv2
import os

def extract_frames(video_path, scenes, output_folder="frames"):

    os.makedirs(output_folder, exist_ok=True)

    cap = cv2.VideoCapture(video_path)

    frame_images = []

    for i, scene in enumerate(scenes):

        middle_frame = int((scene[0] + scene[1]) / 2)

        cap.set(cv2.CAP_PROP_POS_FRAMES, middle_frame)

        ret, frame = cap.read()

        if ret:
            filename = f"{output_folder}/scene_{i}.jpg"

            cv2.imwrite(filename, frame)

            frame_images.append(filename)

    cap.release()

    return frame_images