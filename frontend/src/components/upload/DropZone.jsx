import { useRef, useState } from 'react';
import useAuthStore from '../../store/useAuthStore';

const MAX_BYTES = 500 * 1024 * 1024; // 500 MB
const ALLOWED_TYPES = ['video/mp4'];

function validate(file, isLoggedIn) {
  if (!ALLOWED_TYPES.includes(file.type))
    return '지원하지 않는 파일 형식입니다. (MP4만 가능)';
  // 로그인 사용자는 용량 제한 해제 (비로그인만 500MB 제한)
  if (!isLoggedIn && file.size > MAX_BYTES)
    return `파일 크기가 너무 큽니다. (최대 500MB, 현재 ${(file.size / 1024 / 1024).toFixed(1)}MB)`;
  return null;
}

export default function DropZone({ onFileSelect }) {
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState('');

  const handleFile = (file) => {
    if (!file) return;
    const err = validate(file, isLoggedIn);
    if (err) { setError(err); return; }
    setError('');
    onFileSelect(file);
  };

  // ── 드래그 핸들러 ──────────────────────────────
  const onDragOver = (e) => { e.preventDefault(); setDragging(true); };
  const onDragEnter = (e) => { e.preventDefault(); setDragging(true); };
  const onDragLeave = (e) => {
    // 자식 요소로 이동할 때는 무시
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setDragging(false);
  };
  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  };

  return (
    <div className="flex flex-col gap-3">
      <div
        onDragOver={onDragOver}
        onDragEnter={onDragEnter}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={[
          'border-2 border-dashed rounded-2xl min-h-64',
          'flex flex-col items-center justify-center gap-4',
          'transition-colors duration-150 cursor-default select-none',
          dragging
            ? 'border-[var(--color-tnt-accent-strong)] bg-[var(--color-tnt-accent-strong)]/40'
            : 'border-[var(--color-tnt-accent-strong)] bg-[var(--color-tnt-surface)]/30',
        ].join(' ')}
      >
        <span className="text-5xl">☁️</span>

        <div className="text-center flex flex-col gap-1">
          <p className="text-[var(--color-tnt-text)] text-lg font-medium">
            {dragging ? '여기에 파일을 놓으세요' : '영상 파일을 드래그하거나 선택하세요'}
          </p>
          <p className="text-[var(--color-tnt-text-faint)] text-base">
            MP4 {isLoggedIn ? "(용량 제한 없음)" : "(비회원 최대 500MB)"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] active:bg-[var(--color-tnt-accent-strong)] text-[var(--color-tnt-text)] text-base font-semibold px-5 py-2.5 rounded-xl transition-colors"
        >
          파일 선택하기
        </button>

        {/* 숨겨진 파일 input */}
        <input
          ref={inputRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => handleFile(e.target.files?.[0])}
        />
      </div>

      {error && (
        <p className="text-red-400 text-base flex items-center gap-1.5">
          <span>⚠️</span> {error}
        </p>
      )}
    </div>
  );
}
