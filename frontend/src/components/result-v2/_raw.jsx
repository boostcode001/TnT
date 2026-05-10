// ThumbnailResult.jsx — single-file component, default export.
// Renders the result page for a YouTube thumbnail recommendation service.
// Korean UI; large, legible type; calm warm-neutral palette.

const { useState, useEffect, useCallback } = React;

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
        <span className="font-mono text-[13px] tracking-wide text-stone-500/80 bg-stone-50/70 px-2 py-1 rounded">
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
        <span className="text-[17px] font-medium text-stone-800">{label}</span>
        <span className="font-mono text-[16px] tabular-nums text-stone-700">
          <span className="text-stone-900 font-semibold">{value}</span>
          <span className="text-stone-400"> / {max}</span>
        </span>
      </div>
      <div className="h-2.5 w-full rounded-full bg-stone-200 overflow-hidden">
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
                      : "border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50"}`}
      >
        <span
          className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center font-mono font-semibold text-[16px] tabular-nums transition-colors
                      ${selected
                        ? "bg-[oklch(0.55_0.13_250)] text-white"
                        : "bg-stone-100 text-stone-600"}`}
          aria-hidden="true"
        >
          {index}
        </span>
        <p
          className="flex-1 min-w-0 text-[19px] leading-snug text-stone-900 font-medium pt-1"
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
                          ? "border-[oklch(0.55_0.13_250)] bg-[oklch(0.55_0.13_250)]/8 text-stone-900"
                          : "border-stone-200 bg-white text-stone-700 hover:border-stone-300 hover:bg-stone-50"}`}
          >
            <span
              className={`w-8 h-8 rounded-full flex items-center justify-center font-mono font-semibold text-[15px] tabular-nums
                          ${active
                            ? "bg-[oklch(0.55_0.13_250)] text-white"
                            : "bg-stone-100 text-stone-600"}`}
              aria-hidden="true"
            >
              {t.rank}
            </span>
            <span>{t.rank}위</span>
            <span className="font-mono tabular-nums text-[14px] text-stone-500">{t.score}점</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------- Modal ----------
// Receives the full thumbnails[] and an activeIndex so the user can switch
// ranks via the quiz-style selector inside the modal without closing.
function DetailModal({ thumbnails, activeIndex, isOpen, onClose, onSelect }) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [selectedTitle, setSelectedTitle] = useState(null); // index of chosen title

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
  useEffect(() => { setSelectedTitle(null); }, [activeIndex, isOpen]);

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
        className={`relative bg-stone-50 rounded-2xl shadow-2xl overflow-hidden flex flex-col
                    w-[50vw] min-w-[900px] max-w-[1400px] max-h-[92vh]
                    lg:w-[60vw] xl:w-[70vw]
                    transition-all duration-200 ease-out
                    ${shown ? "opacity-100 translate-y-0 scale-100" : "opacity-0 translate-y-2 scale-[0.98]"}`}
      >
        {/* Close */}
        <button
          type="button"
          onClick={onClose}
          aria-label="닫기"
          className="absolute top-4 right-4 z-20 w-12 h-12 flex items-center justify-center
                     rounded-full bg-white/95 hover:bg-white text-stone-700 hover:text-stone-900
                     border border-stone-200 shadow-sm transition-colors"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M6 6 L18 18 M18 6 L6 18" />
          </svg>
        </button>

        {/* Scrollable content */}
        <div className="overflow-y-auto">
          {/* Quiz-style rank selector */}
          <div className="px-8 pt-7 pb-5 pr-20">
            <div className="text-[13px] font-mono uppercase tracking-[0.14em] text-stone-500 mb-3">
              순위 선택
            </div>
            <RankSelector thumbnails={thumbnails} activeIndex={activeIndex} onSelect={onSelect} />
          </div>

          {/* TOP — full-width thumbnail with copy button at bottom-right */}
          <div className="px-8">
            <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-stone-200 bg-stone-100">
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
                disabled={!hasChoice}
                onClick={() => hasChoice && navigator.clipboard?.writeText(chosen)}
                className={`absolute bottom-4 right-4 flex items-center gap-2 px-4 py-2.5 rounded-lg
                            text-[15px] font-medium shadow-sm transition-all
                            ${hasChoice
                              ? "bg-white text-stone-900 hover:bg-stone-50 border border-stone-200"
                              : "bg-white/70 text-stone-400 border border-stone-200 cursor-not-allowed"}`}
                title={hasChoice ? `복사: ${chosen}` : "먼저 제목을 선택하세요"}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="9" y="9" width="11" height="11" rx="2" />
                  <path d="M5 15 V6 a2 2 0 0 1 2 -2 h9" />
                </svg>
                복사
              </button>
            </div>

            {/* Timestamp + frame */}
            <div className="mt-4 flex items-center gap-5 text-[14px] text-stone-500 font-mono tabular-nums">
              <span>타임스탬프 {thumbnail.timestamp || "—"}</span>
              <span className="text-stone-300">·</span>
              <span>프레임 #{thumbnail.frameIndex ?? "—"}</span>
            </div>
          </div>

          {/* AI 추천 제목 — directly below the thumbnail */}
          <div className="px-8 pt-9">
            <div className="flex items-baseline justify-between mb-4">
              <h3 className="text-[22px] font-semibold text-stone-900">AI 추천 제목</h3>
              <span className="text-[14px] text-stone-500">하나를 선택하세요</span>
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

            {/* Final actions — enabled only after a choice is made */}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={!hasChoice}
                onClick={() => {}}
                className={`px-6 py-3 rounded-lg text-[16px] font-semibold transition-all
                            ${hasChoice
                              ? "bg-[oklch(0.45_0.12_250)] text-white hover:bg-[oklch(0.40_0.12_250)]"
                              : "bg-stone-200 text-stone-400 cursor-not-allowed"}`}
              >
                저장
              </button>
              <button
                type="button"
                disabled={!hasChoice}
                onClick={() => {}}
                className={`px-6 py-3 rounded-lg text-[16px] font-medium transition-all
                            ${hasChoice
                              ? "bg-white text-stone-800 border border-stone-300 hover:bg-stone-50"
                              : "bg-white text-stone-300 border border-stone-200 cursor-not-allowed"}`}
              >
                다른 이름
              </button>
              <span className="text-[14px] text-stone-500" style={{ wordBreak: "keep-all" }}>
                {hasChoice
                  ? <>선택됨: <span className="text-stone-900 font-medium">{chosen}</span></>
                  : "위 1·2·3 중 하나를 클릭하면 저장 또는 다른 이름으로 진행할 수 있습니다."}
              </span>
            </div>
          </div>

          {/* 상세 분석 — vertical, single column at the bottom */}
          <div className="px-8 pt-10 pb-10">
            <div className="flex items-baseline justify-between mb-5">
              <h2 className="text-[28px] leading-tight font-semibold text-stone-900 tracking-tight">
                상세 분석
              </h2>
              <p className="text-[15px] text-stone-500 font-mono tabular-nums">
                총점 <span className="text-stone-900 font-semibold text-[18px]">{thumbnail.score}</span>
                <span className="text-stone-400"> / 100</span>
              </p>
            </div>

            <div className="space-y-5">
              <ScoreBar label="내용 적합성" value={breakdown.content} max={50} />
              <ScoreBar label="시각적 임팩트" value={breakdown.visual} max={40} />
              <ScoreBar label="OCR 정보 전달력" value={breakdown.ocr} max={10} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Thumbnail card ----------
function ThumbnailCard({ thumbnail, onClick }) {
  const rankStyles = {
    1: "bg-[oklch(0.55_0.13_250)] text-white",
    2: "bg-stone-800 text-white",
    3: "bg-stone-300 text-stone-800",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-white rounded-2xl border border-stone-200 overflow-hidden
                 cursor-pointer transition-all duration-200 ease-out
                 hover:-translate-y-0.5 hover:shadow-lg hover:border-stone-300
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.55_0.13_250)] focus-visible:ring-offset-2"
    >
      <div className="relative w-full aspect-video bg-stone-100">
        {thumbnail.image ? (
          <img src={thumbnail.image} alt="" className="w-full h-full object-cover" />
        ) : (
          <StripePlaceholder label={`thumbnail · rank ${thumbnail.rank}`} />
        )}
        <span
          className={`absolute top-3 left-3 w-9 h-9 rounded-full flex items-center justify-center
                      font-semibold text-[16px] tabular-nums shadow-sm ${rankStyles[thumbnail.rank] || "bg-stone-200 text-stone-700"}`}
          aria-label={`${thumbnail.rank}위`}
        >
          {thumbnail.rank}
        </span>
      </div>
      <div className="p-5 flex items-baseline justify-between">
        <div>
          <div className="text-[14px] text-stone-500 mb-0.5">추천 점수</div>
          <div className="font-mono tabular-nums">
            <span className="text-[28px] font-semibold text-stone-900">{thumbnail.score}</span>
            <span className="text-[16px] text-stone-400"> / 100</span>
          </div>
        </div>
        <span className="text-[14px] text-stone-500 group-hover:text-[oklch(0.45_0.12_250)] transition-colors">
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
    <section className="bg-white rounded-2xl border border-stone-200 overflow-hidden">
      <header className="px-6 py-4 border-b border-stone-200 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="text-[20px] font-semibold text-stone-900">{title}</h3>
          {subtitle && <p className="text-[14px] text-stone-500 mt-0.5">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={() => setOpen(o => !o)}
          aria-expanded={open}
          aria-label={open ? "접기" : "펼치기"}
          className="shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-[14px] font-medium
                     text-stone-700 bg-stone-50 hover:bg-stone-100 border border-stone-200 transition-colors"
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
          <thead className="bg-stone-50 text-[14px] text-stone-500">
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
          <tbody className="text-[16px] text-stone-800">
            {frames.map((f) => (
              <tr key={f.frameIndex} className="border-t border-stone-100">
                <td className="px-6 py-4 font-semibold tabular-nums">{f.rank}</td>
                <td className="px-6 py-4 font-mono text-[15px] text-stone-600">#{f.frameIndex}</td>
                <td className="px-6 py-4 font-mono text-[15px] text-stone-600">{f.timestamp}</td>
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
function ThumbnailResultPage({ projectName, thumbnails, frames }) {
  const [openIndex, setOpenIndex] = useState(null);
  const isOpen = openIndex !== null;
  const onClose = useCallback(() => setOpenIndex(null), []);


  // Lock body scroll when modal open
  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [isOpen]);

  return (
    <div className="min-h-screen bg-[oklch(0.98_0.005_80)] text-stone-900">
      <div className="max-w-[1280px] mx-auto px-8 py-12">
        {/* Header */}
        <header className="mb-10">
          <div className="text-[14px] font-mono uppercase tracking-[0.14em] text-stone-500">
            {projectName}
          </div>
          <h1 className="mt-2 text-[40px] leading-tight font-semibold tracking-tight text-stone-900">
            AI 추천 썸네일
          </h1>
          <p className="mt-3 text-[17px] text-stone-600 max-w-2xl" style={{ wordBreak: "keep-all" }}>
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


        <footer className="pt-8 border-t border-stone-200 text-[14px] text-stone-500 font-mono tabular-nums">
          분석 완료 · {new Date().toISOString().slice(0, 10)}
        </footer>
      </div>

      <DetailModal
        thumbnails={thumbnails}
        activeIndex={openIndex}
        isOpen={isOpen}
        onClose={onClose}
        onSelect={setOpenIndex}
      />
    </div>
  );
}

window.ThumbnailResultPage = ThumbnailResultPage;
