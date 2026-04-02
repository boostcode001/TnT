import torch
import clip
from PIL import Image

device = "cpu"

model, preprocess = clip.load("ViT-B/32", device=device)


def calculate_clip_score(image_path):

    image = preprocess(Image.open(image_path)).unsqueeze(0).to(device)

    text = clip.tokenize(["youtube thumbnail"]).to(device)

    with torch.no_grad():
        image_features = model.encode_image(image)
        text_features = model.encode_text(text)

        score = (image_features @ text_features.T).item()

    return score