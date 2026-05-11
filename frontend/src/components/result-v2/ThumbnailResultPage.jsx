// ThumbnailResult.jsx — single-file component, default export.
// Renders the result page for a YouTube thumbnail recommendation service.
// Korean UI; large, legible type; calm warm-neutral palette.

import { useState, useEffect, useCallback } from 'react';
import DetailModal from './DetailModal';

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
        className={`w-full text-left flex gap-4 items-start p-4 rounded-xl border-2 transition-all
                    ${selected
                      ? "border-[oklch(0.55_0.13_250)] bg-[oklch(0.55_0.13_250)]/8"
                      : "border-[var(--color-tnt-border)] bg-[var(--color-tnt-surface)] hover:border-[var(--color-tnt-border-strong)] hover:bg-[var(--color-tnt-surface-alt)]"}`}
      >
        <span
          className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center font-mono font-semibold text-[16px] tabular-nums transition-colors
                      ${selected
                        ? "bg-[oklch(0.55_0.13_250)] text-white"
                        : "bg-[var(--color-tnt-surface-alt)] text-[var(--color-tnt-text-muted)]"}`}
          aria-hidden="true"
        >
          {index}
        </span>
        <p
          className="flex-1 min-w-0 text-[19px] leading-snug text-[var(--color-tnt-text)] font-medium pt-1"
          style={{ wordBreak: "keep-all" }}
        >
          {title}
        </p>
        {selected && (
          <span className="shrink-0 mt-1 text-[oklch(0.45_0.12_250)]" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12 L10 17 L19 7" />
            </svg>
          </span>
        )}
      </button>
    </li>
  );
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
            className={`flex items-center gap-3 pl-3 pr-5 py-2.5 rounded-full border-2 transition-all
                        text-[16px] font-medium
                        ${active
                          ? "border-[oklch(0.55_0.13_250)] bg-[oklch(0.55_0.13_250)]/8 text-[var(--color-tnt-text)]"
                          : "border-[var(--color-tnt-border)] bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text)] hover:border-[var(--color-tnt-border-strong)] hover:bg-[var(--color-tnt-surface-alt)]"}`}
          >
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center font-mono font-semibold text-[15px] tabular-nums
                          ${active
                            ? "bg-[oklch(0.55_0.13_250)] text-white"
                            : "bg-[var(--color-tnt-surface-alt)] text-[var(--color-tnt-text-muted)]"}`}
              aria-hidden="true"
            >
              {t.rank}
            </span>
            <span>{t.rank}위</span>
            <span className="font-mono tabular-nums text-[14px] text-[var(--color-tnt-text-muted)]">{t.score}점</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Modal ----------
// Receives the full thumbnails[] and an activeIndex so the user can switch
// ranks via the quiz-style selector inside the modal without closing.

// ---------- Thumbnail card ----------
function ThumbnailCard({ thumbnail, onClick }) {
  const rankStyles = {
    1: "bg-[oklch(0.55_0.13_250)] text-white",
    2: "bg-stone-800 text-white",
    3: "bg-stone-300 text-[var(--color-tnt-text)]",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-[var(--color-tnt-surface)] rounded-2xl border border-[var(--color-tnt-border)] overflow-hidden
                 cursor-pointer transition-all duration-200 ease-out
                 hover:-translate-y-0.5 hover:shadow-lg hover:border-[var(--color-tnt-border-strong)]
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.55_0.13_250)] focus-visible:ring-offset-2"
    >
      <div className="relative w-full aspect-video bg-[var(--color-tnt-surface-alt)]">
        {thumbnail.image ? (
          <img src={thumbnail.image} alt="" className="w-full h-full object-cover" />
        ) : (
          <StripePlaceholder label={`thumbnail · rank ${thumbnail.rank}`} />
        )}
        <span
          className={`absolute top-3 left-3 w-9 h-9 rounded-full flex items-center justify-center
                      font-semibold text-[16px] tabular-nums shadow-sm ${rankStyles[thumbnail.rank] || "bg-[var(--color-tnt-border)] text-[var(--color-tnt-text)]"}`}
          aria-label={`${thumbnail.rank}위`}
        >
          {thumbnail.rank}
        </span>
      </div>
      <div className="p-5 flex items-baseline justify-between">
        <div>
          <div className="text-[14px] text-[var(--color-tnt-text-muted)] mb-0.5">추천 점수</div>
          <div className="font-mono tabular-nums">
            <span className="text-[28px] font-semibold text-[var(--color-tnt-text)]">{thumbnail.score}</span>
            <span className="text-[16px] text-[var(--color-tnt-text-disabled)]"> / 100</span>
          </div>
        </div>
        <span className="text-[14px] text-[var(--color-tnt-text-muted)] group-hover:text-[oklch(0.45_0.12_250)] transition-colors">
          상세 보기 →
        </span>
      </div>
    </button>
  );
}

// ---------- Collapsible section wrapper ----------
// Header on the left; chevron toggle on the top-right.
function CollapsibleSection({ title, subtitle, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="bg-[var(--color-tnt-surface)] rounded-2xl border border-[var(--color-tnt-border)] overflow-hidden">
      <header className="px-6 py-4 border-b border-[var(--color-tnt-border)] flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[20px] font-semibold text-[var(--color-tnt-text)]">{title}</h3>
          {subtitle && <p className="text-[14px] text-[var(--color-tnt-text-muted)] mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          aria-label={open ? "접기" : "펼치기"}
          className="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[14px] font-medium
                     text-[var(--color-tnt-text)] bg-[var(--color-tnt-surface-alt)] hover:bg-[var(--color-tnt-surface-alt)] border border-[var(--color-tnt-border)] transition-colors"
        >
          <span className="font-mono">{open ? "접기" : "펼치기"}</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
               className={`transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
            <path d="M6 9 L12 15 L18 9" />
          </svg>
        </button>
      </header>
      {open && <div>{children}</div>}
    </section>
  );
}

// ---------- Frame score table ----------
function FrameScoreTable({ frames }) {
  return (
    <CollapsibleSection title="프레임 점수표" subtitle="상위 프레임의 항목별 점수">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="bg-[var(--color-tnt-surface-alt)] text-[14px] text-[var(--color-tnt-text-muted)]">
            <tr>
              <th className="px-6 py-3 font-medium">순위</th>
              <th className="px-6 py-3 font-medium">프레임</th>
              <th className="px-6 py-3 font-medium">타임스탬프</th>
              <th className="px-6 py-3 font-medium text-right">내용</th>
              <th className="px-6 py-3 font-medium text-right">시각</th>
              <th className="px-6 py-3 font-medium text-right">OCR</th>
              <th className="px-6 py-3 font-medium text-right">총점</th>
            </tr>
          </thead>
          <tbody className="text-[16px] text-[var(--color-tnt-text)]">
            {frames.map((f) => (
              <tr key={f.frameIndex} className="border-t border-[var(--color-tnt-border)]">
                <td className="px-6 py-4 font-semibold tabular-nums">{f.rank}</td>
                <td className="px-6 py-4 font-mono text-[15px] text-[var(--color-tnt-text-muted)]">#{f.frameIndex}</td>
                <td className="px-6 py-4 font-mono text-[15px] text-[var(--color-tnt-text-muted)]">{f.timestamp}</td>
                <td className="px-6 py-4 text-right tabular-nums">{f.breakdown.content}</td>
                <td className="px-6 py-4 text-right tabular-nums">{f.breakdown.visual}</td>
                <td className="px-6 py-4 text-right tabular-nums">{f.breakdown.ocr}</td>
                <td className="px-6 py-4 text-right tabular-nums font-semibold">{f.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </CollapsibleSection>
  );
}

// ---------- Page (default export equivalent) ----------
export default function ThumbnailResultPage({ projectId, projectName, completedAt, thumbnails, frames, isLoggedIn = false }) {
  const [openIndex, setOpenIndex] = useState(null);
  const isOpen = openIndex !== null;
  const onClose = useCallback(() => setOpenIndex(null), []);


  // Lock body scroll when modal open
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  return (
    <div className="min-h-screen bg-[var(--color-tnt-bg)] text-[var(--color-tnt-text)]">
      <div className="max-w-[1600px] mx-auto px-6 py-6">
        {/* Header */}
        <header className="mb-6">
          <div className="text-[14px] font-mono uppercase tracking-[0.14em] text-[var(--color-tnt-text-muted)]">
            {projectName}
          </div>
          <h1 className="mt-2 text-[28px] leading-tight font-semibold tracking-tight text-[var(--color-tnt-text)]">
            AI 추천 썸네일
          </h1>
          <p className="mt-3 text-[14px] text-[var(--color-tnt-text-muted)] max-w-2xl" style={{ wordBreak: "keep-all" }}>
            업로드하신 영상에서 추출한 상위 3개 프레임입니다. 각 카드를 클릭하면 점수 분석과 추천 제목을 확인할 수 있습니다.
          </p>
        </header>

        {/* Top 3 cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          {thumbnails.map((t, i) => (
            <ThumbnailCard key={t.frameIndex} thumbnail={t} onClick={() => setOpenIndex(i)} />
          ))}
        </section>

        {/* Frame score table */}
        <div className="mb-8">
          <FrameScoreTable frames={frames} />
        </div>


        <footer className="pt-8 border-t border-[var(--color-tnt-border)] text-[14px] text-[var(--color-tnt-text-muted)] font-mono tabular-nums">
          분석 완료 · {completedAt ? new Date(completedAt).toLocaleDateString("ko-KR") : "-"}
        </footer>
      </div>

      <DetailModal
        projectId={projectId}
        isLoggedIn={isLoggedIn}
        thumbnails={thumbnails}
        activeIndex={openIndex}
        isOpen={isOpen}
        onClose={onClose}
        onSelect={setOpenIndex}
      />
    </div>
  );
}

