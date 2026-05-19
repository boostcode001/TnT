from openai import OpenAI
import base64
import os

client = OpenAI(api_key=os.getenv("OPENAI_API_KEY"))

def describe_image(image_path):
    with open(image_path, "rb") as f:
        img_bytes = f.read()

    base64_img = base64.b64encode(img_bytes).decode("utf-8")

    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "이 이미지에서 무엇이 일어나고 있는지 한 줄로 설명해줘"},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{base64_img}"}
                    }
                ]
            }
        ],
        max_tokens=100
    )

    return response.choices[0].message.content.strip()