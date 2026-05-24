// 분석 결과 페이지 — jobId가 있으면 API 폴링, 없으면 목 분석 결과 표시
import { useState, useEffect } from "react";
import { Loader } from "lucide-react";
import { getJobStatusAPI, getJobResultAPI } from "../api/index";
import LoadingSkeleton from "../components/LoadingSkeleton";
import ImageSet from "../components/ImageSet";
import RealResultView from "../components/RealResultViewV3";

// 무한 폴링 방지: 최대 300회(약 10분) 이후 타임아웃 처리. 긴 영상(15분+) 대응
const MAX_POLL_COUNT = 450;

export default function WorkContent({ workTitle, jobId, onResult }) {
  // loading: 분석 중 / done: 완료 / failed: 진짜 실패 / timeout: 폴링 한계 초과 (백엔드는 진행 중일 수 있음)
  const [status, setStatus] = useState("loading");
  // 현재 파이프라인 단계 (씬감지 / 임베딩 / 스코어링)
  const [pipelineStep, setPipelineStep] = useState(null);
  // 분석 완료 후 결과 데이터 (null이면 목 결과 표시)
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!jobId) {
      // jobId가 없으면 비로그인 체험 모드 — 2.8초 후 목 결과 표시
      const t = setTimeout(() => setStatus("done"), 2800);
      return () => clearTimeout(t);
    }

    // 실제 분석 작업 폴링 시작
    let cancelled = false;
    let pollCount = 0;

    const poll = async () => {
      // cancelled 또는 최대 횟수 초과 시 폴링 종료
      while (!cancelled && pollCount < MAX_POLL_COUNT) {
        try {
          // GET /analysis/job/:jobId — 현재 상태 조회
          const res = await getJobStatusAPI(jobId);
          const { status: s, pipeline_step } = res.data;
          setPipelineStep(pipeline_step);

          if (s === "done") {
            // 완료 시 결과 데이터 별도 요청 후 렌더링
            const r = await getJobResultAPI(jobId);
            setResult(r.data);
            setStatus("done");
            onResult?.(r.data);
            return;
          }
          if (s === "failed") { setStatus("failed"); return; }

          pollCount++;
          // 2초 간격으로 재조회 (서버 부하 최소화)
          await new Promise((resolve) => setTimeout(resolve, 2000));
        } catch {
          if (!cancelled) setStatus("failed");
          return;
        }
      }
      // 최대 횟수 초과: failed 아님 — 백엔드는 계속 분석 중일 수 있음
      if (!cancelled && pollCount >= MAX_POLL_COUNT) setStatus("timeout");
    };

    poll();
    // 컴포넌트 언마운트 또는 jobId 변경 시 폴링 중단
    return () => { cancelled = true; };
  }, [jobId]);

  // 파이프라인 단계별 사용자 친화적 레이블
  const stepLabel = {
    scene_detect: "영상의 핵심 장면을 찾고 있어요 🎬",
    embedding: "썸네일 후보를 분석하고 있어요 🖼",
    scoring: "어떤 썸네일이 가장 좋을지 고르고 있어요 ✨",
    done: "완료",
  };

  const pipelineSteps = ['scene_detect', 'embedding', 'scoring'];
  const currentStepIdx = pipelineSteps.indexOf(pipelineStep);

  return (
    <div className="flex flex-col gap-4">
      {/* 채팅 형태 UI: 상단은 유저 질문, 하단은 AI 응답 */}
      <div className="bg-[var(--color-tnt-surface)] rounded-2xl border border-[var(--color-tnt-border)] overflow-hidden">
        {/* 유저 질문 영역 */}
        <div className="py-2 px-3 border-b border-[var(--color-tnt-border)]">
          <div className="flex gap-2.5 items-center">
            <div className="w-5 h-5 rounded-full bg-[var(--color-tnt-accent)] flex items-center justify-center text-[22px] font-bold shrink-0 text-[var(--color-tnt-bg)]">U</div>
            <p className="text-[var(--color-tnt-text)] text-xs">{workTitle} 분석 결과를 보여줘</p>
          </div>
        </div>

        {/* AI 응답 영역 */}
        <div className="py-2 px-3">
          <div className="flex gap-2.5 items-start">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-[var(--color-tnt-accent)] to-[var(--color-tnt-accent-strong)] flex items-center justify-center text-[22px] font-bold shrink-0 text-[var(--color-tnt-text)]">G</div>

            <div className="flex-1">
              {/* 분석 중: 파이프라인 단계 표시 + 스켈레톤 */}
              {status === "loading" && (
                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2.5">
                      <Loader size={16} className="text-[var(--color-tnt-accent)] animate-spin shrink-0" />
                      <p className="text-[var(--color-tnt-text-muted)] text-xs">
                        {jobId && pipelineStep
                          ? stepLabel[pipelineStep] || "잠시만 기다려주세요..."
                          : "최적의 썸네일과 제목을 구상하고 있어요 💭"}
                      </p>
                    </div>
                    {jobId && (
                      <div className="flex gap-1.5 pl-7">
                        {pipelineSteps.map((step, stepIdx) => {
                          const isDone = stepIdx < currentStepIdx;
                          const isActive = stepIdx === currentStepIdx;
                          return (
                            <div
                              key={step}
                              className={[
                                'flex-1 h-1 rounded-full transition-all duration-500',
                                isDone ? 'bg-[var(--color-tnt-accent)]' :
                                isActive ? 'bg-[var(--color-tnt-accent)]/50 animate-pulse' :
                                'bg-[var(--color-tnt-border)]',
                              ].join(' ')}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <LoadingSkeleton />
                </div>
              )}

              {status === "failed" && (
                <p className="text-red-500 text-xs">분석 중 오류가 발생했습니다.</p>
              )}

              {status === "timeout" && (
                <p className="text-[var(--color-tnt-text-muted)] text-xs">
                  분석이 예상보다 오래 걸리고 있어요. 사이드바에서 다시 눌러 결과를 확인해주세요.
                </p>
              )}

              {status === "done" && (
                result ? (
                  // 실제 분석 결과가 있으면 RealResultView로 렌더링
                  <div className="flex flex-col gap-3.5">
                    <p className="text-[var(--color-tnt-text-muted)] text-xs leading-relaxed">분석이 완료되었습니다.</p>
                    <RealResultView result={result} />
                  </div>
                ) : (
                  // jobId가 없는 목 모드 — ImageSet 5개로 플레이스홀더 표시
                  <div className="flex flex-col gap-3.5" style={{ animation: "fadeIn 0.4s ease" }}>
                    <p className="text-[var(--color-tnt-text-muted)] text-xs leading-relaxed">분석이 완료되었습니다. 이미지별로 차트와 제목을 설정할 수 있습니다.</p>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <ImageSet key={i} index={i} workTitle={workTitle} />
                    ))}
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
