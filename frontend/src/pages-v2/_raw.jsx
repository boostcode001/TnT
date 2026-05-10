// Dashboard.jsx — single-file React component for the TNT dashboard.
// Default export: DashboardPage. Exposes itself on window for the HTML preview.

const { useState, useEffect, useRef, useMemo, useCallback } = React;

// ============================================================
// Helpers
// ============================================================
function formatMB(bytes) {
  if (!bytes && bytes !== 0) return "—";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function StripePlaceholder({ label = "thumbnail 16×9" }) {
  const stripe = encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='16' height='16'>
       <rect width='16' height='16' fill='#ece8e0'/>
       <path d='M-4 4 L4 -4 M0 16 L16 0 M12 20 L20 12' stroke='#ddd6c7' stroke-width='1.5'/>
     </svg>`
  );
  return (
    <div
      className="relative w-full h-full"
      style={{ backgroundImage: `url("data:image/svg+xml;utf8,${stripe}")`, backgroundSize: "16px 16px" }}
      aria-hidden="true"
    >
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-mono text-[12px] tracking-wide text-stone-500/80 bg-stone-50/70 px-2 py-1 rounded">
          {label}
        </span>
      </div>
    </div>
  );
}

// ============================================================
// Toggle switch
// ============================================================
function Toggle({ checked, onChange, ariaLabel }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className={`shrink-0 relative w-12 h-7 rounded-full transition-colors duration-200
                  ${checked ? "bg-[oklch(0.55_0.13_250)]" : "bg-stone-300"}`}
    >
      <span
        className={`absolute top-0.5 w-6 h-6 rounded-full bg-white shadow transition-transform duration-200
                    ${checked ? "translate-x-[22px]" : "translate-x-0.5"}`}
      />
    </button>
  );
}

// ============================================================
// Notification card
// ============================================================
function NotificationCard({ enabled, onChange, permission }) {
  return (
    <div className="flex items-start gap-4 p-4 rounded-xl border border-[oklch(0.55_0.13_250)]/25 bg-[oklch(0.55_0.13_250)]/5">
      <div className="shrink-0 w-10 h-10 rounded-full bg-white border border-stone-200 flex items-center justify-center text-[18px]" aria-hidden="true">
        🔔
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[16px] font-medium text-stone-900">분석 완료 알림</div>
        <p className="text-[14px] text-stone-600 mt-0.5" style={{ wordBreak: "keep-all" }}>
          분석이 끝나면 브라우저 알림으로 알려드립니다
        </p>
        {permission === "denied" && (
          <p className="text-[13px] text-amber-700 mt-2">브라우저 설정에서 알림을 허용해주세요</p>
        )}
      </div>
      <Toggle checked={enabled} onChange={onChange} ariaLabel="분석 완료 알림" />
    </div>
  );
}

// ============================================================
// Custom prompt panel
// ============================================================
const PRESET_TAGS = [
  "🎨 밝은 색감",
  "👤 인물 중심",
  "📝 텍스트 강조",
  "🌙 다크톤",
  "⚡ 강렬한 대비",
  "🎬 영화적 구도",
];

function PromptPanel({ value, onChange, applied, onApply, onReset }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);

  useEffect(() => { setDraft(value); }, [value]);

  const appendTag = (tag) => {
    const next = draft ? `${draft.replace(/\s*$/, "")}, ${tag}` : tag;
    setDraft(next);
  };

  return (
    <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-stone-50 transition-colors"
      >
        <span className="text-[oklch(0.55_0.13_250)] text-[18px]" aria-hidden="true">✦</span>
        <span className="flex-1 text-[16px] font-medium text-stone-900">사용자 지정 프롬프트</span>
        {applied && (
          <span className="px-2.5 py-1 rounded-full bg-[oklch(0.55_0.13_250)]/10 text-[oklch(0.45_0.12_250)] text-[12px] font-medium">
            적용됨
          </span>
        )}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"
             className={`text-stone-500 transition-transform duration-200 ${open ? "rotate-180" : ""}`}>
          <path d="M6 9 L12 15 L18 9" />
        </svg>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-stone-100">
          <p className="text-[14px] text-stone-600 mb-3" style={{ wordBreak: "keep-all" }}>
            썸네일 AI 제목 생성 시 반영할 스타일이나 조건을 입력하세요
          </p>
          <textarea
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="예: 밝고 강렬한 색감, 인물 중심, 한국어 텍스트 포함"
            className="w-full p-3 rounded-lg border border-stone-200 bg-stone-50 text-[15px] text-stone-900 placeholder:text-stone-400
                       focus:outline-none focus:ring-2 focus:ring-[oklch(0.55_0.13_250)]/40 focus:bg-white transition-colors"
          />
          <div className="mt-3 flex flex-wrap gap-2">
            {PRESET_TAGS.map(tag => (
              <button
                key={tag}
                type="button"
                onClick={() => appendTag(tag)}
                className="px-3 py-1.5 rounded-full text-[13px] font-medium text-stone-700 bg-stone-100 hover:bg-stone-200 border border-stone-200 transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => { setDraft(""); onReset(); }}
              className="text-[14px] text-stone-500 hover:text-stone-800 underline-offset-4 hover:underline transition-colors"
            >
              초기화
            </button>
            <button
              type="button"
              onClick={() => onApply(draft)}
              className="px-4 py-2 rounded-lg text-[14px] font-medium text-white bg-[oklch(0.45_0.12_250)] hover:bg-[oklch(0.40_0.12_250)] transition-colors"
            >
              적용
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Upload section
// ============================================================
function UploadSection({ onAnalyze }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [notify, setNotify] = useState(false);
  const [permission, setPermission] = useState("default");
  const [prompt, setPrompt] = useState("");
  const [appliedPrompt, setAppliedPrompt] = useState("");
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const inputRef = useRef(null);
  const progressTimer = useRef(null);

  // Cleanup blob URL when file changes
  useEffect(() => {
    return () => { if (previewUrl) URL.revokeObjectURL(previewUrl); };
  }, [previewUrl]);

  // Mock upload progress
  useEffect(() => {
    if (!uploading) return;
    progressTimer.current = setInterval(() => {
      setProgress(p => {
        if (p >= 100) return 100;
        return Math.min(100, p + Math.random() * 8 + 4);
      });
    }, 250);
    return () => clearInterval(progressTimer.current);
  }, [uploading]);

  const tooLarge = file && file.size > 500 * 1024 * 1024;

  const pickFile = (f) => {
    if (!f) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(f);
    setPreviewUrl(URL.createObjectURL(f));
    setProgress(0);
    setUploading(false);
  };

  const handleFileInput = (e) => pickFile(e.target.files?.[0]);

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    pickFile(e.dataTransfer.files?.[0]);
  };

  const handleAnalyze = () => {
    if (!file || tooLarge || uploading) return;
    setUploading(true);
    setProgress(0);
    if (onAnalyze) onAnalyze({ file, prompt: appliedPrompt, notify });
  };

  const reset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setFile(null);
    setPreviewUrl(null);
    setProgress(0);
    setUploading(false);
  };

  const requestNotify = (on) => {
    if (!on) { setNotify(false); return; }
    if (typeof Notification === "undefined") { setNotify(true); return; }
    if (Notification.permission === "granted") { setNotify(true); setPermission("granted"); return; }
    if (Notification.permission === "denied") { setPermission("denied"); setNotify(false); return; }
    Notification.requestPermission().then(p => {
      setPermission(p);
      setNotify(p === "granted");
    }).catch(() => { setNotify(true); });
  };

  // ---- STATE A: Dropzone
  if (!file) {
    return (
      <section
        className={`relative w-full aspect-[16/6] rounded-2xl border-2 border-dashed
                    flex flex-col items-center justify-center text-center cursor-pointer
                    transition-all duration-200 ease-out
                    ${dragOver
                      ? "border-[oklch(0.55_0.13_250)] bg-[oklch(0.55_0.13_250)]/6"
                      : "border-stone-300 bg-white hover:border-stone-400 hover:bg-stone-50/60"}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); inputRef.current?.click(); } }}
      >
        <input ref={inputRef} type="file" accept="video/*" onChange={handleFileInput} className="hidden" />
        <div className="w-16 h-16 rounded-full bg-stone-100 border border-stone-200 flex items-center justify-center mb-5">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-stone-700">
            <path d="M12 16 V4 M6 10 L12 4 L18 10" />
            <path d="M4 16 V19 a2 2 0 0 0 2 2 H18 a2 2 0 0 0 2 -2 V16" />
          </svg>
        </div>
        <p className="text-[20px] font-medium text-stone-900" style={{ wordBreak: "keep-all" }}>
          영상 파일을 끌어다 놓거나 클릭해서 선택
        </p>
        <p className="mt-2 text-[14px] text-stone-500 font-mono tabular-nums">
          최대 500MB · MP4, MOV, AVI
        </p>
      </section>
    );
  }

  // ---- STATE B: File preview
  return (
    <section className="rounded-2xl border border-stone-200 bg-white overflow-hidden">
      <input ref={inputRef} type="file" accept="video/*" onChange={handleFileInput} className="hidden" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">
        {/* LEFT: video player */}
        <div className="bg-stone-950 p-4 flex items-center justify-center">
          <video
            src={previewUrl}
            controls
            className="w-full max-h-72 rounded-lg bg-black"
          />
        </div>

        {/* RIGHT: details + actions */}
        <div className="p-6 flex flex-col gap-5">
          {/* a) File info */}
          <div className="space-y-2.5">
            <div>
              <div className="text-[12px] font-mono uppercase tracking-[0.12em] text-stone-500">파일명</div>
              <div className="text-[16px] font-medium text-stone-900 mt-0.5 break-all">{file.name}</div>
            </div>
            <div>
              <div className="text-[12px] font-mono uppercase tracking-[0.12em] text-stone-500">파일 크기</div>
              <div className={`text-[16px] font-medium mt-0.5 font-mono tabular-nums ${tooLarge ? "text-red-700" : "text-stone-900"}`}>
                {formatMB(file.size)}
              </div>
              {tooLarge && (
                <div className="text-[13px] text-red-700 mt-1">⚠️ 500MB를 초과합니다</div>
              )}
            </div>
          </div>

          {/* b) Notification toggle */}
          <NotificationCard enabled={notify} onChange={requestNotify} permission={permission} />

          {/* c) Custom prompt panel */}
          <PromptPanel
            value={prompt}
            onChange={setPrompt}
            applied={appliedPrompt.length > 0}
            onApply={(v) => { setPrompt(v); setAppliedPrompt(v); }}
            onReset={() => { setPrompt(""); setAppliedPrompt(""); }}
          />

          {/* d) Primary CTA */}
          <button
            type="button"
            disabled={tooLarge || uploading}
            onClick={handleAnalyze}
            className={`w-full py-4 rounded-xl text-[18px] font-semibold transition-all
                        ${(tooLarge || uploading)
                          ? "bg-stone-200 text-stone-400 cursor-not-allowed"
                          : "bg-[oklch(0.45_0.12_250)] text-white hover:bg-[oklch(0.40_0.12_250)]"}`}
          >
            {uploading ? "분석 중..." : "분석 시작하기 🚀"}
          </button>

          {/* e) Upload progress */}
          {uploading && (
            <div>
              <div className="flex items-baseline justify-between text-[14px]">
                <span className="text-stone-700 font-medium">
                  {progress >= 100 ? "서버 처리 중..." : "업로드 중..."}
                </span>
                <span className="font-mono tabular-nums text-stone-700">{Math.round(progress)}%</span>
              </div>
              <div className="mt-2 h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[oklch(0.55_0.13_250)] transition-[width] duration-300 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {/* f) Reset link */}
          <button
            type="button"
            onClick={reset}
            className="self-start text-[14px] text-stone-500 hover:text-stone-800 underline-offset-4 hover:underline transition-colors"
          >
            다른 파일 선택
          </button>
        </div>
      </div>
    </section>
  );
}

// ============================================================
// How it works
// ============================================================
function HowItWorks() {
  const steps = [
    { n: "01", title: "영상 업로드", desc: "분석할 영상을 업로드하세요. 최대 500MB까지 지원합니다." },
    { n: "02", title: "AI 분석", desc: "ML 모델이 핵심 장면을 추출하고 점수를 매깁니다." },
    { n: "03", title: "결과 확인", desc: "추천 썸네일 3장과 AI 생성 제목 5개를 받아보세요." },
  ];
  return (
    <section className="mt-16">
      <h2 className="text-[24px] font-semibold text-stone-900 mb-6">이용 방법</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {steps.map((s) => (
          <div key={s.n} className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className="font-mono text-[28px] font-semibold text-[oklch(0.55_0.13_250)] tabular-nums">{s.n}</div>
            <h3 className="mt-2 text-[18px] font-semibold text-stone-900">{s.title}</h3>
            <p className="mt-1.5 text-[15px] text-stone-600 leading-relaxed" style={{ wordBreak: "keep-all" }}>
              {s.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ============================================================
// Project card
// ============================================================
function StatusBadge({ status }) {
  const map = {
    completed: { label: "✅ 완료", className: "bg-emerald-50 text-emerald-700 border-emerald-200" },
    analyzing: { label: "⏳ 분석 중", className: "bg-amber-50 text-amber-700 border-amber-200 animate-pulse" },
    failed:    { label: "❌ 실패", className: "bg-red-50 text-red-700 border-red-200" },
  };
  const v = map[status] || map.completed;
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[12px] font-medium border ${v.className}`}>
      {v.label}
    </span>
  );
}

function ProjectCard({ project, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group text-left bg-white rounded-2xl border border-stone-200 overflow-hidden
                 transition-all duration-200 ease-out
                 hover:-translate-y-0.5 hover:shadow-lg hover:border-stone-300
                 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[oklch(0.55_0.13_250)] focus-visible:ring-offset-2"
    >
      <div className="relative w-full aspect-video bg-stone-100">
        {project.thumbnail ? (
          <img src={project.thumbnail} alt="" className="w-full h-full object-cover" />
        ) : (
          <StripePlaceholder label={project.status === "analyzing" ? "분석 중" : "썸네일 없음"} />
        )}
        <div className="absolute top-3 right-3">
          <StatusBadge status={project.status} />
        </div>
      </div>
      <div className="p-5">
        <h3 className="text-[17px] font-semibold text-stone-900 truncate">{project.name}</h3>
        <div className="mt-1.5 text-[13px] text-stone-500 flex items-center gap-2 font-mono tabular-nums">
          <span>🖼 썸네일 {project.thumbnailCount}개</span>
          <span className="text-stone-300">·</span>
          <span>📅 {project.date}</span>
        </div>
      </div>
    </button>
  );
}

// ============================================================
// My Projects section
// ============================================================
function MyProjects({ projects, loggedIn, onRefresh, onProjectClick, onLogin }) {
  const count = projects.length;

  return (
    <section className="mt-16">
      <div className="flex items-baseline justify-between mb-6">
        <div className="flex items-baseline gap-3">
          <h2 className="text-[24px] font-semibold text-stone-900">내 프로젝트</h2>
          {loggedIn && (
            <span className="px-2.5 py-1 rounded-full bg-stone-100 text-stone-600 text-[12px] font-medium font-mono tabular-nums">
              총 {count}개
            </span>
          )}
        </div>
        {loggedIn && (
          <button
            type="button"
            onClick={onRefresh}
            className="px-3.5 py-2 rounded-lg text-[14px] font-medium text-stone-700 bg-white border border-stone-300 hover:bg-stone-50 transition-colors"
          >
            새로고침
          </button>
        )}
      </div>

      {!loggedIn ? (
        <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-10 text-center">
          <p className="text-[16px] text-stone-700" style={{ wordBreak: "keep-all" }}>
            로그인하시면 프로젝트가 저장됩니다.
          </p>
          <button
            type="button"
            onClick={onLogin}
            className="mt-4 px-4 py-2 rounded-lg text-[14px] font-medium text-white bg-[oklch(0.45_0.12_250)] hover:bg-[oklch(0.40_0.12_250)] transition-colors"
          >
            로그인
          </button>
        </div>
      ) : count === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-stone-50/60 p-10 text-center">
          <div className="w-12 h-12 mx-auto rounded-full bg-white border border-stone-200 flex items-center justify-center mb-3">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-stone-500">
              <path d="M12 16 V4 M6 10 L12 4 L18 10" />
              <path d="M4 16 V19 a2 2 0 0 0 2 2 H18 a2 2 0 0 0 2 -2 V16" />
            </svg>
          </div>
          <p className="text-[16px] text-stone-700" style={{ wordBreak: "keep-all" }}>
            아직 분석한 영상이 없습니다. 위에서 영상을 업로드해 보세요.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projects.map(p => (
            <ProjectCard key={p.id} project={p} onClick={() => onProjectClick?.(p)} />
          ))}
        </div>
      )}
    </section>
  );
}

// ============================================================
// Page
// ============================================================
function DashboardPage({ projects: projectsProp, onUpload, onProjectClick }) {
  // Mock projects — used only when no projects prop is supplied.
  const mockProjects = useMemo(() => ([
    { id: "p1", name: "캡스톤 발표 영상", status: "completed", thumbnailCount: 3, date: "2026-04-22", thumbnail: null },
    { id: "p2", name: "React 강의 1편",    status: "completed", thumbnailCount: 5, date: "2026-04-18", thumbnail: null },
    { id: "p3", name: "신제품 리뷰 v2",    status: "analyzing", thumbnailCount: 0, date: "2026-04-26", thumbnail: null },
    { id: "p4", name: "여행 브이로그 - 부산", status: "completed", thumbnailCount: 4, date: "2026-04-09", thumbnail: null },
    { id: "p5", name: "팀 프로젝트 시연",   status: "failed",    thumbnailCount: 0, date: "2026-03-31", thumbnail: null },
    { id: "p6", name: "튜토리얼 1화",       status: "analyzing", thumbnailCount: 0, date: "2026-04-26", thumbnail: null },
  ]), []);

  const projects = projectsProp ?? mockProjects;
  const loggedIn = true; // toggle to false in mock to see logged-out state

  const handleProjectClick = useCallback((p) => {
    if (onProjectClick) return onProjectClick(p);
    // eslint-disable-next-line no-console
    console.log("project click", p);
  }, [onProjectClick]);

  return (
    <div className="min-h-screen bg-[oklch(0.98_0.005_80)] text-stone-900">
      <div className="max-w-[1280px] mx-auto px-8 py-12">
        {/* 1. Header */}
        <header className="mb-10">
          <div className="text-[14px] font-mono uppercase tracking-[0.14em] text-stone-500">
            CAPSTONE / TNT
          </div>
          <h1 className="mt-2 text-[40px] leading-tight font-semibold tracking-tight text-stone-900">
            대시보드
          </h1>
          <p className="mt-3 text-[17px] text-stone-600 max-w-2xl" style={{ wordBreak: "keep-all" }}>
            영상을 업로드하면 AI가 핵심 장면과 추천 제목을 분석해드립니다.
          </p>
        </header>

        {/* 2. Upload */}
        <UploadSection onAnalyze={onUpload} />

        {/* 3. How it works */}
        <HowItWorks />

        {/* 4. My projects */}
        <MyProjects
          projects={projects}
          loggedIn={loggedIn}
          onRefresh={() => {}}
          onProjectClick={handleProjectClick}
          onLogin={() => {}}
        />

        <footer className="mt-16 pt-8 border-t border-stone-200 text-[14px] text-stone-500 font-mono tabular-nums">
          분석 가능 형식: MP4, MOV, AVI · 최대 500MB
        </footer>
      </div>
    </div>
  );
}

window.DashboardPage = DashboardPage;
