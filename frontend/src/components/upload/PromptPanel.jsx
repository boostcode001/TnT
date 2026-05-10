import { useState } from 'react';
import useProjectStore from '../../store/useProjectStore';

const PRESETS = [
  '🎨 밝은 색감', '👤 인물 중심', '📝 텍스트 강조',
  '🌙 다크톤', '⚡ 강렬한 대비', '🎬 영화적 구도',
];

export default function PromptPanel() {
  const customPrompt = useProjectStore((s) => s.customPrompt);
  const setCustomPrompt = useProjectStore((s) => s.setCustomPrompt);
  const clearCustomPrompt = useProjectStore((s) => s.clearCustomPrompt);
  const [draftPrompt, setDraftPrompt] = useState(customPrompt);
  const [isOpen, setIsOpen] = useState(false);

  const appendPreset = (tag) => {
    setDraftPrompt((prev) => {
      if (prev.includes(tag)) return prev;
      return prev ? `${prev}, ${tag}` : tag;
    });
  };

  return (
    <div className="border border-[var(--color-tnt-border)] rounded-xl overflow-hidden bg-[var(--color-tnt-surface)]">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[var(--color-tnt-surface-alt)] transition-colors"
      >
        <div className="flex items-center gap-2">
          <span className="text-[var(--color-tnt-accent-strong)] text-base">✦</span>
          <span className="text-[var(--color-tnt-text)] text-sm font-medium">사용자 지정 프롬프트</span>
          {customPrompt && (
            <span className="text-xs text-[var(--color-tnt-accent)] bg-[var(--color-tnt-accent)]/10 px-2 py-0.5 rounded-full">적용됨</span>
          )}
        </div>
        <span className="text-[var(--color-tnt-text-faint)] text-xs">{isOpen ? '▲' : '▼'}</span>
      </button>

      {isOpen && (
        <div className="flex flex-col gap-2.5 px-4 py-3 bg-[var(--color-tnt-surface-alt)]">
          <p className="text-xs text-[var(--color-tnt-text-faint)] leading-relaxed">
            썸네일 AI 제목 생성 시 반영할 스타일이나 조건을 입력하세요
          </p>
          <textarea
            rows={3}
            value={draftPrompt}
            onChange={(e) => setDraftPrompt(e.target.value)}
            placeholder="예: 밝고 강렬한 색감, 인물 중심, 한국어 텍스트 포함"
            className="bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-border)] focus:border-[var(--color-tnt-accent)] rounded-lg px-3 py-2 text-sm text-[var(--color-tnt-text)] resize-none w-full outline-none transition-colors"
          />
          <div className="flex flex-wrap gap-1">
            {PRESETS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => appendPreset(tag)}
                className="text-xs px-2 py-1 rounded-md border border-[var(--color-tnt-border)] text-[var(--color-tnt-text-muted)] hover:border-[var(--color-tnt-accent)] hover:text-[var(--color-tnt-accent-strong)] transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => { clearCustomPrompt(); setDraftPrompt(''); }}
              className="text-xs text-[var(--color-tnt-text-faint)] hover:text-[var(--color-tnt-text-muted)] transition-colors"
            >
              초기화
            </button>
            <button
              type="button"
              onClick={() => { setCustomPrompt(draftPrompt); setIsOpen(false); }}
              className="bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] text-white text-xs rounded-lg px-3 py-1.5 transition-colors"
            >
              {customPrompt === draftPrompt && customPrompt ? '✓ 적용됨' : '적용'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
