import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createProjectAPI, startAnalysisAPI, guestStartAnalysisAPI } from '../../api/index';
import useProjectStore from '../../store/useProjectStore';
import useAuthStore from '../../store/useAuthStore';

const MAX_BYTES = 500 * 1024 * 1024; // 500 MB

function toMB(bytes) {
  return (bytes / 1024 / 1024).toFixed(1);
}

export default function VideoPreview({ file, onReset }) {
  const navigate = useNavigate();
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadError, setUploadError] = useState('');
  const [notifyEnabled, setNotifyEnabled] = useState(
    () => typeof Notification !== 'undefined' && Notification.permission === 'granted'
  );
  const [notifyDeniedMsg, setNotifyDeniedMsg] = useState(false);
  const addProject = useProjectStore((s) => s.addProject);
  const startPolling = useProjectStore((s) => s.startPolling);
  const isLoggedIn = useAuthStore((s) => s.isLoggedIn);

  const objectUrl = useMemo(() => URL.createObjectURL(file), [file]);
  // 로그인 사용자는 용량 제한 해제 (비로그인만 500MB 제한)
  const overSize = !isLoggedIn && file.size > MAX_BYTES;

  const handleToggle = async (next) => {
    if (!next) {
      setNotifyEnabled(false);
      setNotifyDeniedMsg(false);
      return;
    }

    const perm = typeof Notification !== 'undefined' ? Notification.permission : 'denied';

    if (perm === 'granted') {
      setNotifyEnabled(true);
      setNotifyDeniedMsg(false);
    } else if (perm === 'default') {
      const result = await Notification.requestPermission();
      if (result === 'granted') {
        setNotifyEnabled(true);
        setNotifyDeniedMsg(false);
      } else {
        setNotifyEnabled(false);
        setNotifyDeniedMsg(true);
      }
    } else {
      // 'denied' — JS로 권한 요청 불가
      setNotifyEnabled(false);
      setNotifyDeniedMsg(true);
    }
  };

  const handleAnalyze = async () => {
    if (overSize) return;
    setUploading(true);
    setUploadProgress(0);
    setUploadError('');
    try {
      const projectName = file.name.replace(/\.[^.]+$/, '');

      if (isLoggedIn) {
        // 로그인: 기존 흐름
        const projectRes = await createProjectAPI(projectName);
        const projectId = projectRes.data.id;
        const analysisRes = await startAnalysisAPI(projectId, file, setUploadProgress);
        const jobId = analysisRes.data.job_id;

        addProject({
          id: projectId,
          name: projectName,
          thumbnail_count: 0,
          created_at: new Date().toISOString().slice(0, 10),
          last_job_id: jobId,
        });
        localStorage.setItem('notify_on_complete', notifyEnabled ? 'true' : 'false');
        startPolling(projectId, jobId);
        navigate(`/result/${projectId}`);
      } else {
        // 비로그인: guest 엔드포인트 사용
        const analysisRes = await guestStartAnalysisAPI(file);
        const jobId = analysisRes.data.job_id;

        localStorage.setItem('guest_job', JSON.stringify({
          job_id: jobId,
          project_name: projectName,
          created_at: new Date().toISOString(),
        }));

        const tempId = `guest-${jobId}`;
        addProject({
          id: tempId,
          name: projectName,
          thumbnail_count: 0,
          created_at: new Date().toISOString().slice(0, 10),
          last_job_id: jobId,
        });
        navigate(`/result/${tempId}`);
      }
    } catch {
      setUploadError('업로드 중 오류가 발생했습니다. 다시 시도해주세요.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        {/* 좌측: 비디오 플레이어 */}
        <div className="rounded-xl overflow-hidden bg-black">
          <video
            src={objectUrl}
            controls
            className="w-full max-h-72 object-contain"
          />
        </div>

        {/* 우측: 파일 정보 + 액션 */}
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-3">
            <div>
              <p className="text-sm text-[var(--color-tnt-text-faint)] mb-1">파일명</p>
              <p className="text-base text-[var(--color-tnt-text)] font-medium break-all leading-relaxed">
                {file.name}
              </p>
            </div>
            <div>
              <p className="text-sm text-[var(--color-tnt-text-faint)] mb-1">파일 크기</p>
              <p className={`text-base font-medium ${overSize ? 'text-red-400' : 'text-[var(--color-tnt-text)]'}`}>
                {toMB(file.size)} MB
                {overSize && (
                  <span className="ml-2 text-sm font-normal">
                    ⚠️ 500MB를 초과합니다
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 mt-auto">
            {/* 알림 토글 배너 */}
            <div className="bg-[var(--color-tnt-surface)] border border-[var(--color-tnt-accent)]/40 rounded-xl p-4 mb-3 flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="text-lg shrink-0">🔔</span>
                  <div>
                    <p className="text-[var(--color-tnt-text)] text-base font-medium">분석 완료 알림</p>
                    <p className="text-[var(--color-tnt-text-faint)] text-sm mt-0.5">분석이 끝나면 브라우저 알림으로 알려드립니다</p>
                  </div>
                </div>
                {/* 토글 스위치 */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={notifyEnabled}
                  onClick={() => handleToggle(!notifyEnabled)}
                  className={[
                    'relative w-10 h-5 rounded-full transition-colors duration-200 shrink-0',
                    notifyEnabled ? 'bg-[var(--color-tnt-accent)]' : 'bg-[var(--color-tnt-border)]',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform duration-200',
                      notifyEnabled ? 'translate-x-5' : 'translate-x-0',
                    ].join(' ')}
                  />
                </button>
              </div>
              {notifyDeniedMsg && (
                <p className="text-[var(--color-tnt-accent-strong)] text-[22px] mt-1 pl-8">브라우저 설정에서 알림을 허용해주세요</p>
              )}
            </div>


            <button
              onClick={handleAnalyze}
              disabled={overSize || uploading}
              className={[
                'w-full py-2.5 rounded-xl text-base font-semibold transition-colors',
                overSize || uploading
                  ? 'bg-[var(--color-tnt-border)] text-[var(--color-tnt-text-faint)] cursor-not-allowed'
                  : 'bg-[var(--color-tnt-accent)] hover:bg-[var(--color-tnt-accent-strong)] active:bg-[var(--color-tnt-accent-strong)] text-[var(--color-tnt-text)]',
              ].join(' ')}
            >
              {uploading ? '분석 중...' : '분석 시작하기 🚀'}
            </button>

            {/* 업로드 진행률 바 */}
            {uploading && (
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-sm text-[var(--color-tnt-text-muted)]">
                  <span>{uploadProgress >= 100 ? '서버 처리 중...' : '업로드 중...'}</span>
                  <span>{uploadProgress}%</span>
                </div>
                <div className="w-full h-1.5 bg-[var(--color-tnt-border)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--color-tnt-accent)] rounded-full transition-all duration-300"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={onReset}
              className="text-base text-[var(--color-tnt-text-faint)] hover:text-[var(--color-tnt-text)] transition-colors py-1"
            >
              다른 파일 선택
            </button>
          </div>
        </div>
      </div>

      {overSize && (
        <p className="text-red-400 text-base flex items-center gap-1.5">
          <span>⚠️</span> 파일 크기가 500MB를 초과합니다. 다른 파일을 선택해주세요.
        </p>
      )}
      {uploadError && (
        <p className="text-red-400 text-base flex items-center gap-1.5">
          <span>⚠️</span> {uploadError}
        </p>
      )}
    </div>
  );
}
