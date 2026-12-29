import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, School } from 'lucide-react';
import { AppShell } from '../../ui/components/AppShell.jsx';
import { Button } from '../../ui/components/Button.jsx';
import { Badge } from '../../ui/components/Badge.jsx';
import { Modal } from '../../ui/components/Modal.jsx';
import { ConfirmDialog } from '../../ui/components/ConfirmDialog.jsx';
import { EmptyState } from '../../ui/components/EmptyState.jsx';
import { SkeletonRows } from '../../ui/components/Skeleton.jsx';
import { GroupedProgramSelect } from '../../ui/components/GroupedProgramSelect.jsx';
import { SubjectFilterSelect } from '../../ui/components/SubjectFilterSelect.jsx';
import { Field, Input, Select } from '../../ui/components/Field.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import {
  CLASS_STATUSES,
  CLASS_STATUS_LABELS,
  CURRICULUM_FINAL_MODES,
  CURRICULUM_FINAL_MODE_LABELS,
  CURRICULUM_PHASES,
  CURRICULUM_PHASE_LABELS,
} from '../../constants/index.js';
import {
  addStudiedCourse,
  createClass,
  deleteClass,
  isArchivedClassStatus,
  removeStudiedCourse,
  setClassCurrentSession,
  setClassStatus,
  subscribeClasses,
  updateClass,
} from '../../services/classes.service.js';
import { invalidateAdminSnapshots, loadFeedbackByClassCodes } from '../../lib/adminPanelData.js';
import { listCurriculumPrograms } from '../../services/curriculum.service.js';
import { averageUnderstanding } from '../../lib/classAnalytics.js';
import { UnderstandingDots } from '../../ui/components/SubmissionDisplay.jsx';
import { useSettings } from '../../state/settings.store.jsx';
import { getErrorMessage } from '../../lib/firestore.js';
import { filterClassesBySubject, subjectsWithClasses } from '../../lib/subjectGroups.js';
import { classesListMessage, readClassesView, writeClassesView } from '../../lib/adminUiState.js';
import { CodeSubmissionsPurgePanel } from '../../ui/components/CodeSubmissionsPurgePanel.jsx';
import { FEATURE_KNOWLEDGE_FEEDBACK_ENABLED, FEATURE_CODE_UPLOAD_ENABLED } from '../../config/features.js';
import { getPublicBaseUrl } from '../../config/publicUrl.js';
import { classRoadmapSessions, defaultLessonKey } from '../../lib/submissionLessons.js';
import {
  findActiveAliasConflicts,
  suggestStudentAccessCode,
} from '../../lib/classAccessCode.js';
import { auditClassAccessCode } from '../../services/studentGate.service.js';

const STATUS_TONES = { active: 'green', completed: 'blue', archived: 'slate' };

const EMPTY_FORM = {
  classCode: '',
  className: '',
  status: 'active',
  hidden: false,
  startDate: '',
  endDate: '',
  curriculumProgramId: '',
  curriculumPhase: 'learning',
  curriculumCurrentSession: 0,
  finalMode: 'project',
};

function ClassListEmpty({ message, onCreate, onRetry }) {
  if (message.kind === 'error') {
    return (
      <EmptyState
        icon={<School className="h-7 w-7" />}
        title={message.title}
        description={message.description}
        action={<Button onClick={onRetry}>Thử lại</Button>}
      />
    );
  }
  if (message.kind === 'filter') {
    return (
      <EmptyState
        icon={<School className="h-7 w-7" />}
        title={message.title}
      />
    );
  }
  return (
    <EmptyState
      icon={<School className="h-7 w-7" />}
      title={message.title}
      action={
        message.title === 'Chưa có lớp đang hoạt động' ? (
          <Button onClick={onCreate}>
            <Plus className="h-4 w-4" />
            Thêm lớp
          </Button>
        ) : null
      }
    />
  );
}

export function ClassesPage() {
  const toast = useToast();
  const [classes, setClasses] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [editing, setEditing] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState(() => readClassesView().tab);
  const [subjectFilter, setSubjectFilter] = useState(() => readClassesView().subject);
  const [classSearch, setClassSearch] = useState(() => readClassesView().search);
  const [feedbacksByClass, setFeedbacksByClass] = useState({});

  const reloadPrograms = async () => {
    try {
      setPrograms(await listCurriculumPrograms());
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  useEffect(() => {
    writeClassesView({ tab, subject: subjectFilter, search: classSearch });
  }, [tab, subjectFilter, classSearch]);

  useEffect(() => {
    setLoading(true);
    setLoadError('');
    const unsubscribe = subscribeClasses(
      (classList) => {
        setClasses(classList);
        setLoadError('');
        setLoading(false);
      },
      (error) => {
        setLoadError(getErrorMessage(error));
        setLoading(false);
      },
    );
    reloadPrograms();
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadAttempt]);

  const openCreate = () => {
    setEditing(null);
    setShowForm(true);
  };

  const openEdit = (cls) => {
    setEditing(cls);
    setShowForm(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteClass(deleteTarget.classCode);
      invalidateAdminSnapshots();
      toast.success('Đã xoá lớp.');
      setDeleteTarget(null);
      setClasses((prev) => prev.filter((c) => c.classCode !== deleteTarget.classCode));
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleStatusChange = async (cls, status) => {
    try {
      await setClassStatus(cls.classCode, status, cls.status);
      invalidateAdminSnapshots();
      toast.success(status === 'completed' ? 'Đã hoàn thành lớp. Tiến độ dự án được giữ nguyên.' : 'Đã khôi phục lớp.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const activeClasses = classes.filter((c) => !isArchivedClassStatus(c.status));
  const archivedClasses = classes.filter((c) => isArchivedClassStatus(c.status));
  const tabClasses = tab === 'active' ? activeClasses : archivedClasses;

  const programsById = useMemo(
    () => Object.fromEntries(programs.map((p) => [p.id, p])),
    [programs],
  );

  const subjectOptions = useMemo(
    () => subjectsWithClasses(tabClasses, programsById),
    [tabClasses, programsById],
  );

  const searchQuery = tabClasses.length > 8 ? classSearch.trim().toLowerCase() : '';

  const visibleClasses = useMemo(() => {
    let list = filterClassesBySubject(tabClasses, subjectFilter, programsById);
    if (searchQuery) {
      list = list.filter(
        (c) =>
          c.classCode.toLowerCase().includes(searchQuery) ||
          String(c.className || '').toLowerCase().includes(searchQuery),
      );
    }
    return list;
  }, [tabClasses, subjectFilter, programsById, searchQuery]);

  const visibleClassCodes = useMemo(
    () => visibleClasses.map((c) => c.classCode).join('|'),
    [visibleClasses],
  );

  useEffect(() => {
    if (!FEATURE_KNOWLEDGE_FEEDBACK_ENABLED) {
      setFeedbacksByClass({});
      return undefined;
    }
    let cancelled = false;
    const codes = visibleClassCodes ? visibleClassCodes.split('|').filter(Boolean) : [];
    if (!codes.length) {
      setFeedbacksByClass({});
      return undefined;
    }
    loadFeedbackByClassCodes(codes)
      .then((map) => {
        if (cancelled) return;
        setFeedbacksByClass(map);
      })
      .catch((error) => {
        if (cancelled || error?.discarded) return;
        setFeedbacksByClass({});
        toast.error(getErrorMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [visibleClassCodes, toast]);

  return (
    <AppShell
      title="Lớp học"
      actions={
        <Button size="sm" onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Thêm lớp
        </Button>
      }
    >
      <div className="mb-5 space-y-3">
        <div className="inline-flex rounded-xl bg-soft p-1">
          <TabButton active={tab === 'active'} onClick={() => setTab('active')}>
            Đang hoạt động ({activeClasses.length})
          </TabButton>
          <TabButton active={tab === 'archived'} onClick={() => setTab('archived')}>
            Lưu trữ ({archivedClasses.length})
          </TabButton>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SubjectFilterSelect options={subjectOptions} value={subjectFilter} onChange={setSubjectFilter} />
          {tabClasses.length > 8 ? (
            <div className="max-w-xs">
              <Input
                placeholder="Tìm lớp..."
                value={classSearch}
                onChange={(e) => setClassSearch(e.target.value)}
              />
            </div>
          ) : null}
        </div>
      </div>

      {loadError && !loading && visibleClasses.length > 0 ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-bad-bg px-4 py-3 text-sm text-bad">
          <p>{loadError}</p>
          <Button size="sm" variant="secondary" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
            Thử lại
          </Button>
        </div>
      ) : null}

      {FEATURE_CODE_UPLOAD_ENABLED && tab === 'archived' && (
        <CodeSubmissionsPurgePanel classes={classes} />
      )}

      {loading ? (
        <SkeletonRows count={4} />
      ) : visibleClasses.length === 0 ? (
        <ClassListEmpty
          message={classesListMessage({
            loadError,
            tab,
            filteredByQuery: !loadError && (subjectFilter !== 'all' || Boolean(searchQuery)),
          })}
          onCreate={openCreate}
          onRetry={() => setLoadAttempt((attempt) => attempt + 1)}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visibleClasses.map((cls) => (
            <ClassCard
              key={cls.id}
              cls={cls}
              programs={programs}
              avgUnderstanding={
                FEATURE_KNOWLEDGE_FEEDBACK_ENABLED
                  ? averageUnderstanding(feedbacksByClass[cls.classCode] || [])
                  : null
              }
              sessionAvgUnderstanding={
                FEATURE_KNOWLEDGE_FEEDBACK_ENABLED
                  ? averageUnderstanding(
                      feedbacksByClass[cls.classCode] || [],
                      cls.curriculumCurrentSession,
                    )
                  : null
              }
              onEdit={() => openEdit(cls)}
              onDelete={() => setDeleteTarget(cls)}
              onArchive={() => handleStatusChange(cls, 'completed')}
              onRestore={() => handleStatusChange(cls, 'active')}
            />
          ))}
        </div>
      )}

      {showForm && (
        <ClassFormModal
          initial={editing}
          programs={programs}
          classes={classes}
          onClose={() => setShowForm(false)}
          onSaved={() => setShowForm(false)}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xoá lớp học"
        message={`Chỉ nên xoá lớp trống. Lớp "${deleteTarget?.className || deleteTarget?.classCode}" có học sinh, báo cáo hoặc lịch sử sẽ bị chặn xoá. Hãy dùng Hoàn thành để giữ dữ liệu.`}
        confirmLabel="Xoá lớp"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}

function TabButton({ active, onClick, children }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg px-4 py-1.5 text-sm font-medium transition ${
        active
          ? 'bg-surface text-brand-700 shadow-sm dark:text-brand-200'
          : 'text-muted hover:text-ink'
      }`}
    >
      {children}
    </button>
  );
}

function ClassDetailModal({ cls, program, onClose, onEdit, onDelete }) {
  const toast = useToast();
  const [savingSession, setSavingSession] = useState(false);
  const sessions = classRoadmapSessions(cls, program);
  const openedSession = Number(cls.curriculumCurrentSession) || 0;
  const lessonKey = defaultLessonKey(cls, program);
  const reportHref = lessonKey
    ? `/admin/reports?class=${encodeURIComponent(cls.classCode)}&lesson=${encodeURIComponent(lessonKey)}`
    : `/admin/reports?class=${encodeURIComponent(cls.classCode)}`;
  const studentLink = `${getPublicBaseUrl()}/c/${encodeURIComponent(cls.classCode)}`;
  const phaseLabel = cls.curriculumPhase === 'final' ? 'Sản phẩm' : 'Đang học kiến thức';

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(studentLink);
      toast.success('Đã sao chép link lớp cho học sinh.');
    } catch {
      toast.error('Không sao chép được. Vui lòng thử lại.');
    }
  };

  const openThroughSession = async (sessionNumber) => {
    if (savingSession || sessionNumber === openedSession) return;
    setSavingSession(true);
    try {
      await setClassCurrentSession(cls.classCode, sessionNumber);
      invalidateAdminSnapshots();
      toast.success(
        sessionNumber <= 1
          ? 'Học sinh vào thẳng buổi 1.'
          : `Học sinh vào thẳng buổi ${sessionNumber}. Buổi 1–${sessionNumber - 1} nằm trong bài đã học.`,
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingSession(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`${cls.classCode} · ${cls.className || 'Chưa có tên'}`}
      size="lg"
      footer={(
        <>
          <Button variant="ghost" className="mr-auto text-red-600" onClick={() => { onClose(); onDelete(); }}>
            Xoá
          </Button>
          <Button variant="secondary" onClick={copyLink}>Copy link</Button>
          <Button variant="secondary" onClick={() => { onClose(); onEdit(); }}>Sửa</Button>
          <Link to={`/c/${encodeURIComponent(cls.classCode)}`} target="_blank" rel="noreferrer">
            <Button>Xem</Button>
          </Link>
        </>
      )}
    >
      <div className="flex flex-wrap gap-2">
        <Badge tone="brand">{program?.name || 'Chưa gắn chương trình'}</Badge>
        <Badge tone={cls.curriculumPhase === 'final' ? 'blue' : 'green'}>{phaseLabel}</Badge>
        <Badge tone={STATUS_TONES[cls.status]}>{CLASS_STATUS_LABELS[cls.status] || cls.status}</Badge>
      </div>
      <p className="mt-3 text-sm text-slate-500">
        {sessions.length ? `${sessions.length} buổi` : 'Chưa có số buổi'}
        {' · hiện tại buổi '}
        {Number(cls.curriculumCurrentSession) || 0}
        {' · '}
        {cls.studentCount || 0} học sinh
      </p>
      {sessions.length ? (
        <div className="mt-4">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-100">Bài đã mở cho học sinh</p>
          <p className="mt-1 text-sm text-slate-500">
            Bấm buổi cuối cùng lớp đã học. Buổi đó là bài mới, học sinh vào thẳng. Các buổi nhỏ hơn nằm trong danh sách bài đã học.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Chọn buổi đã mở">
            {sessions.map((session) => (
              <button
                key={session.lessonKey}
                type="button"
                disabled={savingSession}
                onClick={() => openThroughSession(session.sessionNumber)}
                className={`inline-flex h-9 min-w-9 items-center justify-center rounded-xl px-2 text-sm font-semibold tabular-nums transition focus-visible:ring-2 focus-visible:ring-brand-500 ${
                  session.state === 'current'
                    ? 'bg-brand-600 text-white'
                    : session.state === 'opened'
                      ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200 dark:bg-emerald-500/20 dark:text-emerald-200'
                      : 'bg-soft text-muted hover:bg-line'
                }`}
                title={
                  session.state === 'current'
                    ? 'Buổi hiện tại'
                    : session.state === 'opened'
                      ? 'Đã mở'
                      : 'Chưa mở'
                }
                aria-pressed={session.state === 'current'}
              >
                {session.sessionNumber}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500">Gắn chương trình có số buổi rồi mới chọn bài đã mở.</p>
      )}
      <div className="mt-4">
        <Link to={reportHref}>
          <Button size="sm" variant="secondary">Kiểm tra bài nộp</Button>
        </Link>
      </div>
    </Modal>
  );
}

function StudiedCourseModal({ cls, programs, onClose }) {
  const toast = useToast();
  const [programId, setProgramId] = useState('');
  const [sessionsTaught, setSessionsTaught] = useState('14');
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(-1);
  const savingRef = useRef(false);
  const selected = programs.find((item) => item.id === programId) || null;

  const addCourse = async () => {
    if (!selected) {
      toast.error('Hãy chọn khóa học.');
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      await addStudiedCourse(cls.classCode, { program: selected, sessionsTaught });
      toast.success(`Đã thêm ${selected.name} vào khóa đã học.`);
      setProgramId('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  const removeCourse = async (index) => {
    setRemoving(index);
    try {
      await removeStudiedCourse(cls.classCode, index);
      toast.success('Đã gỡ khóa đã học.');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setRemoving(-1);
    }
  };

  return (
    <Modal
      open
      busy={saving || removing >= 0}
      onClose={onClose}
      title={`Khóa đã học · ${cls.classCode}`}
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving || removing >= 0}>Đóng</Button>
          <Button onClick={addCourse} loading={saving}>Thêm khóa</Button>
        </>
      )}
    >
      <div className="space-y-4">
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Khóa này hiện trên trang chủ của học sinh. Em bấm vào để xem lại bài giảng. Lớp đang học không bị đổi.
        </p>
        {cls.courseHistory?.length ? (
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {cls.courseHistory.map((item, index) => (
              <li key={`${item.programId}-${index}`} className="flex items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-slate-50 dark:hover:bg-slate-800/70">
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                  {item.programName || 'Khóa cũ'}
                  <span className="ml-2 font-normal text-slate-500">{item.sessionsTaught || 0} buổi</span>
                </span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-red-600"
                  loading={removing === index}
                  onClick={() => removeCourse(index)}
                >
                  Gỡ
                </Button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Chưa có khóa đã học.</p>
        )}
        <Field label="Khóa học">
          <GroupedProgramSelect
            programs={programs}
            value={programId}
            onChange={(nextProgramId) => {
              setProgramId(nextProgramId);
              const nextProgram = programs.find((item) => item.id === nextProgramId);
              setSessionsTaught(String(nextProgram?.totalSessionCount || 14));
            }}
            includeEmpty
            emptyLabel="— Chọn khóa —"
          />
        </Field>
        <Field label="Số buổi đã học" hint={selected?.totalSessionCount ? `Chương trình có ${selected.totalSessionCount} buổi` : ''}>
          <Input
            type="number"
            min="1"
            max={selected?.totalSessionCount || 50}
            value={sessionsTaught}
            onChange={(event) => setSessionsTaught(event.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}

function ClassCard({
  cls,
  programs,
  avgUnderstanding,
  sessionAvgUnderstanding,
  onEdit,
  onDelete,
  onArchive,
  onRestore,
}) {
  const archived = cls.status !== 'active';
  const [detailOpen, setDetailOpen] = useState(false);
  const [studiedOpen, setStudiedOpen] = useState(false);
  const { understandingTone } = useSettings();
  const program = programs.find((p) => p.id === cls.curriculumProgramId);

  return (
    <>
      <div className="card surface-hover flex flex-col p-5">
        <button
          type="button"
          onClick={() => setDetailOpen(true)}
          className="rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          aria-label={`Chi tiết lớp ${cls.classCode}`}
        >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-base font-semibold text-ink">
            {cls.classCode}
          </h3>
          <p className="truncate text-xs text-muted">{cls.className || 'Chưa có khóa học'}</p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge tone={STATUS_TONES[cls.status]}>{CLASS_STATUS_LABELS[cls.status] || cls.status}</Badge>
          {cls.hidden && <Badge tone="amber">Đang ẩn</Badge>}
        </div>
      </div>

      <dl className="mt-4 space-y-1.5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Giai đoạn</dt>
          <dd className="font-medium text-ink">
            {CURRICULUM_PHASE_LABELS[cls.curriculumPhase] || cls.curriculumPhase}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Buổi hiện tại</dt>
          <dd className="font-medium text-ink">{cls.curriculumCurrentSession}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Học sinh</dt>
          <dd className="font-medium text-ink">{cls.studentCount}</dd>
        </div>
        {FEATURE_KNOWLEDGE_FEEDBACK_ENABLED && (
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Hiểu bài TB</dt>
            <dd className="flex flex-col items-end gap-1">
              {avgUnderstanding != null ? (
                <>
                  <span
                    className={`text-sm font-semibold tabular-nums ${
                      (() => {
                        const tone = understandingTone(Math.round(avgUnderstanding));
                        if (tone === 'green') return 'text-emerald-600 dark:text-emerald-400';
                        if (tone === 'amber') return 'text-amber-600 dark:text-amber-400';
                        if (tone === 'red') return 'text-red-600 dark:text-red-400';
                        return 'text-slate-700 dark:text-slate-200';
                      })()
                    }`}
                  >
                    {avgUnderstanding}/5
                  </span>
                  <UnderstandingDots level={Math.round(avgUnderstanding)} />
                </>
              ) : (
                <span className="font-medium text-muted">—</span>
              )}
            </dd>
          </div>
        )}
        {FEATURE_KNOWLEDGE_FEEDBACK_ENABLED
          && Number(cls.curriculumCurrentSession) > 0
          && sessionAvgUnderstanding != null && (
          <div className="flex justify-between">
            <dt className="text-muted">Buổi {cls.curriculumCurrentSession}</dt>
            <dd className="font-medium text-ink">
              {sessionAvgUnderstanding}/5
            </dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Cuối khóa</dt>
          <dd className="font-medium text-ink">
            {CURRICULUM_FINAL_MODE_LABELS[cls.finalMode] || CURRICULUM_FINAL_MODE_LABELS.project}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted">Chương trình</dt>
          <dd className="truncate pl-2 text-right font-medium text-ink">
            {program?.name || cls.curriculumProgramId || '—'}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Khóa đã học</dt>
          <dd className="max-w-[11rem] truncate text-right text-sm font-medium text-ink">
            {cls.courseHistory?.length
              ? cls.courseHistory.map((item) => item.programName || 'Khóa cũ').join(', ')
              : 'Chưa thêm'}
          </dd>
        </div>
      </dl>
      </button>

      <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
        <Button size="sm" onClick={() => setStudiedOpen(true)}>
          Thêm khóa đã học
        </Button>
        {archived ? (
          <Button size="sm" variant="ghost" className="text-green-600" onClick={onRestore}>
            Khôi phục
          </Button>
        ) : (
          <Button size="sm" variant="ghost" className="text-amber-600" onClick={onArchive}>
            Hoàn thành
          </Button>
        )}
      </div>
      </div>
      {detailOpen ? (
        <ClassDetailModal
          cls={cls}
          program={program}
          onClose={() => setDetailOpen(false)}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ) : null}
      {studiedOpen ? (
        <StudiedCourseModal
          cls={cls}
          programs={programs}
          onClose={() => setStudiedOpen(false)}
        />
      ) : null}
    </>
  );
}

function ClassFormModal({ initial, programs, classes = [], onClose, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(initial);
  const [form, setForm] = useState(() => {
    const suggestion = suggestStudentAccessCode(initial?.classCode || '');
    return {
      ...EMPTY_FORM,
      ...(initial || {}),
      finalMode: initial?.finalMode === 'exam' ? 'exam' : 'project',
      studentAccessCode: initial?.studentAccessCode || suggestion.code,
    };
  });
  const [accessCodeTouched, setAccessCodeTouched] = useState(Boolean(initial?.studentAccessCode));
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const updateClassCode = (value) => {
    setForm((prev) => {
      const suggestion = suggestStudentAccessCode(value);
      return {
        ...prev,
        classCode: value,
        studentAccessCode: accessCodeTouched ? prev.studentAccessCode : suggestion.code,
      };
    });
  };

  const suggestion = suggestStudentAccessCode(form.classCode);
  const aliasConflicts = findActiveAliasConflicts(form.studentAccessCode, classes, form.classCode);

  const handleProgramChange = (programId) => {
    const prog = programs.find((p) => p.id === programId);
    setForm((prev) => ({
      ...prev,
      curriculumProgramId: programId,
      ...(!isEdit && prog ? { finalMode: prog.finalMode } : {}),
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.classCode.trim()) {
      toast.error('Vui lòng nhập mã lớp.');
      return;
    }
    if (suggestion.needsChoice && !form.studentAccessCode.trim()) {
      toast.error('Mã lớp có nhiều mã ngắn. Hãy chọn một mã để học sinh nhập.');
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const payload = {
        ...form,
        curriculumCurrentSession: Number(form.curriculumCurrentSession) || 0,
      };
      if (isEdit) {
        await updateClass(initial.classCode, payload);
        invalidateAdminSnapshots();
        toast.success('Đã cập nhật lớp.');
      } else {
        await createClass(form.classCode, payload);
        invalidateAdminSnapshots();
        toast.success('Đã tạo lớp mới.');
      }
      if (payload.studentAccessCode) {
        auditClassAccessCode({
          classCode: isEdit ? initial.classCode : form.classCode.trim(),
          studentAccessCode: payload.studentAccessCode,
        }).catch(() => {});
      }
      await onSaved();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      busy={saving}
      onClose={onClose}
      title={isEdit ? 'Sửa lớp học' : 'Thêm lớp học'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Huỷ
          </Button>
          <Button form="class-form" type="submit" loading={saving}>
            {isEdit ? 'Lưu thay đổi' : 'Tạo lớp'}
          </Button>
        </>
      }
    >
      <form id="class-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Mã lớp" required>
            <Input
              value={form.classCode}
              onChange={(e) => updateClassCode(e.target.value)}
              disabled={isEdit}
              required
            />
          </Field>
          <Field label="Khóa học" required>
            <Input value={form.className} onChange={(e) => update('className', e.target.value)} required />
          </Field>
        </div>

        <Field label="Ngày bắt đầu">
          <Input type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Trạng thái">
            <Select value={form.status} onChange={(e) => update('status', e.target.value)}>
              {CLASS_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Giai đoạn học">
            <Select value={form.curriculumPhase} onChange={(e) => update('curriculumPhase', e.target.value)}>
              {CURRICULUM_PHASES.map((p) => (
                <option key={p.value} value={p.value}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Chương trình học">
            <GroupedProgramSelect
              programs={programs}
              value={form.curriculumProgramId}
              onChange={handleProgramChange}
              includeEmpty
            />
          </Field>
          <Field label="Hình thức cuối khóa">
            <Select value={form.finalMode} onChange={(e) => update('finalMode', e.target.value)}>
              {CURRICULUM_FINAL_MODES.map((mode) => (
                <option key={mode.value} value={mode.value}>
                  {mode.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Buổi hiện tại">
            <Input
              type="number"
              min="0"
              max="50"
              value={form.curriculumCurrentSession}
              onChange={(e) => update('curriculumCurrentSession', e.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Mã học sinh nhập"
          hint={suggestion.needsChoice ? `Chọn một mã: ${suggestion.options.join(', ')}` : 'Ví dụ GB25 hoặc JSB05'}
        >
          <Input
            value={form.studentAccessCode}
            onChange={(e) => {
              setAccessCodeTouched(true);
              update('studentAccessCode', e.target.value);
            }}
          />
        </Field>
        {aliasConflicts.length ? (
          <p className="text-sm text-amber-700 dark:text-amber-300">
            Mã ngắn này đang trùng lớp {aliasConflicts.map((item) => item.classCode).join(', ')}. Học sinh sẽ phải nhập mã đầy đủ.
          </p>
        ) : null}
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-700">
          <input
            type="checkbox"
            checked={form.hidden}
            onChange={(e) => update('hidden', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="text-sm text-slate-700 dark:text-slate-200">
            Ẩn lớp (học sinh không truy cập được cổng lớp)
          </span>
        </label>
      </form>
    </Modal>
  );
}
