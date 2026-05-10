import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { changePasswordAPI } from "../../api";

export default function PasswordChangeModal({ isOpen, onClose }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setCurrent("");
      setNext("");
      setConfirm("");
      setError("");
      setSuccess(false);
      setSubmitting(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  const handleSubmit = async () => {
    setError("");

    if (!current || !next || !confirm) {
      setError("모든 항목을 입력하세요");
      return;
    }
    if (next.length < 4) {
      setError("새 비밀번호는 4자 이상이어야 합니다");
      return;
    }
    if (next !== confirm) {
      setError("새 비밀번호와 확인이 일치하지 않습니다");
      return;
    }
    if (current === next) {
      setError("새 비밀번호가 현재 비밀번호와 같습니다");
      return;
    }

    setSubmitting(true);
    try {
      await changePasswordAPI(current, next);
      setSuccess(true);
      setTimeout(() => onClose(), 1200);
    } catch (err) {
      const detail = err?.response?.data?.detail;
      setError(detail || "비밀번호 변경에 실패했습니다");
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const inputCls = "w-full px-4 py-3 rounded-lg text-sm bg-[var(--color-tnt-bg)] text-[var(--color-tnt-text)] border border-[var(--color-tnt-border)] focus:outline-none focus:border-[var(--color-tnt-accent)] transition-colors";
  const labelCls = "text-xs text-[var(--color-tnt-text-muted)] mb-1";

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/60"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div
        className="relative w-full max-w-[460px] mx-4 bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] rounded-2xl p-6 shadow-2xl"
        onMouseDown={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold text-[var(--color-tnt-text)] mb-4">비밀번호 변경</h2>

        {success ? (
          <div className="py-8 text-center">
            <div className="text-2xl mb-2">✓</div>
            <p className="text-sm text-[var(--color-tnt-text)]">비밀번호가 변경되었습니다</p>
          </div>
        ) : (
          <>
            <div className="flex flex-col gap-3 mb-4">
              <div>
                <label className={labelCls}>현재 비밀번호</label>
                <input type="password" autoFocus value={current} onChange={(e) => setCurrent(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>새 비밀번호</label>
                <input type="password" value={next} onChange={(e) => setNext(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className={labelCls}>새 비밀번호 확인</label>
                <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") handleSubmit(); }} className={inputCls} />
              </div>
            </div>

            {error && (
              <div className="mb-3 px-3 py-2 rounded-lg bg-[var(--color-tnt-danger)]/10 border border-[var(--color-tnt-danger)]/30 text-xs text-[var(--color-tnt-danger)]">
                {error}
              </div>
            )}

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={onClose} disabled={submitting} className="px-4 py-2 rounded-lg text-sm font-medium bg-[var(--color-tnt-border)] text-[var(--color-tnt-text)] hover:bg-[var(--color-tnt-border-strong)] transition-colors disabled:opacity-50">
                취소
              </button>
              <button type="button" onClick={handleSubmit} disabled={submitting} className="px-4 py-2 rounded-lg text-sm font-semibold bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-white transition-colors disabled:opacity-50">
                {submitting ? "변경 중..." : "변경"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}
