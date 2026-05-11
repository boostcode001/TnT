// 시안 v3에서 추출한 결과 상세 모달.
// 사용처: RealResultView.jsx에서 카드 클릭 시 열림.
// 의존 컴포넌트: StripePlaceholder, ScoreBar, TitleChoice, RankSelector
import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { renameProjectAPI } from '../../api/index';
import useProjectStore from '../../store/useProjectStore';
import usePreferenceStore from '../../store/usePreferenceStore';

// ---------- Striped placeholder (used when a thumbnail has no real image) ----------
function StripePlaceholder({ label = "thumbnail 1920×1080", className = "" }) {
  // Subtle diagonal stripes via inline SVG data URI — no hand-drawn illustrations.
  const stripe = encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'>
       <rect width='16' height='16' fill='#ece8e0'/>
       <path d='M-4 4 L4 -4 M0 16 L16 0 M12 20 L20 12' stroke='#ddd6c7' stroke-width='1.5'/>
     </svg>`
  );
  return (
    <div
      className={`relative w-full h-full ${className}`}
      style={{ backgroundImage: `url("data:image/svg+xml;utf8,${stripe}")`, backgroundSize: "16px 16px" }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-mono text-[13px] tracking-wide text-[var(--color-tnt-text-muted)]/80 bg-stone-50/70 px-2 py-1 rounded">
          {label}
        </span>
      </div>
    </div>
  );
}

// ---------- Score bar (used in modal) ----------
function ScoreBar({ label, value, max }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <span className="text-[17px] font-medium text-[var(--color-tnt-text)]">{label}</span>
        <span className="font-mono text-[16px] tabular-nums text-[var(--color-tnt-text)]">
          <span className="text-[var(--color-tnt-text)] font-semibold">{value}</span>
          <span className="text-[var(--color-tnt-text-disabled)]"> / {max}</span>
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-[var(--color-tnt-border)] overflow-hidden">
        <div
          className="h-full rounded-full bg-[oklch(0.55_0.13_250)] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ---------- Selectable title list item (radio-style — pick one before save) ----------
function TitleChoice({ index, title, selected, onSelect }) {
  return (
    <li>
      <button
        type="button"
        role="radio"
        aria-checked={selected}
        onClick={onSelect}
        className={`w-full text-left flex gap-4 items-center p-4 rounded-xl border-2 transition-all
                    ${selected
                      ? "border-[oklch(0.55_0.13_250)] bg-[oklch(0.55_0.13_250)]/8"
                      : "border-[var(--color-tnt-border)] bg-[var(--color-tnt-surface)] hover:border-[var(--color-tnt-border-strong)] hover:bg-[var(--color-tnt-surface-alt)]"}`}
      >
        <span
          className={`shrink-0 w-12 h-12 rounded-full flex items-center justify-center font-mono font-semibold text-[24px] leading-none tabular-nums transition-colors
                      ${selected
                        ? "bg-[oklch(0.55_0.13_250)] text-white"
                        : "bg-[var(--color-tnt-surface-alt)] text-[var(--color-tnt-text-muted)]"}`}
          aria-hidden="true"
        >
          {index}
        </span>
        <p
          className="flex-1 min-w-0 text-[19px] leading-snug text-[var(--color-tnt-text)] font-medium"
          style={{ wordBreak: "keep-all" }}
        >
          {title}
        </p>
        {selected && (
          <span className="shrink-0 text-[oklch(0.45_0.12_250)]" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12 L10 17 L19 7" />
            </svg>
          </span>
        )}
      </button>
    </li>
  );
}

// ---------- Rank circle color (1위 노랑/검정, 2위 초록/흰색 고정 / 3위 기본) ----------
function getRankCircleClass(rank, active) {
  if (rank === 1) {
    // 1위: 금색 고정, 글자색만 active/inactive 분기
    return active
      ? "bg-amber-500 text-white"
      : "bg-amber-500 text-stone-500";
  }
  if (rank === 2) {
    return active
      ? "bg-emerald-500 text-white"
      : "bg-emerald-200 text-stone-500";
  }
  // 3위: 기존 active/inactive 토큰 (테마 따라 자동 전환)
  return active
    ? "bg-[oklch(0.55_0.13_250)] text-white"
    : "bg-[var(--color-tnt-surface-alt)] text-[var(--color-tnt-text-muted)]";
}

// ---------- Quiz-style rank selector (clickable numbered choices) ----------
function RankSelector({ thumbnails, activeIndex, onSelect }) {
  return (
    <div
      role="radiogroup"
      aria-label="썸네일 순위 선택"
      className="flex flex-wrap gap-3"
    >
      {thumbnails.map((t, i) => {
        const active = i === activeIndex;
        return (
          <button
            key={t.frameIndex ?? i}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onSelect(i)}
            className={`flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-full border-2 transition-all
                        text-[19px] font-medium
                        ${active
                          ? "border-[oklch(0.55_0.13_250)] bg-[oklch(0.55_0.13_250)]/8 text-[var(--color-tnt-text)]"
                          : "border-[var(--color-tnt-border)] bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text)] hover:border-[var(--color-tnt-border-strong)] hover:bg-[var(--color-tnt-surface-alt)]"}`}
          >
            <span
              className={`w-[42px] h-[42px] rounded-full flex items-center justify-center font-mono font-semibold text-[36px] tabular-nums ${getRankCircleClass(t.rank, active)}`}
              aria-hidden="true"
            >
              {t.rank}
            </span>
            
            <span className="font-mono tabular-nums text-[19px] text-[var(--color-tnt-text-muted)]">{t.score}점</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Modal ----------
// Receives the full thumbnails[] and an activeIndex so the user can switch
// ranks via the quiz-style selector inside the modal without closing.

// ---------- Rename Modal (Portal) ----------
function RenameModal({ isOpen, title, onClose, onConfirm, dontAskAgain, setDontAskAgain }) {
  if (!isOpen) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[10000] flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-[520px] mx-4 bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-2xl p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-[var(--color-tnt-text)] font-bold text-lg mb-2">프로젝트 이름 변경</p>
            <p className="text-[var(--color-tnt-text-muted)] text-sm leading-relaxed">
              선택한 제목으로 프로젝트 이름도 함께 변경할까요?
            </p>
          </div>
          <div className="bg-[var(--color-tnt-bg)] border border-[var(--color-tnt-accent)]/40 rounded-xl px-4 py-3">
            <p className="text-[var(--color-tnt-text-faint)] text-xs mb-1">변경될 이름</p>
            <p className="text-[var(--color-tnt-accent-strong)] text-sm font-semibold leading-snug break-words">{title}</p>
          </div>
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontAskAgain}
              onChange={(e) => setDontAskAgain(e.target.checked)}
              className="w-4 h-4 accent-[var(--color-tnt-accent)] cursor-pointer"
            />
            <span className="text-[var(--color-tnt-text-muted)] text-sm">
              다음부터 이 창을 보지 않기 (설정에서 다시 켤 수 있어요)
            </span>
          </label>
          <div className="flex gap-2 mt-1">
            <button
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--color-tnt-bg)] hover:bg-[var(--color-tnt-border)] text-[var(--color-tnt-text-muted)] transition-colors"
            >
              유지하기
            </button>
            <button
              onClick={onConfirm}
              className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-white transition-colors"
            >
              변경하기
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}

export default function DetailModal({ projectId, thumbnails, activeIndex, isOpen, onClose, onSelect, isLoggedIn = false }) {
  const [renameModal, setRenameModal] = useState(null);
  const [dontAskAgain, setDontAskAgain] = useState(false);
  const { renameProject } = useProjectStore();
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  // 썸네일 다운로드 헬퍼
  const downloadImage = async (filename) => {
    try {
      const url = thumbnail?.image;
      if (!url) {
        alert("썸네일 이미지를 찾을 수 없습니다.");
        return;
      }
      const res = await fetch(url);
      const blob = await res.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename + '.jpg';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
    } catch (e) {
      alert("다운로드 실패");
    }
  };

  const copyImageToClipboard = async () => {
    console.log('[copy] click', { isLoggedIn, hasImage: !!thumbnail.image, image: thumbnail.image });
    if (!isLoggedIn) { console.log('[copy] blocked: not logged in'); return; }
    try {
      if (!thumbnail.image) {
        console.log('[copy] no image url');
        alert('복사할 이미지가 없습니다.');
        return;
      }
      console.log('[copy] fetching', thumbnail.image);
      const res = await fetch(thumbnail.image, { mode: 'cors' });
      console.log('[copy] fetch ok', res.status, res.headers.get('content-type'));
      const blob = await res.blob();
      console.log('[copy] blob', blob.type, blob.size);
      let pngBlob = blob;
      if (blob.type !== 'image/png') {
        console.log('[copy] converting to png');
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement('canvas');
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext('2d').drawImage(bitmap, 0, 0);
        pngBlob = await new Promise(r => canvas.toBlob(r, 'image/png'));
        console.log('[copy] png blob', pngBlob.type, pngBlob.size);
      }
      console.log('[copy] writing to clipboard');
      await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': pngBlob })
      ]);
      console.log('[copy] DONE');
      alert('이미지 복사됨');
    } catch (err) {
      console.error('[copy] failed:', err);
      alert('이미지 복사 실패: ' + (err.message || 'unknown'));
    }
  };

  const handleDefaultSave = () => {
    if (!isLoggedIn) return;
    const safeName = (chosen || `thumbnail_${activeIndex + 1}`).replace(/[\/:*?"<>|]/g, "_").slice(0, 80);
    downloadImage(safeName);
    if (chosen && usePreferenceStore.getState().renameModalEnabled) setTimeout(() => setRenameModal({ title: chosen }), 500);
  };

  const handleCustomSave = () => {
    if (!isLoggedIn) return;
    if (!showCustomInput) {
      setCustomName(chosen || `thumbnail_${activeIndex + 1}`);
    }
    setShowCustomInput((v) => !v);
  };

  const handleCustomConfirm = () => {
    if (!isLoggedIn) return;
    const safeName = customName.trim().replace(/[\/:*?"<>|]/g, "_").slice(0, 100);
    if (!safeName) return;
    downloadImage(safeName);
    setShowCustomInput(false);
    setCustomName("");
    if (usePreferenceStore.getState().renameModalEnabled) setTimeout(() => setRenameModal({ title: safeName }), 500);
  };

  const [selectedTitle, setSelectedTitle] = useState(null); // index of chosen title
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customName, setCustomName] = useState("");

  // Two-phase mount so we get an enter transition.
  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      const id = requestAnimationFrame(() => setShown(true));
      return () => cancelAnimationFrame(id);
    } else if (mounted) {
      setShown(false);
      const t = setTimeout(() => setMounted(false), 200);
      return () => clearTimeout(t);
    }
  }, [isOpen, mounted]);

  // Reset title selection when switching ranks or closing.
  useEffect(() => {
    setSelectedTitle(null);
    setShowCustomInput(false);
    setCustomName("");
  }, [activeIndex, isOpen]);

  // Esc to close
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!mounted || activeIndex == null || !thumbnails?.[activeIndex]) return null;

  const thumbnail = thumbnails[activeIndex];
  const breakdown = thumbnail.breakdown || { content: 0, visual: 0, ocr: 0 };
  const titles = thumbnail.titles || [];
  const chosen = selectedTitle != null ? titles[selectedTitle] : null;
  const hasChoice = chosen != null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      role="dialog"
      aria-modal="true"
      aria-label="썸네일 상세 정보"
    >
      {/* Backdrop */}
      <button
        type="button"
        aria-label="닫기"
        onClick={onClose}
        className={`absolute inset-0 bg-stone-950/55 transition-opacity duration-200 ease-out ${
          shown ? "opacity-100" : "opacity-0"
        }`}
      />

      {/* Panel */}
      <div
        className={`relative bg-[var(--color-tnt-surface-alt)] rounded-2xl shadow-2xl overflow-visible flex flex-col
                    w-[44vw] min-w-[720px] max-w-[1100px] max-h-[85vh]
                    lg:w-[50vw] xl:w-[56vw]
                    transition-all duration-200 ease-out
                    ${shown ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-2 scale-[0.98]"}`}
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="absolute -top-5 -right-5 z-30 w-12 h-12 flex items-center justify-center
                     rounded-full bg-[var(--color-tnt-surface)] hover:bg-[var(--color-tnt-surface-alt)] text-[var(--color-tnt-text)]
                     border border-[var(--color-tnt-border)] shadow-sm transition-colors"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6 L18 18 M18 6 L6 18" />
          </svg>
        </button>

        {/* Scrollable content */}
        <div className="overflow-y-auto">
          {/* Quiz-style rank selector */}
          <div className="px-8 pt-7 pb-5 pr-20">
            <div className="text-[40px] font-semibold text-[var(--color-tnt-text)] mb-3">
              순위 선택
            </div>
            <RankSelector thumbnails={thumbnails} activeIndex={activeIndex} onSelect={onSelect} />
          </div>

          {/* TOP — full-width thumbnail with copy button at bottom-right */}
          <div className="px-8">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-[var(--color-tnt-border)] bg-[var(--color-tnt-surface-alt)]">
              {thumbnail.image ? (
                <img src={thumbnail.image} alt="" className="w-full h-full object-cover" />
              ) : (
                <StripePlaceholder label={`thumbnail · rank ${thumbnail.rank}`} />
              )}
              <div className="absolute top-4 left-4 flex items-center gap-2">
                <span className="px-3 py-1.5 rounded-full bg-stone-900/85 text-stone-50 font-mono text-[13px] tracking-wide">
                  RANK {thumbnail.rank}
                </span>
              </div>

              {/* 복사 — bottom-right of thumbnail. Copies the chosen title. */}
              <button
                type="button"
                disabled={!isLoggedIn}
                onClick={copyImageToClipboard}
                className={`absolute bottom-4 right-4 flex items-center gap-2 px-4 py-2.5 rounded-lg
                            text-[15px] font-medium shadow-sm transition-all
                            ${isLoggedIn
                              ? "bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text)] hover:bg-[var(--color-tnt-surface-alt)] border border-[var(--color-tnt-border)]"
                              : "bg-[var(--color-tnt-surface)]/70 text-[var(--color-tnt-text-disabled)] border border-[var(--color-tnt-border)] cursor-not-allowed"}`}
                title={isLoggedIn ? "이미지를 클립보드에 복사" : "로그인이 필요합니다"}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15 V6 a2 2 0 0 1 2 -2 h9" />
                </svg>
                복사
              </button>
            </div>

            {/* Timestamp + frame */}
            <div className="mt-4 flex items-center gap-5 text-[14px] text-[var(--color-tnt-text-muted)] font-mono tabular-nums">
              <span>타임스탬프 {thumbnail.timestamp || "—"}</span>
            </div>
          </div>

          {/* AI 추천 제목 — directly below the thumbnail */}
          <div className="px-8 pt-9">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-[22px] font-semibold text-[var(--color-tnt-text)]">AI 추천 제목</h3>
              <span className="text-[14px] text-[var(--color-tnt-text-muted)]">하나를 선택하세요</span>
            </div>
            <ol role="radiogroup" aria-label="AI 추천 제목" className="space-y-3">
              {titles.map((t, i) => (
                <TitleChoice
                  key={i}
                  index={i + 1}
                  title={t}
                  selected={selectedTitle === i}
                  onSelect={() => setSelectedTitle(i)}
                />
              ))}
            </ol>

            {/* 다른 이름 토글 입력란 — 제목 영역과 액션 버튼 사이 */}
            {showCustomInput && (
              <div className="mt-5 flex items-center gap-2">
                <input
                  type="text"
                  autoFocus
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleCustomConfirm();
                    if (e.key === "Escape") { setShowCustomInput(false); setCustomName(""); }
                  }}
                  placeholder="저장할 파일 이름을 입력하세요"
                  className="flex-1 px-4 py-3 rounded-lg text-[16px] bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text)] border border-[var(--color-tnt-border-strong)] focus:outline-none focus:border-[oklch(0.55_0.13_250)]"
                />
                <button
                  type="button"
                  onClick={handleCustomConfirm}
                  disabled={!customName.trim()}
                  className={`px-5 py-3 rounded-lg text-[15px] font-semibold transition-all
                              ${customName.trim()
                                ? "bg-[oklch(0.45_0.12_250)] text-white hover:bg-[oklch(0.40_0.12_250)]"
                                : "bg-[var(--color-tnt-border)] text-[var(--color-tnt-text-disabled)] cursor-not-allowed"}`}
                >
                  확인
                </button>
                <button
                  type="button"
                  onClick={() => { setShowCustomInput(false); setCustomName(""); }}
                  className="px-5 py-3 rounded-lg text-[15px] font-medium bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text)] border border-[var(--color-tnt-border)] hover:bg-[var(--color-tnt-surface-alt)] transition-all"
                >
                  취소
                </button>
              </div>
            )}

            {/* Final actions — enabled only after a choice is made */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!hasChoice || !isLoggedIn}
                onClick={handleDefaultSave}
                title={!isLoggedIn ? "로그인이 필요합니다" : (hasChoice ? "기본 이름으로 저장" : "먼저 제목을 선택하세요")}
                className={`px-6 py-3 rounded-lg text-[16px] font-semibold transition-all
                            ${(hasChoice && isLoggedIn)
                              ? "bg-[oklch(0.45_0.12_250)] text-white hover:bg-[oklch(0.40_0.12_250)]"
                              : "bg-[var(--color-tnt-border)] text-[var(--color-tnt-text-disabled)] cursor-not-allowed"}`}
              >
                저장
              </button>
              <button
                type="button"
                disabled={!isLoggedIn}
                onClick={handleCustomSave}
                title={isLoggedIn ? "이름을 직접 입력해서 저장" : "로그인이 필요합니다"}
                className={`px-6 py-3 rounded-lg text-[16px] font-medium transition-all
                            ${isLoggedIn
                              ? "bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text)] border border-[var(--color-tnt-border-strong)] hover:bg-[var(--color-tnt-surface-alt)]"
                              : "bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text-disabled)] border border-[var(--color-tnt-border)] cursor-not-allowed"}`}
              >
                다른 이름
              </button>
              <span className="text-[14px] text-[var(--color-tnt-text-muted)]" style={{ wordBreak: "keep-all" }}>
                {hasChoice
                  ? <>선택됨: <span className="text-[var(--color-tnt-text)] font-medium">{chosen}</span></>
                  : "제목을 선택하거나 ‘다른 이름’으로 직접 입력해 저장할 수 있습니다."}
              </span>
            </div>
          </div>

          {/* 상세 분석 — vertical, single column at the bottom */}
          <div className="px-8 pt-10 pb-10">
            <div className="flex items-baseline justify-between mb-5">
              <h2 className="text-[28px] leading-tight font-semibold text-[var(--color-tnt-text)] tracking-tight">
                상세 분석
              </h2>
              <p className="text-[15px] text-[var(--color-tnt-text-muted)] font-mono tabular-nums">
                총점 <span className="text-[var(--color-tnt-text)] font-semibold text-[18px]">{thumbnail.score}</span>
                <span className="text-[var(--color-tnt-text-disabled)]"> / 100</span>
              </p>
            </div>

            <div className="space-y-5">
              <ScoreBar label="내용 적합성" value={breakdown.content} max={50} />
              <ScoreBar label="시각적 임팩트" value={breakdown.visual} max={40} />
              <ScoreBar label="OCR 정보 전달력" value={breakdown.ocr} max={10} />
            </div>
          </div>
        </div>
        <RenameModal
          isOpen={!!renameModal}
          title={renameModal?.title}
          dontAskAgain={dontAskAgain}
          setDontAskAgain={setDontAskAgain}
          onClose={() => {
            if (dontAskAgain) usePreferenceStore.getState().setRenameModalEnabled(false);
            setRenameModal(null);
            setDontAskAgain(false);
          }}
          onConfirm={async () => {
            if (dontAskAgain) usePreferenceStore.getState().setRenameModalEnabled(false);
            if (!projectId) {
              setRenameModal(null);
              setDontAskAgain(false);
              return;
            }
            try {
              await renameProjectAPI(projectId, renameModal.title);
              renameProject(projectId, renameModal.title);
            } catch (e) {
              console.error("이름 변경 실패:", e);
            }
            setRenameModal(null);
            setDontAskAgain(false);
          }}
        />
      </div>
    </div>
  );
}

// ---------- Thumbnail card ----------

// ---------- Collapsible section wrapper ----------
// Header on the left; chevron toggle on the top-right.

// ---------- Frame score table ----------

// ---------- Page (default export equivalent) ----------

