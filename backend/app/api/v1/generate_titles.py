import os
import json
import base64
from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from openai import AsyncOpenAI
from app.api.v1.auth import get_current_user
from app.core.database import db

router = APIRouter()
client = AsyncOpenAI(api_key=os.getenv("OPENAI_API_KEY"))

class GenerateTitlesRequest(BaseModel):
    job_id: str
    custom_prompt: str = ""

class GenerateTitlesResponse(BaseModel):
    titles: list[str]

@router.post("/generate-titles", response_model=GenerateTitlesResponse)
async def generate_titles(
    req: GenerateTitlesRequest,
    current_user=Depends(get_current_user),
):
    from bson import ObjectId

    job = await db["analysis_jobs"].find_one({"_id": ObjectId(req.job_id)})
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if str(job.get("user_id")) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Forbidden")

    # 이미 저장된 제목이 있으면 바로 반환
    existing_titles = job.get("result", {}).get("titles")
    if existing_titles and not req.custom_prompt:
        return GenerateTitlesResponse(titles=existing_titles)

    # 썸네일 이미지 읽기
    image_path = f"/app/static/thumbnails/{req.job_id}_top1.jpg"
    if not os.path.exists(image_path):
        raise HTTPException(status_code=404, detail="썸네일 이미지를 찾을 수 없습니다")

    with open(image_path, "rb") as f:
        image_b64 = base64.b64encode(f.read()).decode("utf-8")

    custom_instruction = f"\n추가 요구사항: {req.custom_prompt}" if req.custom_prompt else ""

    prompt = f"""이 이미지는 유튜브 영상의 핵심 썸네일 장면입니다.
이 이미지를 보고 어울리는 유튜브 제목을 5개 생성해주세요.
조건:
- 각 제목은 30자 이내
- 클릭을 유도하는 매력적인 한국어 제목
- 서로 다른 분위기의 제목 5개{custom_instruction}

반드시 JSON 형식으로만 응답하세요:
{{"titles": ["제목1", "제목2", "제목3", "제목4", "제목5"]}}"""

    try:
        response = await client.chat.completions.create(
            model="gpt-4o",
            messages=[{
                "role": "user",
                "content": [
                    {
                        "type": "image_url",
                        "image_url": {
                            "url": f"data:image/jpeg;base64,{image_b64}",
                            "detail": "low"
                        }
                    },
                    {
                        "type": "text",
                        "text": prompt
                    }
                ]
            }],
            response_format={"type": "json_object"},
            max_tokens=300,
            temperature=0.8,
        )
        data = json.loads(response.choices[0].message.content)
        titles = data.get("titles", [])
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"OpenAI 호출 실패: {str(e)}")

    # MongoDB에 저장
    await db["analysis_jobs"].update_one(
        {"_id": ObjectId(req.job_id)},
        {"$set": {"result.titles": titles}}
    )

    return GenerateTitlesResponse(titles=titles)
