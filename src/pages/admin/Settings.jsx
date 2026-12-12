import { useState } from 'react';
import { Database, Download, HardDrive, Music, Play, Trash2, Volume2 } from 'lucide-react';
import { AppShell } from '../../ui/components/AppShell.jsx';
import { Button } from '../../ui/components/Button.jsx';
import { Field } from '../../ui/components/Field.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { useGameSound } from '../../hooks/useGameSound.js';
import { DASHBOARD_OPS_CACHE_TTL_MS, invalidateAdminSnapshots } from '../../lib/adminPanelData.js';
import { checkDriveHealth } from '../../services/driveHealth.service.js';
import { clearLocalDrafts } from '../../lib/localDraftCleanup.js';
import { useSettings } from '../../state/settings.store.jsx';
import { buildInfo } from '../../config/buildInfo.js';
import { listClasses } from '../../services/classes.service.js';
import { getCurriculumProgram, listCurriculumPrograms } from '../../services/curriculum.service.js';
import { listAllStudents } from '../../services/students.service.js';
import { assembleAdminBackup } from '../../lib/adminBackup.js';
import { downloadTextFile } from '../../utils/downloadFile.js';
import { getErrorMessage } from '../../lib/firestore.js';

const SOUND_LIBRARY = [
  { id: 'tap', label: 'Chạm / chọn', description: 'Khi bấm nút, chọn ô.' },
  { id: 'tick', label: 'Đếm giờ', description: 'Tiếng tích tắc khi đang đếm ngược.' },
  { id: 'stop', label: 'Dừng lại', description: 'Khi kết thúc lượt hoặc dừng.' },
  { id: 'reveal', label: 'Hé lộ kết quả', description: 'Khi mở đáp án, lật thẻ.' },
  { id: 'win', label: 'Chiến thắng', description: 'Khi có người thắng.' },
  { id: 'cheer', label: 'Reo hò', description: 'Hiệu ứng cổ vũ rộn ràng.' },
  { id: 'buzz', label: 'Trả lời sai', description: 'Báo hiệu sai hoặc hết giờ.' },
  { id: 'spin', label: 'Quay vòng', description: 'Khi vòng quay đang chạy.' },
  { id: 'spin-stop', label: 'Dừng vòng quay', description: 'Khi vòng quay dừng tại kết quả.' },
  { id: 'suspense', label: 'Hồi hộp', description: 'Tạo cảm giác chờ đợi căng thẳng.' },
];

function SettingsSection({ icon: Icon, title, description, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h2 className="text-lg font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function SoundSettings() {
  const { muted, volume, setMuted, setVolume } = useSettings();

  return (
    <SettingsSection
      icon={Volume2}
      title="Âm thanh mini game"
      description="Áp dụng cho Mystery Box, Vòng quay may mắn và các game có hiệu ứng âm thanh."
    >
      <div className="space-y-4">
        <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/40">
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">Bật âm thanh</span>
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            checked={!muted}
            onChange={(event) => setMuted(!event.target.checked)}
          />
        </label>

        <Field label={`Âm lượng (${Math.round(volume * 100)}%)`}>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(volume * 100)}
            disabled={muted}
            onChange={(event) => setVolume(Number(event.target.value) / 100)}
            className="w-full accent-brand-600 disabled:opacity-40"
          />
        </Field>
      </div>
    </SettingsSection>
  );
}

function SoundLibrary() {
  const { muted } = useSettings();
  const { play, enableSound } = useGameSound();

  const handlePlay = async (id) => {
    await enableSound();
    play(id);
  };

  return (
    <SettingsSection
      icon={Music}
      title="Thư viện âm thanh hệ thống"
      description="Nghe thử từng hiệu ứng âm thanh dùng trong các mini game."
    >
      {muted && (
        <p className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">
          Âm thanh đang tắt. Bật âm thanh ở mục trên để nghe thử.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {SOUND_LIBRARY.map((sound) => (
          <div
            key={sound.id}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/40"
          >
            <div className="min-w-0">
              <p className="font-medium text-slate-800 dark:text-slate-100">{sound.label}</p>
              <p className="truncate text-xs text-slate-500">{sound.description}</p>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={muted}
              onClick={() => handlePlay(sound.id)}
            >
              <Play className="h-4 w-4" />
              Nghe
            </Button>
          </div>
        ))}
      </div>
    </SettingsSection>
  );
}

function DataSettings() {
  const toast = useToast();
  const cacheSeconds = Math.round(DASHBOARD_OPS_CACHE_TTL_MS / 1000);
  const [exporting, setExporting] = useState(false);
  const [checkingDrive, setCheckingDrive] = useState(false);

  const handleClearCache = () => {
    invalidateAdminSnapshots();
    toast.success('Đã xóa bộ nhớ đệm lớp, học sinh và dashboard.');
  };

  const handleCheckDrive = async () => {
    setCheckingDrive(true);
    try {
      const health = await checkDriveHealth();
      const driveLabel = health.drive === 'ok' ? 'sẵn sàng' : 'chưa cấu hình';
      const materialsLabel = health.materials === 'ok' ? 'sẵn sàng' : 'chưa cấu hình';
      toast.success(`Nộp bài Drive: ${driveLabel}. Tài nguyên bài giảng: ${materialsLabel}.`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setCheckingDrive(false);
    }
  };

  const handleClearDrafts = () => {
    const removed = clearLocalDrafts();
    toast.success(
      removed > 0
        ? `Đã xóa ${removed} bản nháp đã lưu trên trình duyệt này.`
        : 'Không có bản nháp nào cần xóa.',
    );
  };

  const handleExportBackup = async () => {
    setExporting(true);
    try {
      const [classes, students, programMetas] = await Promise.all([
        listClasses(500),
        listAllStudents(2000),
        listCurriculumPrograms(),
      ]);
      const failedProgramIds = [];
      const curriculumPrograms = await Promise.all(
        programMetas.map(async (program) => {
          try {
            return await getCurriculumProgram(program.id, { full: true });
          } catch {
            failedProgramIds.push(program.id);
            return program;
          }
        }),
      );
      const exportedAt = new Date().toISOString();
      const { payload, complete, warnings } = assembleAdminBackup({
        classes,
        students,
        programs: curriculumPrograms,
        failedProgramIds,
        exportedAt,
        source: {
          appVersion: buildInfo.appVersion,
          firebaseProjectId: buildInfo.firebaseProjectId,
        },
      });
      const dateKey = exportedAt.slice(0, 10);
      downloadTextFile(
        JSON.stringify(payload, null, 2),
        `hungtran-pm-backup-${dateKey}.json`,
        'application/json',
      );
      if (complete) toast.success('Đã tạo file backup JSON.');
      else toast.error(warnings.join(' '));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setExporting(false);
    }
  };

  return (
    <SettingsSection
      icon={Database}
      title="Dữ liệu & bộ nhớ đệm"
      description={`Dashboard, danh sách lớp và học sinh được cache tạm ${cacheSeconds} giây. Bấm Làm mới trên Tổng quan để lấy bản mới.`}
    >
      <div className="flex flex-wrap gap-3">
        <Button type="button" onClick={handleExportBackup} loading={exporting}>
          <Download className="h-4 w-4" />
          Tải backup JSON
        </Button>
        <Button type="button" variant="secondary" onClick={handleCheckDrive} loading={checkingDrive}>
          <HardDrive className="h-4 w-4" />
          Kiểm tra Drive
        </Button>
        <Button type="button" variant="secondary" onClick={handleClearCache}>
          <Trash2 className="h-4 w-4" />
          Xóa cache lớp/HS/dashboard
        </Button>
        <Button type="button" variant="secondary" onClick={handleClearDrafts}>
          <Trash2 className="h-4 w-4" />
          Xóa bản nháp đã lưu
        </Button>
      </div>
    </SettingsSection>
  );
}

export function SettingsPage() {
  return (
    <AppShell title="Cài đặt">
      <div className="space-y-6">
        <SoundSettings />
        <SoundLibrary />
        <DataSettings />
      </div>
    </AppShell>
  );
}
