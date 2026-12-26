import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Ban, BookOpen, FolderKanban, UserRound } from 'lucide-react';
import { StudentShell } from './StudentShell.jsx';
import { StudentGameJoinNotice } from './StudentGameJoinNotice.jsx';
import { Badge } from '../../ui/components/Badge.jsx';
import { Button } from '../../ui/components/Button.jsx';
import { EmptyState } from '../../ui/components/EmptyState.jsx';
import { FullPageLoader, Spinner } from '../../ui/components/Spinner.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { StudentPicker } from '../../features/student-portal/components/StudentPicker.jsx';
import { studentStorageKey, useStudentClassRoster } from '../../features/student-portal/hooks/useStudentClassRoster.js';
import { useStudentGameEntry } from '../../features/student-portal/hooks/useStudentGameEntry.js';
import { getCurriculumProgram } from '../../services/curriculum.service.js';
import {
  isProjectNameApproved,
  isProjectNameAwaitingReview,
  needsProjectNameSetup,
  projectNameDisplay,
} from '../../lib/classFinalMode.js';
import {
  FEATURE_DRIVE_SUBMISSION_ENABLED,
  FEATURE_SPY_GAME_ENABLED,
} from '../../config/features.js';
import {
  studentClassBasePath,
  studentLearnPath,
  studentLessonsPath,
  studentProjectPath,
  studentSessionContextLabel,
  studentSubmitPath,
  studentUsesProjectWorkspace,
  studentWorkspaceHomePath,
} from '../../lib/studentWorkspace.js';
import { DriveSubmitPage } from './DriveSubmitPage.jsx';
import { ProjectNamePendingBanner, ProjectNameSetup } from './ProjectNameSetup.jsx';
import { classRoadmapSessions } from '../../lib/submissionLessons.js';

const LessonsViewLazy = lazy(() =>
  import('./LessonsView.jsx').then((m) => ({ default: m.LessonsView })),
);

const SpyStudentViewLazy = FEATURE_SPY_GAME_ENABLED
  ? lazy(() => import('./SpyStudentView.jsx').then((m) => ({ default: m.SpyStudentView })))
  : null;

const FinalProjectStudentViewLazy = lazy(() =>
  import('./FinalProjectStudentView.jsx').then((m) => ({ default: m.FinalProjectStudentView })),
);

function studentCurrentLessonsPath(classCode, classDoc, program) {
  return studentUsesProjectWorkspace(classDoc, program)
    ? studentLessonsPath(classCode)
    : studentLearnPath(classCode);
}

function StudentCourseSwitcher({ classCode, classDoc, program, location }) {
  const history = Array.isArray(classDoc?.courseHistory) ? classDoc.courseHistory : [];
  const historyMatch = location.pathname.match(/\/history\/(\d+)$/);
  const isLessonRoute = Boolean(historyMatch)
    || location.pathname.endsWith('/learn')
    || location.pathname.endsWith('/lessons');
  if (!isLessonRoute || !history.length || !program) return null;

  const activeHistoryIndex = historyMatch ? Number(historyMatch[1]) : null;
  const currentPath = studentCurrentLessonsPath(classCode, classDoc, program);
  return (
    <nav
      aria-label="Chuyển khóa học"
      className="mb-4 rounded-2xl border border-line bg-surface p-3 shadow-sm sm:p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-ink">Chuyển khóa học</p>
          <p className="mt-0.5 text-xs text-muted">Mở nhanh bài giảng đang học hoặc bài cũ</p>
        </div>
        <BookOpen className="h-5 w-5 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden="true" />
      </div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        <Link
          to={currentPath}
          aria-current={activeHistoryIndex === null ? 'page' : undefined}
          className={`min-w-[12rem] rounded-xl border px-3 py-2.5 transition ${
            activeHistoryIndex === null
              ? 'border-brand-300 bg-brand-50 text-brand-800 dark:border-brand-500/40 dark:bg-brand-500/10 dark:text-brand-100'
              : 'border-line text-ink hover:border-brand-300 hover:bg-brand-50/60 dark:hover:bg-brand-500/10'
          }`}
        >
          <span className="block text-xs font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-300">Khóa hiện tại</span>
          <span className="mt-0.5 block truncate text-sm font-semibold">{program.name || 'Đang học'}</span>
        </Link>
        {history.map((item, index) => {
          const active = activeHistoryIndex === index;
          return (
            <Link
              key={`${item.programId}-${index}`}
              to={`${studentClassBasePath(classCode)}/history/${index}`}
              aria-current={active ? 'page' : undefined}
              className={`min-w-[12rem] rounded-xl border px-3 py-2.5 transition ${
                active
                  ? 'border-slate-300 bg-slate-100 text-ink dark:border-slate-600 dark:bg-slate-800'
                  : 'border-line text-ink hover:border-brand-300 hover:bg-brand-50/60 dark:hover:bg-brand-500/10'
              }`}
            >
              <span className="block text-xs font-semibold uppercase tracking-wide text-muted">Khóa đã học</span>
              <span className="mt-0.5 block truncate text-sm font-semibold">{item.programName || 'Khóa cũ'}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function StudentPortalPage() {
  const { classCode: rawCode } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const classCode = decodeURIComponent(rawCode || '');
  const spyParam = searchParams.get('spy');
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [activeLessonSession, setActiveLessonSession] = useState(null);
  const roster = useStudentClassRoster({ classCode, navigate });
  roster.setLocationSearch(location.search);
  const {
    loading,
    classDoc,
    students,
    rosterLoading,
    rosterReady,
    rosterError,
    setRosterRetry,
    program,
    error,
    setSelectedStudentId,
    selectedStudent,
    setSelectedStudent,
    selectedStudentId,
    workspaceReady,
    workspaceError,
    refreshWorkspace,
  } = roster;
  const {
    activeSpy,
    spySessionId,
    enterSpy,
    exitSpy,
  } = useStudentGameEntry({
    classCode,
    classDoc,
    selectedStudent,
    searchParams,
    setSearchParams,
    toast,
    initialSpy: spyParam,
  });

  const usesProjectWorkspace = studentUsesProjectWorkspace(classDoc, program);
  const onProjectHome = location.pathname.endsWith('/project');

  useEffect(() => {
    if (!program) return undefined;
    import('./LessonsView.jsx');
    return undefined;
  }, [program]);

  const bottomNavItems = useMemo(() => {
    const home = studentClassBasePath(classCode);
    const lessons = usesProjectWorkspace ? studentLessonsPath(classCode) : studentLearnPath(classCode);
    const project = usesProjectWorkspace
      ? studentProjectPath(classCode)
      : FEATURE_DRIVE_SUBMISSION_ENABLED
        ? studentSubmitPath(classCode)
        : studentProjectPath(classCode);
    return [
      { id: 'home', label: 'Trang chủ', to: home },
      { id: 'lessons', label: 'Bài học', to: lessons },
      { id: 'project', label: 'Dự án', to: project },
    ];
  }, [usesProjectWorkspace, classCode, classDoc, program]);

  const shellSubtitle = classDoc?.className || classDoc?.classCode || '';
  const sessionContext = studentSessionContextLabel(classDoc, activeLessonSession);

  const isPresentForSpy =
    Boolean(selectedStudent?.id) &&
    Array.isArray(activeSpy?.presentStudentIds) &&
    activeSpy.presentStudentIds.includes(selectedStudent.id);

  const showSpyBanner =
    FEATURE_SPY_GAME_ENABLED &&
    !spySessionId &&
    activeSpy &&
    selectedStudent &&
    isPresentForSpy &&
    ['lobby', 'describe', 'playing', 'vote', 'tie_debate', 'tie_revote', 'reveal'].includes(
      activeSpy.status,
    );
  const isCrewSpyBanner = activeSpy?.mode === 'crew';

  const chooseStudent = (student) => {
    setSelectedStudentId(student.id);
    setSelectedStudent(student);
    localStorage.setItem(studentStorageKey(classCode), student.id);
    const stayOnSubmit =
      FEATURE_DRIVE_SUBMISSION_ENABLED && location.pathname.endsWith('/submit');
    navigate(
      {
        pathname: stayOnSubmit
          ? studentSubmitPath(classCode)
          : studentClassBasePath(classCode),
        search: location.search,
      },
      { replace: true },
    );
  };

  const clearStudent = () => {
    setSelectedStudentId(null);
    setSelectedStudent(null);
    setActiveLessonSession(null);
    localStorage.removeItem(studentStorageKey(classCode));
    navigate(`/c/${encodeURIComponent(classCode)}`, { replace: true });
  };

  if (loading) return <FullPageLoader label="Đang tải lớp học..." />;

  if (error) {
    return (
      <StudentShell>
        <EmptyState
          icon={<Ban className="h-7 w-7" />}
          title="Không thể truy cập"
          description={error}
        />
      </StudentShell>
    );
  }

  if (!selectedStudent) {
    if (selectedStudentId && !rosterReady && !rosterError) {
      return <FullPageLoader label="Đang khôi phục học sinh..." />;
    }
    return (
      <StudentShell subtitle={classDoc.className || classDoc.classCode}>
        <StudentPicker
          students={students}
          onPick={chooseStudent}
          classLabel={classDoc.className || classDoc.classCode}
          loading={rosterLoading}
          error={rosterError}
          onRetry={() => setRosterRetry((attempt) => attempt + 1)}
        />
      </StudentShell>
    );
  }


  if (FEATURE_SPY_GAME_ENABLED && spySessionId && selectedStudent && SpyStudentViewLazy) {
    const SpyStudentView = SpyStudentViewLazy;
    return (
      <StudentShell subtitle={`${classDoc.className || classDoc.classCode} · Truy tìm gián điệp`}>
        <Suspense fallback={<FullPageLoader label="Đang tải Truy tìm gián điệp..." />}>
          <SpyStudentView
            sessionId={spySessionId}
            classCode={classCode}
            student={selectedStudent}
            classStudents={students}
            onExit={exitSpy}
          />
        </Suspense>
      </StudentShell>
    );
  }

  let gameJoin = null;
  if (showSpyBanner) {
    gameJoin = {
      variant: 'spy',
      crew: isCrewSpyBanner,
      onJoin: () => enterSpy(activeSpy.id),
    };
  }

  return (
    <StudentShell
      subtitle={shellSubtitle}
      hideSubtitleOnMobile
      activeLessonSession={activeLessonSession}
      bottomNavItems={bottomNavItems}
      compactMain={onProjectHome}
      notice={
        gameJoin ? (
          <StudentGameJoinNotice
            variant={gameJoin.variant}
            crew={gameJoin.crew}
            onJoin={gameJoin.onJoin}
          />
        ) : null
      }
      right={
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <div className="min-w-0 text-right">
            <Link
              to={studentClassBasePath(classCode)}
              className="block truncate text-sm font-semibold text-slate-800 hover:text-brand-700 dark:text-slate-100 dark:hover:text-brand-300"
              title={selectedStudent.fullName}
            >
              {selectedStudent.fullName}
            </Link>
            <p
              className="truncate text-[11px] text-slate-500 sm:hidden dark:text-slate-400"
              title={[shellSubtitle, sessionContext].filter(Boolean).join(' · ')}
            >
              {[shellSubtitle, sessionContext].filter(Boolean).join(' · ')}
            </p>
            {sessionContext ? (
              <p className="hidden truncate text-[11px] text-slate-500 sm:block dark:text-slate-400" title={sessionContext}>
                {sessionContext}
              </p>
            ) : null}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={clearStudent}
            className="min-h-11 min-w-11 px-2 sm:min-w-0 sm:px-3"
            title="Đổi tên học sinh"
          >
            <UserRound className="h-5 w-5" />
            <span className="hidden sm:inline">Đổi tên</span>
          </Button>
        </div>
      }
    >
      <StudentCourseSwitcher
        classCode={classCode}
        classDoc={classDoc}
        program={program}
        location={location}
      />
      <Outlet
        context={{
          classCode,
          classDoc,
          program,
          student: selectedStudent,
          setActiveLessonSession,
          workspaceReady,
          workspaceError,
          refreshWorkspace,
        }}
      />
    </StudentShell>
  );
}

export function StudentPhaseHome() {
  const { classCode, classDoc, program, student, workspaceReady = true } = useOutletContext();
  const total = Number(program?.totalSessionCount || 0);
  const current = Number(classDoc?.curriculumCurrentSession || 0);
  const projectWorkspace = studentUsesProjectWorkspace(classDoc, program);
  const continueTo = projectWorkspace ? studentLessonsPath(classCode) : studentLearnPath(classCode);
  const projectTo = projectWorkspace ? studentProjectPath(classCode) : studentSubmitPath(classCode);
  const sessionLabel = total > 0 ? `${current}/${total}` : String(current || '—');
  const approvedName = workspaceReady && isProjectNameApproved(student) ? projectNameDisplay(student) : '';
  const progressLabel = !workspaceReady
    ? '—'
    : Number.isFinite(Number(student?.currentProgressPercent))
      ? `${Number(student.currentProgressPercent) || 0}%`
      : '—';
  const sessions = classRoadmapSessions(classDoc, program);
  const historyOnly = classDoc?.status === 'completed' || classDoc?.status === 'archived';
  const tasks = [
    {
      id: 'lessons',
      title: 'Xem tài liệu buổi hiện tại',
      detail: 'Nội dung và bài tập thực hành',
      to: continueTo,
      icon: BookOpen,
    },
    historyOnly
      ? null
      : projectWorkspace
      ? {
          id: 'project',
          title: 'Cập nhật sản phẩm',
          detail: 'Báo cáo tiến độ hoặc nộp file',
          to: projectTo,
          icon: FolderKanban,
        }
      : FEATURE_DRIVE_SUBMISSION_ENABLED
        ? {
            id: 'submit',
            title: 'Nộp bài',
            detail: 'Gửi file của buổi đã mở',
            to: studentSubmitPath(classCode),
            icon: FolderKanban,
          }
        : null,
  ].filter(Boolean);
  const orbitMarks = sessions.length ? sessions : [{ sessionNumber: 1, state: 'current' }];
  const sideMarks = [0, 1, 2, 3, 4, 5].map((index) => ({
    sessionNumber: index + 1,
    state: index % 2 ? 'opened' : 'locked',
  }));
  const sparks = [
    ['8%', '22%', '0s'],
    ['24%', '68%', '0.8s'],
    ['38%', '30%', '1.4s'],
    ['57%', '74%', '0.4s'],
    ['71%', '24%', '1.1s'],
    ['88%', '62%', '0.2s'],
  ];

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">
          Xin chào, {student?.fullName || 'bạn'}!
        </h1>
      </header>

      <section className="relative min-h-[16rem] overflow-hidden rounded-[22px] bg-gradient-to-br from-navy via-[#2d3371] to-brand-600 px-6 py-7 text-white sm:px-8">
        <div className="student-hero-field" aria-hidden="true">
          <span className="student-hero-wash" />
          {sparks.map(([x, y, delay]) => (
            <span key={`${x}-${y}`} className="student-hero-spark" style={{ '--x': x, '--y': y, '--d': delay }} />
          ))}
          {[
            ['left', '18%', sideMarks, false],
            ['center', '50%', orbitMarks, true],
            ['right', '82%', sideMarks, false],
          ].map(([place, at, marks, featured]) => (
            <div
              key={place}
              className={`student-hero-orbit student-hero-orbit-${place}`}
              style={{ '--at': at }}
            >
              <span className="student-hero-glow" />
              <span className="student-hero-ring student-hero-ring-a" />
              <span className="student-hero-ring student-hero-ring-b" />
              {featured ? <span className="student-hero-ring student-hero-ring-c" /> : null}
              {featured ? <span className="student-hero-core" /> : null}
              <span className="student-hero-nodes">
                {marks.map((session, index, list) => (
                  <span
                    key={session.sessionNumber}
                    className="student-hero-arm"
                    style={{ '--i': index, '--n': list.length }}
                  >
                    <span className={`student-hero-node student-hero-node-${session.state}`} />
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
        <div className="relative z-10 flex min-h-[12.5rem] flex-col justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-brand-100">
            Bài học của em · {classDoc?.className || classCode}
          </p>
          <Link
            to={continueTo}
            className="inline-flex min-h-11 w-fit items-center gap-2 rounded-[10px] bg-white px-4 text-sm font-semibold text-brand-700 transition duration-150 hover:bg-brand-50"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            Tiếp tục bài giảng
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <article className="card surface-hover px-3 py-4 sm:px-5">
          <b className="block text-2xl font-semibold tracking-tight text-ink">{sessionLabel}</b>
          <p className="mt-1 text-[11px] font-medium text-muted">Buổi hiện tại</p>
        </article>
        <article className="card surface-hover px-3 py-4 sm:px-5">
          <b className="block text-2xl font-semibold tracking-tight text-ink">{projectWorkspace ? progressLabel : '—'}</b>
          <p className="mt-1 text-[11px] font-medium text-muted">{projectWorkspace ? 'Tiến độ sản phẩm' : 'Tiến độ'}</p>
        </article>
        <article className="card surface-hover px-3 py-4 sm:px-5">
          <b className="block truncate text-2xl font-semibold tracking-tight text-ink">{approvedName || '—'}</b>
          <p className="mt-1 text-[11px] font-medium text-muted">{approvedName ? 'Dự án đã duyệt' : 'Dự án'}</p>
        </article>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.55fr)_minmax(16rem,0.75fr)]">
        <section className="card surface-hover p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-ink">Hành trình học tập</h2>
              <p className="mt-1 text-sm text-muted">Đọc theo thứ tự những buổi giáo viên đã mở</p>
            </div>
            {program?.name ? <Badge tone="brand">{program.name}</Badge> : null}
          </div>
          {sessions.length ? (
            <div className="mt-4 flex gap-1.5" aria-hidden="true">
              {sessions.map((session) => (
                <span
                  key={session.sessionNumber}
                  className={`h-1.5 min-w-0 flex-1 rounded-full ${
                    session.state === 'opened'
                      ? 'bg-brand-600'
                      : session.state === 'current'
                        ? 'bg-amber-400'
                        : 'bg-line'
                  }`}
                />
              ))}
            </div>
          ) : (
            <p className="mt-4 text-sm text-muted">Lớp chưa có lộ trình buổi học.</p>
          )}
          <div className="mt-3 flex items-center justify-between gap-3">
            <p className="text-sm text-muted">
              {total > 0 ? `Buổi ${current || 0} của ${total}` : 'Chưa có buổi hiện tại'}
            </p>
            <Link
              to={continueTo}
              className="inline-flex min-h-10 items-center gap-1 rounded-[10px] bg-brand-50 px-3 text-sm font-medium text-brand-700 transition hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-200 dark:hover:bg-brand-500/20"
            >
              Vào bài học
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <h3 className="mt-5 text-base font-semibold text-ink">Công việc nên làm tiếp</h3>
          <ul className="mt-2 divide-y divide-line">
            {tasks.map((task) => {
              const Icon = task.icon;
              return (
                <li key={task.id}>
                  <Link to={task.to} className="group flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-brand-50 dark:hover:bg-brand-500/10">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-200">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{task.title}</span>
                      <span className="block text-xs text-muted">{task.detail}</span>
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 text-muted transition motion-safe:group-hover:translate-x-0.5" aria-hidden="true" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>

        <aside className="card surface-hover p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <h2 className="text-lg font-semibold text-ink">Dự án của em</h2>
            <Badge tone="brand">{approvedName ? 'Đã duyệt' : 'Theo dõi tại lớp'}</Badge>
          </div>
          <p className="mt-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-brand-600 dark:text-brand-300">
            {projectWorkspace ? 'Final Project' : 'Sản phẩm'}
          </p>
          <h3 className="mt-1 text-2xl font-semibold tracking-tight text-ink">{approvedName || 'Không gian học tập'}</h3>
          <p className="mt-1 text-sm text-muted">
            {approvedName
              ? (student.projectTopic || 'Em mở không gian dự án để xem lại nội dung đã gửi.')
              : projectWorkspace
                ? 'Khi lớp vào giai đoạn sản phẩm, em gửi đề xuất để giáo viên duyệt.'
                : 'Nộp file theo buổi giáo viên đã mở.'}
          </p>
          {historyOnly ? (
            <p className="mt-4 text-sm text-muted">Lớp này đã hoàn thành. Em xem lại bài giảng tại đây.</p>
          ) : projectWorkspace || FEATURE_DRIVE_SUBMISSION_ENABLED ? (
            <Link
              to={projectTo}
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand-50 px-4 text-sm font-semibold text-brand-700 transition hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-200 dark:hover:bg-brand-500/20"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              {projectWorkspace ? 'Mở không gian dự án' : 'Nộp bài'}
            </Link>
          ) : null}
        </aside>
      </div>

      <section>
        <div className="mb-3 flex items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-ink">Khóa đã học</h2>
            <p className="mt-1 text-sm text-muted">Bấm một khóa để xem lại bài giảng</p>
          </div>
          {classDoc?.courseHistory?.length ? (
            <span className="shrink-0 text-xs font-medium text-muted">{classDoc.courseHistory.length} khóa</span>
          ) : null}
        </div>
        {classDoc?.courseHistory?.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {classDoc.courseHistory.map((item, index) => (
              <li key={`${item.programId}-${index}`}>
                <Link
                  to={`/c/${encodeURIComponent(classCode)}/history/${index}`}
                  className="card surface-hover group flex min-h-16 items-center gap-3 p-4"
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-brand-50 text-sm font-semibold text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
                    {index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {item.programName || 'Khóa cũ'}
                    </span>
                    <span className="mt-0.5 block text-xs text-muted">{item.sessionsTaught || 0} buổi đã học · chỉ xem</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-brand-600 transition motion-safe:group-hover:translate-x-0.5 dark:text-brand-300" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="card px-4 py-5 text-sm text-muted">Giáo viên chưa thêm khóa học cũ cho lớp này.</p>
        )}
      </section>
    </div>
  );
}

export function StudentLearnRoute() {
  const {
    classCode,
    classDoc,
    program,
    student,
    setActiveLessonSession,
  } = useOutletContext();
  const location = useLocation();
  if (studentUsesProjectWorkspace(classDoc, program)) {
    return <Navigate to={`${studentProjectPath(classCode)}${location.search}`} replace />;
  }
  return (
    <Suspense fallback={<LessonRouteFallback label="Đang tải bài học..." />}>
      <LessonsViewLazy
        classDoc={classDoc}
        program={program}
        student={student}
        hideLessonList
        showBack={false}
        autoOpenResume
        onActiveSessionChange={setActiveLessonSession}
      />
    </Suspense>
  );
}

function LessonRouteFallback({ label }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3" role="status" aria-live="polite">
      <Spinner />
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  );
}

export function StudentProjectRoute() {
  const {
    classCode,
    classDoc,
    program,
    student,
    workspaceReady = true,
    workspaceError = '',
    refreshWorkspace,
  } = useOutletContext();
  const navigate = useNavigate();
  const location = useLocation();
  if (!studentUsesProjectWorkspace(classDoc, program)) {
    return (
      <Navigate
        to={`${studentWorkspaceHomePath(classCode, classDoc, program)}${location.search}`}
        replace
      />
    );
  }
  if (!workspaceReady) {
    return (
      <EmptyState
        icon={<FolderKanban className="h-7 w-7" />}
        title={workspaceError ? 'Chưa tải được thông tin dự án' : 'Đang tải thông tin dự án'}
        description={workspaceError || 'Đang lấy tiến độ và thông tin sản phẩm đã lưu.'}
        action={workspaceError && refreshWorkspace ? <Button onClick={refreshWorkspace}>Thử lại</Button> : null}
      />
    );
  }
  const awaitingProjectReview = isProjectNameAwaitingReview(student);
  const showProjectSetup = needsProjectNameSetup(student, classDoc, program);
  const showProjectNameSection =
    awaitingProjectReview ||
    student.projectNameStatus === 'rejected' ||
    showProjectSetup;

  return (
    <div>
      {showProjectNameSection &&
        (showProjectSetup && !awaitingProjectReview ? (
          <ProjectNameSetup student={student} classCode={classCode} onSubmitted={refreshWorkspace} />
        ) : (
          <ProjectNamePendingBanner student={student} />
        ))}
      <Suspense
        fallback={
          <div className="flex min-h-[8rem] items-center justify-center text-sm text-slate-500">
            Đang tải báo cáo dự án...
          </div>
        }
      >
        <FinalProjectStudentViewLazy
          classDoc={classDoc}
          program={program}
          student={student}
          onUpdateStudent={refreshWorkspace}
          onOpenLessons={() => navigate(studentLessonsPath(classCode))}
        />
      </Suspense>
    </div>
  );
}

export function StudentSubmitRoute() {
  const { classCode, classDoc, program } = useOutletContext();
  const location = useLocation();
  if (!FEATURE_DRIVE_SUBMISSION_ENABLED) {
    return (
      <Navigate
        to={`${studentWorkspaceHomePath(classCode, classDoc, program)}${location.search}`}
        replace
      />
    );
  }
  return <DriveSubmitPage />;
}

export function StudentCourseHistoryRoute() {
  const { classCode, classDoc, student } = useOutletContext();
  const { courseIndex } = useParams();
  const index = Number(courseIndex);
  const entry = Number.isInteger(index) ? classDoc?.courseHistory?.[index] : null;
  const [historyProgram, setHistoryProgram] = useState(null);
  const [historyError, setHistoryError] = useState('');

  useEffect(() => {
    if (!entry?.programId) return undefined;
    let cancelled = false;
    setHistoryProgram(null);
    setHistoryError('');
    getCurriculumProgram(entry.programId, { full: false })
      .then((data) => {
        if (!cancelled) setHistoryProgram(data);
      })
      .catch(() => {
        if (!cancelled) setHistoryError('Không mở được bài của khóa này.');
      });
    return () => {
      cancelled = true;
    };
  }, [entry?.programId]);

  if (!entry) {
    return <EmptyState icon={<BookOpen className="h-7 w-7" />} title="Không có khóa học này" />;
  }

  return (
    <div>
      <p className="mb-3 text-sm text-slate-500">
        {entry.programName || 'Khóa đã học'} · {entry.sessionsTaught || 0} buổi · chỉ xem
      </p>
      {historyError ? (
        <EmptyState icon={<BookOpen className="h-7 w-7" />} title={historyError} />
      ) : historyProgram ? (
        <Suspense fallback={<LessonRouteFallback label="Đang tải bài cũ..." />}>
          <LessonsViewLazy
            classDoc={classDoc}
            program={historyProgram}
            student={student}
            readOnly
            maxSession={entry.sessionsTaught}
            autoOpenResume
            hideLessonList
            showBack={false}
            initialLessonIndex={0}
          />
        </Suspense>
      ) : (
        <LessonRouteFallback label="Đang tải bài cũ..." />
      )}
    </div>
  );
}

export function StudentLessonsReviewRoute() {
  const {
    classCode,
    classDoc,
    program,
    student,
    setActiveLessonSession,
  } = useOutletContext();
  const location = useLocation();
  if (!studentUsesProjectWorkspace(classDoc, program)) {
    return (
      <Navigate
        to={`${studentWorkspaceHomePath(classCode, classDoc, program)}${location.search}`}
        replace
      />
    );
  }
  return (
    <Suspense fallback={<LessonRouteFallback label="Đang tải bài học..." />}>
      <LessonsViewLazy
        classDoc={classDoc}
        program={program}
        student={student}
        hideLessonList
        showBack={false}
        autoOpenResume
        onActiveSessionChange={setActiveLessonSession}
      />
    </Suspense>
  );
}
