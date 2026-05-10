// 실제 ML 분석 결과 뷰 — GET /analysis/job/:id/result 응답을 시각화
// 순서: 상위 썸네일 → 요약 카드 → 프레임 스코어(접기/펼치기)
import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useParams } from "react-router-dom";
import { BarChart2, ChevronDown, ChevronUp, X } from "lucide-react";
import SimpleBarChart from "./SimpleBarChart";
import { renameProjectAPI } from "../api/index";
import useProjectStore from "../store/useProjectStore";
import useAuthStore from "../store/useAuthStore";

import { generateTitlesAPI } from '../api/index';
// ── AI API 호출 추상화 함수 ──
async function generateTitlesWithAI(jobId, customPrompt = '') {
  const res = await generateTitlesAPI(jobId, customPrompt);
  return res.data.titles ?? [];
}

// ── 프로젝트 이름 변경 제안 모달 ────────────────────────────────
function RenameModal({ title, onConfirm, onCancel }) {
  return createPortal(
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/60"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        className="relative w-full max-w-[380px] mx-4 bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-2xl p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-[var(--color-tnt-text)] font-bold text-lg mb-1">프로젝트 이름 변경</p>
            <p className="text-[var(--color-tnt-text-muted)] text-base leading-relaxed">
              이 썸네일의 AI 생성 제목으로 프로젝트 이름을 변경할까요?
            </p>
          </div>
          <div className="bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-accent)]/40 rounded-xl px-4 py-3">
            <p className="text-[var(--color-tnt-text-faint)] text-[22px] mb-1">변경될 이름</p>
            <p className="text-[var(--color-tnt-accent-strong)] text-base font-semibold leading-snug">{title}</p>
          </div>
          <div className="flex flex-col gap-2">
            <button
              onClick={onConfirm}
              className="w-full py-2.5 rounded-xl text-base font-semibold bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-[var(--color-tnt-bg)] transition-colors"
            >
              변경하기
            </button>
            <button
              onClick={onCancel}
              className="w-full py-2.5 rounded-xl text-base font-semibold bg-[var(--color-tnt-border)] hover:bg-[var(--color-tnt-border-strong)] text-[var(--color-tnt-text-muted)] transition-colors"
            >
              그냥 두기
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── 썸네일 hover 상세 팝업 (Steam 카드 스타일) ──────────────────
function ThumbnailHoverCard({ s, pos, rank, title, onMouseEnter, onMouseLeave }) {
  return createPortal(
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{
        position: 'fixed',
        top: pos.y,
        left: pos.x,
        zIndex: 99999,
        width: '260px',
        cursor: 'default',
      }}
    >
      <div
        className="bg-[var(--color-tnt-bg)] border border-[var(--color-tnt-border)] rounded-xl shadow-2xl overflow-hidden"
        style={{ animation: 'fadeIn 0.15s ease' }}
      >
        {/* 상단: 썸네일 플레이스홀더 */}
        <div
          className="relative w-full h-[30px]"
          style={{ background: 'linear-gradient(135deg, var(--color-tnt-surface-alt) 0%, var(--color-tnt-surface-alt) 100%)' }}
        >
          <div
            style={{
              position: 'absolute',
              top: '8px',
              left: '8px',
              background: rank === 1 ? 'var(--color-tnt-accent)' : rank === 2 ? 'var(--color-tnt-success)' : 'var(--color-tnt-accent-strong)',
              color: 'var(--color-tnt-text)',
              fontSize: '11px',
              fontWeight: 'bold',
              padding: '2px 8px',
              borderRadius: '6px',
            }}
          >
            {rank}위
          </div>
        </div>

        {/* AI 생성 제목 */}
        <div className="px-3 pt-3 pb-1">
          {title ? (
            <p className="text-[var(--color-tnt-text)] text-[26px] font-semibold leading-snug">{title}</p>
          ) : (
            <div className="h-4 bg-[var(--color-tnt-surface)] rounded animate-pulse w-3/4" />
          )}
        </div>

        <div className="mx-3 my-2 h-px bg-[var(--color-tnt-border)]" />

        {/* 종합 점수 */}
        <div className="px-3 pb-2 flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[var(--color-tnt-text-muted)] text-[22px]">종합 점수</span>
            <span className={`text-base font-bold ${s.score >= 0.8 ? 'text-green-400' : s.score >= 0.6 ? 'text-yellow-400' : 'text-red-400'}`}>
              {Math.round(s.score * 100)}점
            </span>
          </div>
          <div className="w-full h-1.5 bg-[var(--color-tnt-border)] rounded-full">
            <div
              className={`h-full rounded-full ${s.score >= 0.8 ? 'bg-green-400' : s.score >= 0.6 ? 'bg-yellow-400' : 'bg-red-400'}`}
              style={{ width: `${s.score * 100}%` }}
            />
          </div>
        </div>

        <div className="mx-3 mb-2 h-px bg-[var(--color-tnt-border)]" />

        {/* 점수 구성 */}
        <div className="px-3 pb-3 flex flex-col gap-1.5">
          <p className="text-[var(--color-tnt-text-faint)] text-[20px] uppercase tracking-wider mb-0.5">점수 구성</p>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[22px]">
              <span className="text-[var(--color-tnt-text-muted)]">내용 적합성</span>
              <span className="text-green-400 font-semibold">{Math.round(Math.min((s.clip_score||0)/30,1)*50)}/50</span>
            </div>
            <div className="text-[20px] text-[var(--color-tnt-text-faint)]">CLIP 모델 — 영상 전체 대표도</div>
            <div className="w-full h-1 bg-[var(--color-tnt-border)] rounded-full">
              <div className="h-full rounded-full bg-green-400/60" style={{ width: `${Math.min((s.clip_score||0)/30,1)*50}%` }} />
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[22px]">
              <span className="text-[var(--color-tnt-text-muted)]">시각적 임팩트</span>
              <span className="text-yellow-400 font-semibold">{Math.round(Math.min((s.importance_score||0)/20,1)*40)}/40</span>
            </div>
            <div className="text-[20px] text-[var(--color-tnt-text-faint)]">움직임 · 장면 변화 · 대비</div>
            <div className="w-full h-1 bg-[var(--color-tnt-border)] rounded-full">
              <div className="h-full rounded-full bg-yellow-400/60" style={{ width: `${Math.min((s.importance_score||0)/20,1)*40}%` }} />
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <div className="flex justify-between text-[22px]">
              <span className="text-[var(--color-tnt-text-muted)]">OCR 정보 전달력</span>
              <span className="text-[var(--color-tnt-accent-strong)] font-semibold">{Math.round(Math.min((s.ocr_count||0)/50,1)*10)}/10</span>
            </div>
            <div className="text-[20px] text-[var(--color-tnt-text-faint)]">화면 내 텍스트 분석</div>
            <div className="w-full h-1 bg-[var(--color-tnt-border)] rounded-full">
              <div className="h-full rounded-full bg-[var(--color-tnt-accent-strong)]/60" style={{ width: `${Math.min((s.ocr_count||0)/50,1)*10}%` }} />
            </div>
          </div>
        </div>

        {/* 씬 정보 */}
        <div className="mx-3 mb-3 bg-[var(--color-tnt-surface)] rounded-lg px-3 py-2 flex justify-between">
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[var(--color-tnt-text-faint)] text-[20px]">씬</span>
            <span className="text-[var(--color-tnt-text)] text-sm font-semibold">{s.scene_index}</span>
          </div>
          <div className="w-px bg-[var(--color-tnt-border)]" />
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[var(--color-tnt-text-faint)] text-[20px]">타임스탬프</span>
            <span className="text-[var(--color-tnt-text)] text-sm font-semibold">{s.timestamp}s</span>
          </div>
          <div className="w-px bg-[var(--color-tnt-border)]" />
          <div className="flex flex-col items-center gap-0.5">
            <span className="text-[var(--color-tnt-text-faint)] text-[20px]">순위</span>
            <span className="text-[var(--color-tnt-accent-strong)] text-sm font-semibold">{rank}위</span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── 썸네일 확대 라이트박스 ────────────────────────────────────
function ImageLightbox({ src, alt, onClose }) {
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/80 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative max-w-3xl w-full mx-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute -top-10 right-0 text-[var(--color-tnt-text-muted)] hover:text-[var(--color-tnt-text)] transition-colors text-base flex items-center gap-1"
        >
          <X size={16} /> ESC로 닫기
        </button>
        {src ? (
          <img src={src} alt={alt} className="w-full rounded-xl shadow-2xl" />
        ) : (
          <div
            className="w-full aspect-video rounded-xl flex flex-col items-center justify-center gap-3"
            style={{ background: 'linear-gradient(135deg, var(--color-tnt-surface-alt) 0%, var(--color-tnt-surface-alt) 100%)' }}
          >
          </div>
        )}
      </div>

    </div>
  );
}

// ── 썸네일 카드 저장 버튼 그룹 ──────────────────────────────
function ThumbnailActions({ s, thumbnailUrl, onRenamePropose }) {
  const [copied, setCopied] = useState(false);
  const [customNameOpen, setCustomNameOpen] = useState(false);
  const [customNameValue, setCustomNameValue] = useState('');
  // TODO: DB 연동 시 isPublic 상태를 서버에 저장
  const [isPublic, setIsPublic] = useState(false);

  const handleCopy = async () => {
    const text = thumbnailUrl || `score: ${Math.round(s.score * 100)}점, timestamp: ${s.timestamp}s`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  const downloadBlob = async (filename) => {
    if (!thumbnailUrl) return;
    try {
      const response = await fetch(thumbnailUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  const handleSave = () => {
    downloadBlob(`thumbnail_${s.scene_index}_${s.timestamp}s.png`);
  };

  const handleCustomSave = () => {
    if (!customNameValue.trim()) return;
    const name = customNameValue.trim();
    downloadBlob(name.endsWith('.png') ? name : `${name}.png`);
    setCustomNameOpen(false);
    setCustomNameValue('');
  };

  const btnCls = [
    'flex-1 py-1.5 rounded-lg text-[22px] border transition-colors',
    'bg-[var(--color-tnt-surface)] border-[var(--color-tnt-border)] text-[var(--color-tnt-text-muted)]',
    'hover:border-[var(--color-tnt-accent)]/60 hover:text-[var(--color-tnt-accent-strong)]',
  ].join(' ');

  const btnDisabledCls = [
    'flex-1 py-1.5 rounded-lg text-[22px] border',
    'bg-[var(--color-tnt-surface)] border-[var(--color-tnt-border)] text-[var(--color-tnt-text-muted)]',
    'opacity-40 cursor-not-allowed',
  ].join(' ');

  return (
    <div className="px-2.5 pb-2.5 flex flex-col gap-1.5">
      <div className="flex gap-1">
        <button onClick={handleCopy} className={btnCls}>
          {copied ? '✓ 복사됨' : '📋 복사'}
        </button>
        <button
          onClick={handleSave}
          disabled={!thumbnailUrl}
          className={thumbnailUrl ? btnCls : btnDisabledCls}
        >
          {thumbnailUrl ? '💾 저장' : '준비 중'}
        </button>
        <button
          onClick={() => thumbnailUrl && setCustomNameOpen((v) => !v)}
          disabled={!thumbnailUrl}
          className={thumbnailUrl ? btnCls : btnDisabledCls}
        >
          📁 다른 이름
        </button>
      </div>

      {onRenamePropose && (
        <button
          onClick={onRenamePropose}
          className="w-full py-1.5 rounded-lg text-[22px] border transition-colors bg-[var(--color-tnt-surface)] border-[var(--color-tnt-accent)]/40 text-[var(--color-tnt-accent-strong)] hover:bg-[var(--color-tnt-accent)]/10 mt-1"
        >
          📝 AI 제목으로 프로젝트 이름 변경
        </button>
      )}

      {customNameOpen && (
        <div className="flex gap-1">
          <input
            autoFocus
            value={customNameValue}
            onChange={(e) => setCustomNameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleCustomSave();
              if (e.key === 'Escape') { setCustomNameOpen(false); setCustomNameValue(''); }
            }}
            placeholder="파일명 입력"
            className="flex-1 bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] focus:border-[var(--color-tnt-accent)] rounded-lg px-2 py-1 text-[22px] text-[var(--color-tnt-text)] outline-none transition-colors"
          />
          <button
            onClick={handleCustomSave}
            className="px-3 py-1 bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-[var(--color-tnt-text)] text-[22px] rounded-lg transition-colors shrink-0"
          >
            저장
          </button>
        </div>
      )}
    </div>
  );
}

export default function RealResultView({ result }) {
  const { projectId } = useParams();
  const renameProject = useProjectStore((s) => s.renameProject);

  // 프레임 스코어 섹션 펼침 여부 (기본 접힘)
  const [showChart, setShowChart] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  // 프레임 목록 전체 보기 여부 (기본 3개만 표시)
  const [showAllFrames, setShowAllFrames] = useState(false);

  // AI 생성 제목
  const [titles, setTitles] = useState({});
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const isRestoring = useAuthStore((s) => s.isRestoring);
  const [titlesLoading, setTitlesLoading] = useState(false);

  // 프로젝트 이름 변경 모달
  const [renameModal, setRenameModal] = useState(null);

  // 썸네일 확대 라이트박스
  const [lightbox, setLightbox] = useState(null);

  // hover 카드
  const [hoveredCard, setHoveredCard] = useState(null);
  const [hoverPos, setHoverPos] = useState({ x: 0, y: 0 });
  const [isHoveringPopup, setIsHoveringPopup] = useState(false);
  const hideTimer = useRef(null);

  // 차트는 상위 3개 프레임만 표시 (score 내림차순 정렬)
  const chartData = [...result.frame_scores]
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((s) => ({ label: `${s.timestamp}s`, value: Math.round(s.score * 100) }));

  // 썸네일 섹션도 동일한 상위 3개 사용
  const top3 = [...result.frame_scores].sort((a, b) => b.score - a.score).slice(0, 3);

  // AI 제목 생성
  useEffect(() => {
    if (!result?.frame_scores?.length) return;
    if (isRestoring) return;
    if (!isLoggedIn) return;

    const top3Frames = [...result.frame_scores]
      .sort((a, b) => b.score - a.score)
      .slice(0, 3);

    setTitlesLoading(true);
    generateTitlesWithAI(result.job_id, result.customPrompt ?? '')
      .then((generatedTitles) => {
        const titleMap = {};
        top3Frames.forEach((t, i) => {
          titleMap[`${t.scene_index}_${t.timestamp}`] = generatedTitles[i] ?? '';
        });
        setTitles(titleMap);
      })
      .catch(() => {
        // 실패 시 빈 상태 유지
      })
      .finally(() => setTitlesLoading(false));
  }, [result, isRestoring]);

  return (
    <>
    <div className="flex flex-col gap-3.5" style={{ animation: "fadeIn 0.4s ease" }}>

      {/* 1. 상위 썸네일 — score 높은 순 3개 카드 가로 나열 */}
      <div className="bg-[var(--color-tnt-surface)] rounded-[14px] border border-[var(--color-tnt-border)] overflow-hidden">
        <div className="p-3 px-4 border-b border-[var(--color-tnt-border)]">
          <p className="text-[var(--color-tnt-text-muted)] text-[26px] font-medium">상위 썸네일</p>
        </div>
        <div className="p-3.5 px-4 flex flex-col gap-3">
          {top3.map((s, i) => (
            <div
              key={i}
              className="bg-[var(--color-tnt-bg)] border border-[var(--color-tnt-border)] rounded-[10px] overflow-hidden flex"
              style={{ position: 'relative', zIndex: 0 }}
              onMouseEnter={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                const popupW = 260;
                const popupH = 440;

                const spaceRight = window.innerWidth - rect.right;
                const x = spaceRight > popupW + 16
                  ? rect.right + 12
                  : rect.left - popupW;

                let y = rect.top;
                if (y + popupH > window.innerHeight - 16) {
                  y = window.innerHeight - popupH - 16;
                }
                if (y < 16) y = 16;

                clearTimeout(hideTimer.current);
                setHoverPos({ x, y });
                setHoveredCard(i);
              }}
              onMouseLeave={() => { hideTimer.current = setTimeout(() => setHoveredCard(null), 100); }}
            >
              {/* 이미지 영역 */}
              <div
                className="relative shrink-0 w-[220px] h-[160px] overflow-hidden cursor-pointer"
                onClick={() => setLightbox({ src: result.top_thumbnail_url, alt: `썸네일 ${i + 1}` })}
              >
                {result.top_thumbnail_url ? (
                  <img
                    src={result.top_thumbnail_url}
                    alt={`썸네일 ${i + 1}`}
                    className="w-full h-full object-cover block"
                  />
                ) : (
                  <div
                    className="w-full h-full flex flex-col items-center justify-center gap-1.5"
                    style={{ background: 'linear-gradient(135deg, var(--color-tnt-surface-alt) 0%, var(--color-tnt-surface-alt) 100%)', position: 'relative', zIndex: 0 }}
                  >
                  </div>
                )}
              </div>

              {/* 우측 정보 영역 */}
              <div className="flex-1 flex flex-col p-3 min-w-0">
                {/* AI 생성 제목 */}
                <div className="mb-2">
                  {titlesLoading ? (
                    <div className="h-4 bg-[var(--color-tnt-surface)] rounded animate-pulse w-3/4" />
                  ) : titles[`${s.scene_index}_${s.timestamp}`] ? (
                    <p className="text-[var(--color-tnt-text)] text-[26px] font-semibold leading-snug line-clamp-2">
                      {titles[`${s.scene_index}_${s.timestamp}`]}
                    </p>
                  ) : (
                    <p className="text-[var(--color-tnt-text-faint)] text-[24px]">제목 생성 중...</p>
                  )}
                </div>

                {/* 점수 바 */}
                <div className="flex items-center gap-2 mb-3">
                  <span className={`text-base font-bold ${s.score >= 0.8 ? 'text-green-400' : s.score >= 0.6 ? 'text-yellow-400' : 'text-red-400'}`}>
                    {Math.round(s.score * 100)}점
                  </span>
                  <div className="flex-1 h-1.5 bg-[var(--color-tnt-border)] rounded-full">
                    <div
                      className={`h-full rounded-full ${s.score >= 0.8 ? 'bg-green-400' : s.score >= 0.6 ? 'bg-yellow-400' : 'bg-red-400'}`}
                      style={{ width: `${s.score * 100}%` }}
                    />
                  </div>
                </div>

                {/* 저장 버튼 그룹 */}
                <div className="mt-auto">
                  <ThumbnailActions
                    s={s}
                    thumbnailUrl={result.top_thumbnail_url}
                    onRenamePropose={
                      titles[`${s.scene_index}_${s.timestamp}`]
                        ? () => setRenameModal({ title: titles[`${s.scene_index}_${s.timestamp}`] })
                        : undefined
                    }
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2. 요약 카드 — 씬 수 / 프레임 수 / 분석된 프레임 수 */}
      <div className="flex gap-3 flex-wrap">
        {[
          { label: "씬 수", value: result.scene_count },
          { label: "프레임 수", value: result.frame_count },
          { label: "분석 프레임", value: result.frame_scores.length },
        ].map(({ label, value }) => (
          <div key={label} className="flex-[1_1_80px] bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-xl p-3.5 px-4 text-center">
            <p className="mb-1 text-[var(--color-tnt-text-faint)] text-[22px] uppercase tracking-wider">{label}</p>
            <p className="text-green-400 text-4xl font-bold">{value}</p>
          </div>
        ))}
      </div>

      {/* 3. 프레임 스코어 — 기본 접힘, "상세 분석 보기" 버튼으로 펼침 */}
      <div className="bg-[var(--color-tnt-surface)] rounded-[14px] border border-[var(--color-tnt-border)] overflow-hidden">
        <div className={`p-3 px-4 flex items-center justify-between ${showDetail ? "border-b border-[var(--color-tnt-border)]" : ""}`}>
          <p className="text-[var(--color-tnt-text-muted)] text-[26px] font-medium">프레임 스코어</p>
          <button
            onClick={() => setShowDetail((v) => !v)}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-sm cursor-pointer transition-all ${
              showDetail ? "bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-accent)]/60 text-[var(--color-tnt-accent-strong)]" : "bg-transparent border border-[var(--color-tnt-border)] text-[var(--color-tnt-text-muted)] hover:border-[var(--color-tnt-border-strong)]"
            }`}
          >
            {showDetail ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            {showDetail ? "숨기기" : "상세 분석 보기"}
          </button>
        </div>

        {showDetail && (
          <>
            {/* 차트 토글 버튼 */}
            <div className="pt-2.5 px-4 pb-1 flex justify-end">
              <button
                onClick={() => setShowChart((v) => !v)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-[7px] text-sm cursor-pointer transition-all ${
                  showChart ? "bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-accent)]/60 text-[var(--color-tnt-accent-strong)]" : "bg-transparent border border-[var(--color-tnt-border)] text-[var(--color-tnt-text-muted)] hover:border-[var(--color-tnt-border-strong)]"
                }`}
              >
                <BarChart2 size={13} />
                {showChart ? "차트 숨기기" : "차트로 보기"}
              </button>
            </div>

            {/* 상위 3개 프레임을 바 차트로 시각화 */}
            {showChart && (
              <div className="px-4 pt-1 pb-3">
                <SimpleBarChart data={chartData} />
              </div>
            )}

            {/* 프레임 목록: 기본 3개, "전체 보기" 버튼으로 전체 펼침 */}
            <div className="px-4 pt-2 pb-4 flex flex-col gap-1.5">
              {(showAllFrames ? result.frame_scores : result.frame_scores.slice(0, 3)).map((s, i) => (
                <div key={i} className="flex items-center gap-2.5 py-1.5 px-2.5 rounded-lg bg-[var(--color-tnt-bg)]">
                  <span className="text-[var(--color-tnt-text-faint)] text-[22px] w-[50px] shrink-0">씬 {s.scene_index}</span>
                  <span className="text-[var(--color-tnt-text-muted)] text-[22px] w-[55px] shrink-0">{s.timestamp}s</span>
                  {/* 점수 비율만큼 바 너비를 채움, 점수 구간별 색상 적용 */}
                  <div className="flex-1 h-1.5 bg-[var(--color-tnt-border)] rounded-sm">
                    <div
                      className={`h-full rounded-sm transition-all duration-600 ${s.score >= 0.8 ? "bg-green-400" : s.score >= 0.6 ? "bg-yellow-400" : "bg-red-400"}`}
                      style={{ width: `${s.score * 100}%` }}
                    />
                  </div>
                  <span className="text-[var(--color-tnt-text)] text-sm font-semibold w-9 text-right shrink-0">
                    {Math.round(s.score * 100)}
                  </span>
                </div>
              ))}
              {/* 3개 초과일 때만 "전체 보기" 버튼 표시 */}
              {result.frame_scores.length > 3 && (
                <button
                  onClick={() => setShowAllFrames((v) => !v)}
                  className="mt-1 py-[7px] rounded-lg bg-transparent border border-[var(--color-tnt-border)] text-[var(--color-tnt-text-faint)] text-sm cursor-pointer transition-all w-full hover:border-green-400 hover:text-green-400"
                >
                  {showAllFrames ? "접기" : `전체 보기 (${result.frame_scores.length}개)`}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>

    {lightbox && (
      <ImageLightbox
        src={lightbox.src}
        alt={lightbox.alt}
        onClose={() => setLightbox(null)}
      />
    )}
    {hoveredCard !== null && (
      <ThumbnailHoverCard
        s={top3[hoveredCard]}
        pos={hoverPos}
        rank={hoveredCard + 1}
        title={titles[`${top3[hoveredCard].scene_index}_${top3[hoveredCard].timestamp}`]}
        onMouseEnter={() => { clearTimeout(hideTimer.current); setIsHoveringPopup(true); }}
        onMouseLeave={() => { setIsHoveringPopup(false); hideTimer.current = setTimeout(() => setHoveredCard(null), 100); }}
      />
    )}
    {renameModal && (
      <RenameModal
        title={renameModal.title}
        onConfirm={async () => {
          try {
            await renameProjectAPI(projectId, renameModal.title);
            renameProject(projectId, renameModal.title);
          } catch {}
          setRenameModal(null);
        }}
        onCancel={() => setRenameModal(null)}
      />
    )}
    </>
  );
}
