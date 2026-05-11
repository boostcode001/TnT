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

  const thumbnails = top3.map((s, i) => ({
    rank: i + 1,
    score: Math.round(s.score * 100),
    image: result.top_thumbnail_url,
    timestamp: s.timestamp + "s",
    frameIndex: s.scene_index,
    breakdown: {
      content: Math.round(Math.min((s.clip_score || 0) / 30, 1) * 50),
      visual: Math.round(Math.min((s.importance_score || 0) / 20, 1) * 40),
      ocr: Math.round(Math.min((s.ocr_count || 0) / 50, 1) * 10),
    },
    titles: !isLoggedIn || isRestoring ? [] : titles,
  }));

  const frames = result.frame_scores.map((s, i) => ({
    rank: i + 1,
    frameIndex: s.scene_index,
    timestamp: s.timestamp + "s",
    score: Math.round(s.score * 100),
    breakdown: {
      content: Math.round(Math.min((s.clip_score || 0) / 30, 1) * 50),
      visual: Math.round(Math.min((s.importance_score || 0) / 20, 1) * 40),
      ocr: Math.round(Math.min((s.ocr_count || 0) / 50, 1) * 10),
    },
  }));

  return <ThumbnailResultPage projectId={projectId} projectName="" completedAt={result.completed_at} isLoggedIn={isLoggedIn && !isRestoring} thumbnails={thumbnails} frames={frames} />;
}
