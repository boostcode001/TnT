import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { EllipsisVertical, Star } from 'lucide-react';
import useProjectStore from '../store/useProjectStore';
import useAuthStore from '../store/useAuthStore';
import { renameProjectAPI, deleteProjectAPI } from '../api/index';
import DropZone from '../components/upload/DropZone';
import VideoPreview from '../components/upload/VideoPreview';

// ── 날짜 포맷 ───────────────────────────────────────────────
function formatDate(dateStr) {
  if (!dateStr) return '';
  return dateStr.slice(0, 10).replace(/-/g, '.');
}

// ── StatusBadge ────────────────────────────────────────────
function getStatus(project) {
  if (project.status === 'done') return 'done';
  if (project.thumbnail_count > 0) return 'done';
  if (project.status === 'failed') return 'failed';
  if (!project.last_job_id) return 'done';
  return 'analyzing';
}

function StatusBadge({ status }) {
  const cls =
    status === 'done'   ? 'bg-green-500/20 text-green-400' :
    status === 'failed' ? 'bg-red-500/20 text-red-400' :
                          'bg-yellow-500/20 text-yellow-400';
  return (
    <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full font-medium ${cls}`}>
      {status === 'done' ? '완료' : status === 'failed' ? '실패' : '분석중'}
    </span>
  );
}

// ── 카드 컨텍스트 메뉴 ──────────────────────────────────────
const cardMenuItemCls = 'flex items-center gap-2 w-full px-4 py-2 text-xs text-[var(--color-tnt-text)] hover:bg-[var(--color-tnt-border)] transition-colors text-left';

function CardMenu({ project, onRename, onDelete, onClose }) {
  const ref = useRef(null);
  useEffect(() => {
    const handler = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [onClose]);
  const { toggleFavorite } = useProjectStore();
  return (
    <div
      ref={ref}
      onClick={(e) => e.stopPropagation()}
      className="absolute bottom-9 right-2 z-30 bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-xl shadow-xl py-1 min-w-[150px]"
    >
      <button onClick={() => { toggleFavorite(project.id); onClose(); }} className={cardMenuItemCls}>
        ★ {project.favorite ? '즐겨찾기 해제' : '즐겨찾기'}
      </button>
      <button onClick={() => { onRename(project); onClose(); }} className={cardMenuItemCls}>
        ✏️ 이름 변경
      </button>
      <hr className="border-[var(--color-tnt-border)] my-1" />
      <button onClick={() => { onDelete(project); onClose(); }} className={`${cardMenuItemCls} text-red-400 hover:text-red-300`}>
        🗑️ 삭제
      </button>
    </div>
  );
}

// ── 삭제 확인 모달 ──────────────────────────────────────────
function CardDeleteConfirm({ project, onConfirm, onCancel }) {
  return (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/60" onClick={onCancel}>
      <div className="relative w-full max-w-[360px] mx-4 bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-2xl p-6 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-sm font-bold text-[var(--color-tnt-text)] mb-2">정말 삭제하시겠습니까?</h3>
        <p className="text-xs text-[var(--color-tnt-text-muted)] mb-5">'{project.name}' 프로젝트가 영구적으로 삭제됩니다.</p>
        <div className="flex gap-2 justify-end">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg text-xs font-medium bg-[var(--color-tnt-border)] hover:bg-[var(--color-tnt-border-strong)] text-[var(--color-tnt-text)] transition-colors">취소</button>
          <button onClick={onConfirm} className="px-4 py-2 rounded-lg text-xs font-medium bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-colors">삭제</button>
        </div>
      </div>
    </div>
  );
}

// ── ProjectCard ────────────────────────────────────────────
function ProjectCard({ project, onClick }) {
  const { renameProject, removeProject } = useProjectStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(project.name);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const handleRenameSubmit = async () => {
    const trimmed = renameValue.trim();
    if (!trimmed || trimmed === project.name) { setIsRenaming(false); return; }
    try {
      await renameProjectAPI(project.id, trimmed);
      renameProject(project.id, trimmed);
    } catch {}
    setIsRenaming(false);
  };

  const handleDelete = async () => {
    try {
      await deleteProjectAPI(project.id);
      removeProject(project.id);
    } catch {}
    setDeleteOpen(false);
  };

  return (
    <div
      onClick={() => !isRenaming && !menuOpen && onClick()}
      className="
        relative
        bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)]
        hover:border-2 hover:border-[var(--color-tnt-accent)]
        rounded-xl p-5 cursor-pointer
        transition-all duration-150
        flex flex-col gap-3 min-h-[130px]
      "
    >
      <div className="flex items-start justify-between gap-2">
        {isRenaming ? (
          <input
            autoFocus
            value={renameValue}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRenameSubmit();
              if (e.key === 'Escape') { setIsRenaming(false); setRenameValue(project.name); }
            }}
            onBlur={handleRenameSubmit}
            className="flex-1 bg-[var(--color-tnt-bg)] border border-[var(--color-tnt-accent)] rounded px-2 py-1 text-xs text-[var(--color-tnt-text)] outline-none"
          />
        ) : (
          <h3 className="text-xs font-semibold text-[var(--color-tnt-text)] line-clamp-2 flex-1 flex items-center gap-1">
            {project.favorite && <Star size={12} className="fill-yellow-400 text-yellow-400 shrink-0" />}
            {project.name}
          </h3>
        )}
        <StatusBadge status={getStatus(project)} />
      </div>
      <p className="text-xs text-[var(--color-tnt-text-faint)]">🖼 썸네일 {project.thumbnail_count}개</p>

      {/* 하단: 날짜(좌) + 삼점 메뉴(우) */}
      <div className="flex items-center justify-between mt-auto">
        <p className="text-xs text-[var(--color-tnt-text-faint)]">{formatDate(project.created_at)}</p>
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); setMenuOpen((v) => !v); }}
          className="text-[var(--color-tnt-text-muted)] hover:text-[var(--color-tnt-text)] p-1.5 rounded-lg hover:bg-[var(--color-tnt-border)] transition-colors"
          aria-label="프로젝트 메뉴"
        >
          <EllipsisVertical size={22} />
        </button>
      </div>

      {menuOpen && (
        <CardMenu
          project={project}
          onClose={() => setMenuOpen(false)}
          onRename={(p) => { setIsRenaming(true); setRenameValue(p.name); }}
          onDelete={() => setDeleteOpen(true)}
        />
      )}

      {deleteOpen && (
        <CardDeleteConfirm
          project={project}
          onConfirm={handleDelete}
          onCancel={() => setDeleteOpen(false)}
        />
      )}
    </div>
  );
}


// ── WelcomeSection ─────────────────────────────────────────
function WelcomeSection({ onStart }) {
  return (
    <div className="mb-8">
      {/* 카피 */}
      <p className="text-[var(--color-tnt-text)] text-base font-bold">
        고민하지 마세요, TnT가 대신 찾아드릴게요 🎬
      </p>
      <p className="text-[var(--color-tnt-text-muted)] text-xs mt-1">
        영상을 올리면 AI가 썸네일과 제목을 자동으로 만들어드립니다.
      </p>

      {/* 사용법 3단계 */}
      <div className="bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-2xl p-5 mt-4">
        <div className="flex gap-0">
          {[
            { step: '① 영상 업로드', emoji: '🎬', title: '영상 업로드', desc: '유튜브 영상 파일을 올려주세요' },
            { step: '② AI 분석',    emoji: '⚙️', title: 'AI 분석',    desc: 'AI가 핵심 장면을 분석합니다' },
            { step: '③ 결과 확인',  emoji: '✨', title: '결과 확인',  desc: '썸네일과 제목을 바로 받아보세요' },
          ].map((item, idx) => (
            <>
              {idx > 0 && (
                <div key={`sep-${idx}`} className="w-px bg-[var(--color-tnt-border)] self-stretch my-2" />
              )}
              <div key={item.step} className="flex-1 flex flex-col items-center text-center gap-2 px-4">
                <span className="text-[var(--color-tnt-accent)] text-xs font-bold uppercase tracking-wider">{item.step}</span>
                <span className="text-base">{item.emoji}</span>
                <span className="text-[var(--color-tnt-text)] text-xs font-semibold">{item.title}</span>
                <span className="text-[var(--color-tnt-text-faint)] text-xs leading-relaxed">{item.desc}</span>
              </div>
            </>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── DashboardPage ──────────────────────────────────────────
export default function DashboardPage() {
  const { projects, loading, fetchProjects } = useProjectStore();
  const navigate = useNavigate();
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);

  const [selectedFile, setSelectedFile] = useState(null);

  const [claimDone, setClaimDone] = useState(() => {
    // 로그인 상태일 때만 claim_done 표시
    const done = sessionStorage.getItem('claim_done');
    if (done) {
      sessionStorage.removeItem('claim_done');
      return true;
    }
    return false;
  });

  // 로그아웃 시 배너 자동 숨김
  useEffect(() => {
    if (!isLoggedIn) setClaimDone(false);
  }, [isLoggedIn]);

  useEffect(() => { if (isLoggedIn) fetchProjects(); }, [isLoggedIn]);

  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="bg-[var(--color-tnt-surface)] rounded-2xl h-36 animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div>
      {/* 귀속 완료 배너 */}
      {claimDone && (
        <div className="bg-green-500/10 border border-green-500/30 rounded-xl px-4 py-3 mb-4 flex items-center justify-between">
          <p className="text-green-400 text-xs">
            🎉 이전에 분석한 결과가 내 프로젝트에 저장되었어요!
          </p>
          <button onClick={() => setClaimDone(false)} className="text-green-600 hover:text-green-400 text-xs">
            닫기
          </button>
        </div>
      )}

      {/* 업로드 영역 (대시보드에서 바로 업로드) */}
      <div className="mb-8">
        <h2 className="text-base font-semibold text-[var(--color-tnt-text)] mb-3">새 프로젝트 만들기</h2>
        {selectedFile ? (
          <VideoPreview file={selectedFile} onReset={() => setSelectedFile(null)} />
        ) : (
          <>
            <DropZone onFileSelect={setSelectedFile} />
          </>
        )}
      </div>

      {/* 웰컴 섹션 */}
      {isLoggedIn && <WelcomeSection onStart={() => window.scrollTo({top: 0, behavior: 'smooth'})} />}

      {isLoggedIn && (
        <>
      {/* 프로젝트 헤더 */}
      <div className="flex items-center gap-3 mb-6">
        <h1 className="text-sm font-bold text-[var(--color-tnt-text)]">내 프로젝트</h1>
        <span className="bg-[var(--color-tnt-surface)] text-[var(--color-tnt-text-muted)] text-xs font-semibold px-2.5 py-1 rounded-full">
          {projects.length}
        </span>
      </div>

      {projects.length === 0 ? (
        /* 빈 상태 */
        !isLoggedIn ? (
          <div className="flex flex-col items-center justify-center gap-3 mt-8 py-16
            bg-[var(--color-tnt-surface)] border border-dashed border-[var(--color-tnt-border)] rounded-2xl text-center">
            <span className="text-xl">🎬</span>
            <p className="text-[var(--color-tnt-text)] text-sm font-semibold">
              영상을 올려 썸네일을 만들어보세요
            </p>
            <p className="text-[var(--color-tnt-text-faint)] text-xs leading-relaxed">
              로그인하면 결과를 저장하고 언제든지 다시 볼 수 있어요
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 mt-8 py-16
            bg-[var(--color-tnt-surface)] border border-dashed border-[var(--color-tnt-border)] rounded-2xl text-center">
            <span className="text-xl">🎬</span>
            <p className="text-[var(--color-tnt-text)] text-sm font-semibold">
              아직 만들어진 작품이 없어요
            </p>
            <p className="text-[var(--color-tnt-text-faint)] text-xs leading-relaxed">
              영상 하나만 올려보세요.<br />
              AI가 썸네일과 제목을 바로 만들어드릴게요.
            </p>
          </div>
        )
      ) : (
        /* 카드 그리드 */
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <ProjectCard
              key={p.id}
              project={p}
              onClick={() => navigate(`/result/${p.id}`)}
            />
          ))}
        </div>
      )}
        </>
      )}
    </div>
  );
}
