import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  School,
  AlertTriangle,
  ClipboardList,
  CalendarDays,
  RefreshCw,
  FileWarning,
  ExternalLink,
} from 'lucide-react';
import { AppShell } from '../../ui/components/AppShell.jsx';
import { SkeletonCardGrid, SkeletonRows } from '../../ui/components/Skeleton.jsx';
import { Button } from '../../ui/components/Button.jsx';
import { Badge } from '../../ui/components/Badge.jsx';
import { Field, Input, Select } from '../../ui/components/Field.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { EmptyState } from '../../ui/components/EmptyState.jsx';
import { ClassOpsBoard } from '../../ui/components/ClassOpsBoard.jsx';
import { CURRICULUM_PHASES, CURRICULUM_PHASE_LABELS } from '../../constants/index.js';
import { setClassCurriculumQuick } from '../../services/classes.service.js';
import {
  DASHBOARD_OPS_CACHE_TTL_MS,
  invalidateAdminSnapshots,
  loadDashboardOpsSnapshot,
} from '../../lib/adminPanelData.js';
import {
  buildClassOpsRows,
  computeDashboardStats,
  classSessionLabel,
  computeOpsKpis,
} from '../../lib/dashboardStats.js';
import { getErrorMessage } from '../../lib/firestore.js';
import { readDashboardClass, writeDashboardClass } from '../../lib/adminUiState.js';
import { FEATURE_DRIVE_SUBMISSION_ENABLED } from '../../config/features.js';
import { listCurriculumPrograms } from '../../services/curriculum.service.js';
import { resolveProgramSubjectMeta } from '../../lib/subjectGroups.js';

function formatLoadedAt(date) {
  if (!date) return '';
  return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
}

function CompactKpi({ label, value, hint, tone = 'slate', icon }) {
  const tones = {
    brand: 'text-brand-700 dark:text-brand-200',
    red: 'text-bad',
    amber: 'text-warn',
    green: 'text-good',
    slate: 'text-ink',
  };
  return (
    <div className="card px-3.5 py-3">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        {icon ? <span className={tones[tone] || tones.slate}>{icon}</span> : null}
      </div>
      <p className={`mt-1 text-2xl font-semibold tabular-nums ${tones[tone] || tones.slate}`}>{value}</p>
      {hint ? <p className="mt-0.5 truncate text-[11px] text-muted">{hint}</p> : null}
    </div>
  );
}

function SessionQuickSet({ classes, onUpdated }) {
  const toast = useToast();
  const activeClasses = useMemo(
    () => classes.filter((c) => c.status === 'active'),
    [classes],
  );
  const [classCode, setClassCode] = useState('');
  const [session, setSession] = useState('0');
  const [phase, setPhase] = useState('learning');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  useEffect(() => {
    if (!activeClasses.length) {
      setClassCode('');
      setSession('0');
      setPhase('learning');
      return;
    }
    const current = activeClasses.find((c) => c.classCode === classCode);
    if (current) return;
    const remembered = readDashboardClass();
    const preferred = activeClasses.find((c) => c.classCode === remembered) || activeClasses[0];
    writeDashboardClass(preferred.classCode);
    setClassCode(preferred.classCode);
    setSession(String(preferred.curriculumCurrentSession ?? 0));
    setPhase(preferred.curriculumPhase === 'final' ? 'final' : 'learning');
  }, [activeClasses, classCode]);

  const selected = activeClasses.find((c) => c.classCode === classCode);

  const handleClassChange = (code) => {
    writeDashboardClass(code);
    setClassCode(code);
    const cls = activeClasses.find((c) => c.classCode === code);
    setSession(String(cls?.curriculumCurrentSession ?? 0));
    setPhase(cls?.curriculumPhase === 'final' ? 'final' : 'learning');
  };

  const handleSave = async () => {
    if (!classCode || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const num = Number(session);
      await setClassCurriculumQuick(classCode, {
        sessionNumber: num,
        curriculumPhase: phase,
      });
      onUpdated(classCode, { session: num, phase });
      toast.success(`Đã cập nhật lớp ${classCode}: buổi ${num}, ${CURRICULUM_PHASE_LABELS[phase]}.`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  if (!activeClasses.length) return null;

  return (
    <section className="card p-4">
      <div className="mb-3 flex items-center gap-2">
        <CalendarDays className="h-4 w-4 text-brand-600 dark:text-brand-300" />
        <h2 className="text-sm font-semibold text-ink">Đổi buổi</h2>
        {selected && (
          <Badge tone="brand" className="ml-auto">
            {classSessionLabel(selected.curriculumCurrentSession)}
          </Badge>
        )}
      </div>
      <div className="space-y-3">
        <Field label="Lớp">
          <Select value={classCode} onChange={(e) => handleClassChange(e.target.value)}>
            {activeClasses.map((c) => (
              <option key={c.classCode} value={c.classCode}>
                {c.classCode}
                {c.className ? ` · ${c.className}` : ''}
              </option>
            ))}
          </Select>
        </Field>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Buổi số" className="min-w-0 flex-1">
            <Input
              type="number"
              min="0"
              max="50"
              value={session}
              onChange={(e) => setSession(e.target.value)}
            />
          </Field>
          <Button onClick={handleSave} loading={saving} className="shrink-0">
            Lưu
          </Button>
          {classCode ? (
            <Link to={`/c/${encodeURIComponent(classCode)}`} target="_blank" rel="noreferrer">
              <Button variant="secondary" className="shrink-0">
                <ExternalLink className="h-4 w-4" />
                Mở lớp
              </Button>
            </Link>
          ) : (
            <Button variant="secondary" disabled className="shrink-0">
              <ExternalLink className="h-4 w-4" />
              Mở lớp
            </Button>
          )}
        </div>
        <div>
          <p className="label-base">Giai đoạn</p>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Giai đoạn lớp">
            {CURRICULUM_PHASES.map((item) => {
              const active = phase === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPhase(item.value)}
                  className={`inline-flex min-h-10 flex-1 items-center justify-center rounded-xl px-3 text-sm font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 ${
                    active
                      ? 'bg-brand-600 text-white shadow-sm'
                      : 'bg-surface text-muted ring-1 ring-line hover:bg-soft'
                  }`}
                >
                  {item.value === 'final' ? 'Sản phẩm' : 'Học'}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

export function DashboardPage() {
  const toast = useToast();
  const [classes, setClasses] = useState([]);
  const [students, setStudents] = useState([]);
  const [submissionsByClass, setSubmissionsByClass] = useState({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadedAt, setLoadedAt] = useState(null);
  const [fromCache, setFromCache] = useState(false);
  const [failedClassCodes, setFailedClassCodes] = useState([]);
  const [loadError, setLoadError] = useState('');
  const [programs, setPrograms] = useState([]);
  const [subjectFilter, setSubjectFilter] = useState('all');

  const loadGeneration = useRef(0);

  const loadDashboard = useCallback(async (force = false) => {
    const generation = loadGeneration.current + 1;
    loadGeneration.current = generation;
    try {
      const [ops, catalog] = await Promise.all([
        loadDashboardOpsSnapshot({ force }),
        listCurriculumPrograms().catch(() => []),
      ]);
      if (generation !== loadGeneration.current || ops.discarded) return;
      setLoadError('');
      setClasses(ops.classes);
      setStudents(ops.students);
      setSubmissionsByClass(ops.submissionsByClass || {});
      setPrograms(catalog || []);
      setFromCache(Boolean(ops.fromCache));
      setFailedClassCodes(ops.failedClassCodes || []);
      setLoadedAt(new Date());
      if (!ops.fromCache && ops.failedClassCodes?.length) {
        toast.error(
          `Không tải được sản phẩm Drive của lớp ${ops.failedClassCodes.join(', ')}. Cột sản phẩm hiển thị —.`,
        );
      }
    } catch (error) {
      if (generation === loadGeneration.current) {
        const message = getErrorMessage(error);
        setLoadError(message);
        toast.error(message);
      }
    } finally {
      if (generation === loadGeneration.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [toast]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const stats = useMemo(
    () => computeDashboardStats(classes, students),
    [classes, students],
  );

  const opsRows = useMemo(
    () =>
      buildClassOpsRows(classes, students, submissionsByClass, {
        driveEnabled: FEATURE_DRIVE_SUBMISSION_ENABLED,
      }),
    [classes, students, submissionsByClass],
  );

  const programsById = useMemo(
    () => new Map(programs.map((program) => [program.id, program])),
    [programs],
  );

  const subjectOptions = useMemo(() => {
    const values = new Map();
    classes
      .filter((cls) => cls.status === 'active')
      .forEach((cls) => {
        const program = programsById.get(cls.curriculumProgramId);
        const meta = resolveProgramSubjectMeta(cls.curriculumProgramId, program);
        values.set(meta.id, meta.label);
      });
    return [
      { id: 'all', label: 'Tất cả môn' },
      ...[...values.entries()]
        .sort((a, b) => a[1].localeCompare(b[1], 'vi'))
        .map(([id, label]) => ({ id, label })),
    ];
  }, [classes, programsById]);

  const visibleOpsRows = useMemo(() => {
    if (subjectFilter === 'all') return opsRows;
    return opsRows.filter((row) => {
      const cls = classes.find((item) => item.classCode === row.classCode);
      const program = programsById.get(cls?.curriculumProgramId);
      return resolveProgramSubjectMeta(cls?.curriculumProgramId, program).id === subjectFilter;
    });
  }, [classes, opsRows, programsById, subjectFilter]);

  const opsKpis = useMemo(() => computeOpsKpis(visibleOpsRows), [visibleOpsRows]);
  const visibleNeedsHelp = useMemo(() => {
    const codes = new Set(visibleOpsRows.map((row) => row.classCode));
    return students.filter((student) => student.active && codes.has(student.classCode || student.classId)
      && student.currentStatus === 'Cần hỗ trợ').length;
  }, [students, visibleOpsRows]);

  const handleRefresh = () => {
    setRefreshing(true);
    invalidateAdminSnapshots();
    loadDashboard(true);
  };

  const kpiGridClass = FEATURE_DRIVE_SUBMISSION_ENABLED
    ? 'grid grid-cols-2 gap-2 lg:grid-cols-4'
    : 'grid grid-cols-2 gap-2 lg:grid-cols-3';

  const handleSessionUpdated = (code, { session, phase }) => {
    invalidateAdminSnapshots();
    setClasses((prev) =>
      prev.map((c) =>
        c.classCode === code
          ? { ...c, curriculumCurrentSession: session, curriculumPhase: phase }
          : c,
      ),
    );
  };

  return (
    <AppShell
      title="Tổng quan"
      actions={(
        <div className="flex items-center gap-2">
          {loadedAt && !loading ? (
            <p className="hidden text-xs text-muted sm:block">
              {formatLoadedAt(loadedAt)}
            </p>
          ) : null}
          <Button variant="secondary" size="sm" onClick={handleRefresh} loading={refreshing}>
            <RefreshCw className="h-4 w-4" />
            Làm mới
          </Button>
        </div>
      )}
    >
      {loading ? (
        <div className="space-y-5">
          <SkeletonCardGrid count={4} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <SkeletonRows count={5} />
            <SkeletonRows count={4} />
          </div>
        </div>
      ) : loadError && classes.length === 0 ? (
        <EmptyState
          title="Không tải được tổng quan"
          description={loadError}
          action={(
            <Button onClick={() => { setRefreshing(true); loadDashboard(true); }}>
              Thử lại
            </Button>
          )}
        />
      ) : (
        <div className="space-y-5">
          {loadError ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-bad-bg px-4 py-3 text-sm text-bad">
              <p>Không làm mới được tổng quan. Đang giữ số liệu vừa tải. {loadError}</p>
              <Button size="sm" variant="secondary" onClick={handleRefresh}>
                Thử lại
              </Button>
            </div>
          ) : null}
          {fromCache || failedClassCodes.length ? (
            <p className="text-xs text-muted">
              {fromCache
                ? `Dữ liệu cache ~${Math.round(DASHBOARD_OPS_CACHE_TTL_MS / 1000)} giây. `
                : ''}
              {failedClassCodes.length
                ? `Không tải được Drive: ${failedClassCodes.join(', ')}. `
                : ''}
              Bấm Làm mới để lấy bản mới.
            </p>
          ) : null}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Lọc theo môn">
              <span className="text-xs font-medium text-muted">Môn</span>
              {subjectOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSubjectFilter(option.id)}
                  className={`min-h-9 rounded-full px-3 text-xs font-medium transition focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 ${
                    subjectFilter === option.id
                      ? 'bg-brand-600 text-white'
                      : 'bg-soft text-muted hover:bg-line hover:text-ink'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className={kpiGridClass}>
              <CompactKpi
                label="Lớp mở"
                value={visibleOpsRows.length}
                hint={`${stats.archivedClasses} lớp đã kết thúc`}
                tone="brand"
                icon={<School className="h-4 w-4" />}
              />
              <CompactKpi
                label="Cần hỗ trợ"
                value={visibleNeedsHelp}
                hint="Học sinh đang mở"
                tone={visibleNeedsHelp > 0 ? 'red' : 'slate'}
                icon={<AlertTriangle className="h-4 w-4" />}
              />
              <CompactKpi
                label="Thiếu báo cáo"
                value={opsKpis.missingReports}
                hint="Lớp làm sản phẩm"
                tone={opsKpis.missingReports > 0 ? 'amber' : 'slate'}
                icon={<ClipboardList className="h-4 w-4" />}
              />
              {FEATURE_DRIVE_SUBMISSION_ENABLED && (
                <CompactKpi
                  label="Thiếu file"
                  value={opsKpis.missingFiles}
                  hint="Buổi hiện tại"
                  tone={opsKpis.missingFiles > 0 ? 'amber' : 'slate'}
                  icon={<FileWarning className="h-4 w-4" />}
                />
              )}
            </div>
          </div>

          <div className="flex flex-col gap-5 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
            <section className="order-2 min-w-0 lg:order-none lg:col-start-1">
              <h2 className="mb-3 text-lg font-semibold text-ink">
                Tình hình lớp
                <span className="ml-2 text-sm font-normal text-muted">{visibleOpsRows.length} lớp đang mở</span>
              </h2>
              <ClassOpsBoard rows={visibleOpsRows} driveEnabled={FEATURE_DRIVE_SUBMISSION_ENABLED} />
            </section>

            <div className="order-3 lg:sticky lg:top-20 lg:col-start-2">
              <SessionQuickSet classes={classes} onUpdated={handleSessionUpdated} />
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
