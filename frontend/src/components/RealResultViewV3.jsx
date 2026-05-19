import { useState, useEffect } from "react";
import { useParams } from "react-router-dom";
import ThumbnailResultPage from "./result-v2/ThumbnailResultPage";
import useProjectStore from "../store/useProjectStore";
import useAuthStore from "../store/useAuthStore";
import { generateTitlesAPI } from "../api/index";

export default function RealResultViewV3({ result }) {
  const { projectId } = useParams();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const isRestoring = useAuthStore((s) => s.isRestoring);

  const [titles, setTitles] = useState([]);

  useEffect(() => {
    if (!result?.frame_scores?.length) return;
    if (isRestoring || !isLoggedIn) return;
    generateTitlesAPI(result.job_id)
      .then((res) => setTitles(res.data.titles ?? []))
      .catch(() => {});
  }, [result, isRestoring, isLoggedIn]);

  const top3 = [...result.frame_scores].sort((a, b) => b.score - a.score).slice(0, 3);

  // 팀원 ML 인수인계서 결정: 점수 계산은 백엔드에서만 / 프론트는 그대로 표시만
  // 백엔드가 score + breakdown {clip, importance, ocr} + raw 셋 다 보낸다는 전제
  // breakdown이 아직 안 오면 임시로 raw 기반 시각화 (백엔드 갱신 후 자동 백엔드값 우선)
  const thumbnails = top3.map((s, i) => {
    const bk = s.breakdown || {
      clip: Math.round(Math.min((s.clip_score || 0) / 30, 1) * 50),
      importance: Math.round(Math.min((s.importance_score || 0) / 20, 1) * 40),
      ocr: Math.round(Math.min((s.ocr_count || 0) / 50, 1) * 10),
    };
    return {
      rank: i + 1,
      score: Math.round(s.score * 100),
      image: s.thumbnail_url || result.top_thumbnail_url,
      timestamp: s.timestamp + "s",
      frameIndex: s.scene_index,
      breakdown: { content: bk.clip, visual: bk.importance, ocr: bk.ocr },
      titles: !isLoggedIn || isRestoring ? [] : titles,
    };
  });

  const frames = result.frame_scores.map((s, i) => {
    const bk = s.breakdown || {
      clip: Math.round(Math.min((s.clip_score || 0) / 30, 1) * 50),
      importance: Math.round(Math.min((s.importance_score || 0) / 20, 1) * 40),
      ocr: Math.round(Math.min((s.ocr_count || 0) / 50, 1) * 10),
    };
    return {
      rank: i + 1,
      frameIndex: s.scene_index,
      timestamp: s.timestamp + "s",
      score: Math.round(s.score * 100),
      breakdown: { content: bk.clip, visual: bk.importance, ocr: bk.ocr },
    };
  });

  return <ThumbnailResultPage projectId={projectId} projectName="" completedAt={result.completed_at} isLoggedIn={isLoggedIn && !isRestoring} thumbnails={thumbnails} frames={frames} />;
}
