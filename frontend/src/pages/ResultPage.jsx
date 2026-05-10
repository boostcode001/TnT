import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import useProjectStore from '../store/useProjectStore';
import useAuthStore from '../store/useAuthStore';
import WorkContent from './WorkContent';

// ── ResultHeader ────────────────────────────────────────────
function ResultHeader({ project, resultData }) {
  return (
    <div className="bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-2xl p-4 mb-6 flex items-center justify-between gap-4 flex-wrap">
      <div className="flex items-center gap-3">
        <span className="text-[var(--color-tnt-text)] font-semibold text-sm truncate">{project.name}</span>
        <span className={`px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${
          project.status === 'failed'
            ? 'bg-red-500/20 text-red-400'
            : resultData
              ? 'bg-green-500/20 text-green-400'
              : 'bg-yellow-500/20 text-yellow-400'
        }`}>
          {project.status === 'failed' ? '❌ 분석 실패' : resultData ? '✅ 분석 완료' : '⏳ 분석 중'}
        </span>
      </div>
      {resultData && (
        <div className="flex gap-3 text-[var(--color-tnt-text-muted)] text-xs">
          <span>🎬 씬 {resultData.scene_count}개</span>
          <span>🖼 프레임 {resultData.frame_count}개</span>
          <span>📊 분석 {resultData.frame_scores?.length ?? 0}개</span>
        </div>
      )}
    </div>
  );
}

export default function ResultPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const projects = useProjectStore((s) => s.projects);
  const fetchProjects = useProjectStore((s) => s.fetchProjects);
  const loading = useProjectStore((s) => s.loading);
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const [resultData, setResultData] = useState(null);

  useEffect(() => {
    if (isLoggedIn) {
      const found = projects.find((p) => p.id === projectId) ??
                    projects.find((p) => String(p.id) === String(projectId));
      if (!found) {
        fetchProjects();
      }
    }
  }, [isLoggedIn, projectId]);

  const project =
    projects.find((p) => p.id === projectId) ??
    projects.find((p) => String(p.id) === String(projectId));

  if (!project) {
    if (loading) {
      return (
        <div className="flex items-center justify-center h-64 gap-3 text-[var(--color-tnt-text-muted)]">
          <div className="w-5 h-5 border-2 border-[var(--color-tnt-accent)] border-t-transparent rounded-full animate-spin" />
          <span className="text-base">프로젝트 불러오는 중...</span>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4 text-[var(--color-tnt-text-muted)]">
        <p>프로젝트를 찾을 수 없습니다.</p>
        <button
          onClick={() => navigate('/dashboard')}
          className="text-[var(--color-tnt-accent-strong)] hover:text-[var(--color-tnt-accent-strong)] text-base transition-colors"
        >
          ← 대시보드로 돌아가기
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <button
          onClick={() => navigate('/dashboard')}
          className="text-[var(--color-tnt-text-faint)] hover:text-[var(--color-tnt-text)] transition-colors text-xs"
        >
          ← 대시보드
        </button>
        <span className="text-[var(--color-tnt-border)]">/</span>
        <h1 className="text-base font-bold text-[var(--color-tnt-text)] truncate">{project.name}</h1>
      </div>

      {project.status === 'failed' ? (
        <div className="flex flex-col items-center justify-center h-64 gap-3 text-[var(--color-tnt-text-muted)]">
          <span className="text-6xl">❌</span>
          <p className="text-lg">분석 중 오류가 발생했습니다.</p>
          <p className="text-base text-[var(--color-tnt-text-faint)]">영상을 다시 업로드해 주세요.</p>
          <button
            onClick={() => navigate('/upload')}
            className="mt-2 bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-[var(--color-tnt-text)] text-base font-semibold px-5 py-2.5 rounded-xl transition-colors"
          >
            다시 업로드하기
          </button>
        </div>
      ) : project.last_job_id ? (
        <>
          <ResultHeader project={project} resultData={resultData} />
          <WorkContent
            key={project.id}
            workTitle={project.name}
            jobId={project.last_job_id}
            onResult={(data) => setResultData(data)}
          />
        </>
      ) : (
        <div className="flex flex-col items-center justify-center h-64 gap-3 text-[var(--color-tnt-text-muted)]">
          <span className="text-6xl">⏳</span>
          <p className="text-lg">분석이 아직 시작되지 않았습니다.</p>
          <button
            onClick={() => navigate('/upload')}
            className="mt-2 bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-[var(--color-tnt-text)] text-base font-semibold px-5 py-2.5 rounded-xl transition-colors"
          >
            영상 업로드하기
          </button>
        </div>
      )}
    </div>
  );
}
