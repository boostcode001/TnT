"""
generate-titles API (v13)

새 tnt_engine pipeline 도입 후:
- 분석 단계에서 GPT-4o-mini 텍스트 모델이 이미 제목 5개 생성 + CLIP 재랭킹 완료
- analysis_jobs.result.titles 에 저장됨
- 본 API는 캐시 hit 전용 — 저장된 titles 그대로 반환

Fallback (캐시 미스, 예: 옛 데이터):
- analysis_jobs.result.top_thumbnail_url 의 실제 파일 경로 사용
  (새 pipeline: {job_id}_thumbnail_candidate_1.jpg)
  (v12 이전: {job_id}_top1.jpg — 호환 유지)
- GPT-4o Vision으로 1회 생성 후 저장

⚠️ custom_prompt 파라미터: v12에서 사용자 지정 프롬프트 기능 제거됨.
하지만 옛 클라이언트 호환 위해 인자 자체는 남김 (기본값 빈 문자열, 무시).
"""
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
    custom_prompt: str = ""  # 옛 클라이언트 호환용. 사용 안 함.


class GenerateTitlesResponse(BaseModel):
    titles: list[str]


def _resolve_thumbnail_path(job_id: str, top_thumbnail_url: str | None) -> str | None:
    """
    Fallback용 썸네일 경로 결정.
    1순위: result.top_thumbnail_url 의 실제 파일 경로 (새 pipeline 산출물)
    2순위: 옛 _top1.jpg (v12 이전 호환)
    """
    # 1) result.top_thumbnail_url 에서 파일명 추출
    if top_thumbnail_url:
        # 예: "/static/thumbnails/abc_thumbnail_candidate_1.jpg" → "abc_thumbnail_candidate_1.jpg"
        filename = os.path.basename(top_thumbnail_url)
        candidate = f"/app/static/thumbnails/{filename}"
        if os.path.exists(candidate):
            return candidate

    # 2) 옛 명명 규칙 fallback
    legacy = f"/app/static/thumbnails/{job_id}_top1.jpg"
    if os.path.exists(legacy):
        return legacy

    # 3) 새 명명 규칙 직접 추정 fallback
    new_default = f"/app/static/thumbnails/{job_id}_thumbnail_candidate_1.jpg"
    if os.path.exists(new_default):
        return new_default

    return None


def _titles_from_pipeline_result(titles_field) -> list[str]:
    """
    새 pipeline의 result.titles 는 [{rank, title, clip_score}] 형식.
    옛 데이터는 ["제목1", "제목2", ...] 평문 list.
    둘 다 처리.
    """
    if not titles_field:
        return []
    out = []
    for item in titles_field:
        if isinstance(item, dict):
            t = item.get("title")
            if t:
                out.append(t)
        elif isinstance(item, str):
            out.append(item)
    return out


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

    result = job.get("result", {}) or {}

    # 캐시 hit — 정상 경로 (새 pipeline)
    cached = _titles_from_pipeline_result(result.get("titles"))
    if cached:
        return GenerateTitlesResponse(titles=cached)

    # ============ 이하 Fallback ============
    # 새 pipeline 도입 후엔 캐시 미스가 발생하지 않아야 정상.
    # 옛 데이터 또는 pipeline 제목 생성 실패 시 GPT-4o Vision으로 1회 생성.
    image_path = _resolve_thumbnail_path(req.job_id, result.get("top_thumbnail_url"))
    if not image_path:
        raise HTTPException(status_code=404, detail="썸네일 이미지를 찾을 수 없습니다")

    with open(image_path, "rb") as f:
        image_b64 = base64.b64encode(f.read()).decode("utf-8")

    prompt = """이 이미지는 유튜브 영상의 핵심 썸네일 장면입니다.
이 이미지를 보고 어울리는 유튜브 제목을 5개 생성해주세요.
조건:
- 각 제목은 30자 이내
- 클릭을 유도하는 매력적인 한국어 제목
- 서로 다른 분위기의 제목 5개

반드시 JSON 형식으로만 응답하세요:
{"titles": ["제목1", "제목2", "제목3", "제목4", "제목5"]}"""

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
                    {"type": "text", "text": prompt}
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

    # MongoDB에 저장 (평문 list 형식 — 옛 호환)
    await db["analysis_jobs"].update_one(
        {"_id": ObjectId(req.job_id)},
        {"$set": {"result.titles": titles}}
    )

    return GenerateTitlesResponse(titles=titles)
