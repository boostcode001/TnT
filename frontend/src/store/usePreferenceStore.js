import { create } from 'zustand';

const STORAGE_KEY_RENAME_MODAL = 'tnt_rename_modal_enabled';

const initialRenameModal = (() => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_RENAME_MODAL);
    if (saved === 'false') return false;
  } catch {}
  return true;
})();

const usePreferenceStore = create((set) => ({
  renameModalEnabled: initialRenameModal,
  setRenameModalEnabled: (enabled) => {
    try {
      localStorage.setItem(STORAGE_KEY_RENAME_MODAL, enabled ? 'true' : 'false');
    } catch {}
    set({ renameModalEnabled: enabled });
  },
}));

export default usePreferenceStore;
