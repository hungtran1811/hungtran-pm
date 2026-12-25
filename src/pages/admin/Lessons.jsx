import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  FileText,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useAdminPageChrome } from '../../ui/components/adminShellChrome.jsx';
import { Button } from '../../ui/components/Button.jsx';
import { Badge } from '../../ui/components/Badge.jsx';
import { ConfirmDialog } from '../../ui/components/ConfirmDialog.jsx';
import { EmptyState } from '../../ui/components/EmptyState.jsx';
import { SkeletonRows } from '../../ui/components/Skeleton.jsx';
import { GroupedProgramSelect } from '../../ui/components/GroupedProgramSelect.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { canSaveLessons, programSwitchAction } from '../../lib/lessonEditorSession.js';
import {
  createProgram,
  getCurriculumProgram,
  getProgramLesson,
  isSlimLesson,
  listCurriculumPrograms,
  saveProgramLessons,
  updateProgramMeta,
} from '../../services/curriculum.service.js';
import { getErrorMessage } from '../../lib/firestore.js';
import {
  catalogForGroupName,
  resolveProgramLevelMeta,
  resolveProgramSubjectMeta,
} from '../../lib/subjectGroups.js';
import { LESSON_PRESENTATION_PRESET_LEGACY } from '../../lib/lessonHtml.js';
import { LessonEditor, ProgramFormModal } from '../../features/curriculum/LessonEditorPanels.jsx';
import { makeLessonId, prepareLessonForHtmlEditor } from '../../features/curriculum/prepareLessonForHtmlEditor.js';

export function LessonsPage() {
  const toast = useToast();
  const [programs, setPrograms] = useState([]);
  const [selectedProgramId, setSelectedProgramId] = useState('');
  const [pendingProgramId, setPendingProgramId] = useState('');
  const [program, setProgram] = useState(null);
  const [lessons, setLessons] = useState([]);
  const [loadingPrograms, setLoadingPrograms] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [editingLesson, setEditingLesson] = useState(null);
  const [showEditor, setShowEditor] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [programForm, setProgramForm] = useState(null);
  const [savingProgram, setSavingProgram] = useState(false);
  const savingProgramRef = useRef(false);
  const [openingLessonId, setOpeningLessonId] = useState(null);
  const openEditorGeneration = useRef(0);
  const loadGeneration = useRef(0);
  const loadedProgramIdRef = useRef('');

  const reloadPrograms = async (selectId) => {
    const list = await listCurriculumPrograms();
    setPrograms(list);
    if (selectId) setSelectedProgramId(selectId);
    else if (selectedProgramId && !list.some((p) => p.id === selectedProgramId)) {
      setSelectedProgramId('');
    }
    return list;
  };

  useEffect(() => {
    (async () => {
      try {
        const list = await listCurriculumPrograms();
        setPrograms(list);
      } catch (error) {
        toast.error(getErrorMessage(error));
      } finally {
        setLoadingPrograms(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!dirty) return undefined;
    const onLeave = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', onLeave);
    return () => window.removeEventListener('beforeunload', onLeave);
  }, [dirty]);

  useEffect(() => {
    if (!selectedProgramId) return undefined;
    const generation = loadGeneration.current + 1;
    loadGeneration.current = generation;
    const requestedId = selectedProgramId;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const prog = await getCurriculumProgram(requestedId, { full: false });
        if (cancelled || loadGeneration.current !== generation) return;
        const loadedId = prog?.id || requestedId;
        loadedProgramIdRef.current = loadedId;
        setProgram(prog);
        setLessons(prog?.lessons ?? []);
        setDirty(false);
      } catch (error) {
        if (!cancelled && loadGeneration.current === generation) toast.error(getErrorMessage(error));
      } finally {
        if (!cancelled && loadGeneration.current === generation) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedProgramId]);

  const openEditor = async (lesson) => {
    const generation = ++openEditorGeneration.current;
    const programId = loadedProgramIdRef.current;
    if (lesson._isNew) {
      setEditingLesson(prepareLessonForHtmlEditor({ ...lesson }));
      setShowEditor(true);
      return;
    }
    setOpeningLessonId(lesson.id);
    try {
      const full = isSlimLesson(lesson)
        ? await getProgramLesson(programId, lesson.id, { programDocId: programId })
        : lesson;
      if (generation !== openEditorGeneration.current || loadedProgramIdRef.current !== programId) return;
      if (!full) {
        toast.error('Không tải được bài giảng này.');
        return;
      }
      if (full.htmlHydrationError) {
        toast.error(full.htmlHydrationError);
      }
      setEditingLesson(prepareLessonForHtmlEditor({ ...full, _slim: false }));
      setShowEditor(true);
    } catch (error) {
      if (
        generation === openEditorGeneration.current
        && loadedProgramIdRef.current === programId
      ) toast.error(getErrorMessage(error));
    } finally {
      if (generation === openEditorGeneration.current) setOpeningLessonId(null);
    }
  };

  const openNew = () => {
    openEditor(
      {
        id: makeLessonId(),
        sessionNumber: (lessons.at(-1)?.sessionNumber ?? 0) + 1,
        title: '',
        contentFormat: 'html',
        presentationPreset: LESSON_PRESENTATION_PRESET_LEGACY,
        content: '',
        exercise: '',
        exerciseVisible: false,
        summary: '',
        teacherNote: '',
        archived: false,
        bannerImage: null,
        coverImage: null,
        images: [],
        resources: [],
        _raw: {},
        _isNew: true,
      },
    );
  };

  const syncLessonResources = (lessonId, resources) => {
    setLessons((prev) =>
      prev.map((row) => (row.id === lessonId ? { ...row, resources } : row)),
    );
    setEditingLesson((prev) => (prev?.id === lessonId ? { ...prev, resources } : prev));
  };

  const applyLesson = (lesson) => {
    const nextLesson = { ...lesson, _slim: false };
    delete nextLesson._isNew;
    setLessons((prev) => {
      const next = prev.some((l) => l.id === nextLesson.id)
        ? prev.map((l) => (l.id === nextLesson.id ? nextLesson : l))
        : [...prev, nextLesson];
      return next.sort((a, b) => a.sessionNumber - b.sessionNumber);
    });
    setDirty(true);
    setShowEditor(false);
  };

  const removeLesson = () => {
    setLessons((prev) => prev.filter((l) => l.id !== deleteTarget.id));
    setDirty(true);
    setDeleteTarget(null);
  };

  const handleSave = useCallback(async () => {
    const programId = loadedProgramIdRef.current;
    if (!canSaveLessons({ loadedProgramId: programId, selectedProgramId, loading })) {
      toast.error('Đợi danh sách bài của chương trình này tải xong rồi hãy lưu.');
      return;
    }
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const result = await saveProgramLessons(programId, lessons);
      if (loadedProgramIdRef.current !== programId) return;
      toast.success(result?.cleanupPending?.length
        ? 'Đã lưu bài giảng. Một số file HTML cũ chưa dọn được, bài đang công bố không đổi.'
        : 'Đã lưu bài giảng.');
      setDirty(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [lessons, loading, selectedProgramId, toast]);

  const requestProgramChange = (nextId) => {
    const action = programSwitchAction({
      dirty,
      loading,
      saving,
      nextId,
      currentId: selectedProgramId,
    });
    if (action === 'ignore') return;
    if (action === 'block') {
      toast.error(loading
        ? 'Đợi tải xong chương trình hiện tại.'
        : 'Đợi lưu xong rồi hãy đổi chương trình.');
      return;
    }
    if (action === 'confirm') {
      setPendingProgramId(nextId);
      return;
    }
    setSelectedProgramId(nextId);
  };

  const confirmProgramChange = () => {
    const nextId = pendingProgramId;
    setPendingProgramId('');
    setDirty(false);
    setShowEditor(false);
    setEditingLesson(null);
    if (nextId) setSelectedProgramId(nextId);
  };

  const openCreateProgram = useCallback(() => {
    setProgramForm({
      id: '',
      name: '',
      subject: '',
      level: '',
      description: '',
      totalSessionCount: 14,
      knowledgePhaseEndSession: 1,
      finalMode: 'project',
      active: true,
      _isNew: true,
    });
  }, []);

  const openEditProgram = () => {
    if (!program) return;
    setProgramForm({
      id: program.id,
      name: program.name,
      subject:
        resolveProgramSubjectMeta(program.id, program).id === 'other'
          ? program.subject || ''
          : resolveProgramSubjectMeta(program.id, program).label,
      level:
        program.level ||
        (resolveProgramLevelMeta(program).id === 'other' ? '' : resolveProgramLevelMeta(program).label),
      description: program.description,
      totalSessionCount: program.totalSessionCount,
      knowledgePhaseEndSession: program.knowledgePhaseEndSession,
      finalMode: program.finalMode,
      active: program.active,
      _isNew: false,
    });
  };

  const handleSaveProgram = async (form) => {
    if (form._isNew && !form.id.trim()) {
      toast.error('Vui lòng nhập mã chương trình (ID).');
      return;
    }
    if (!form.name.trim()) {
      toast.error('Vui lòng nhập tên chương trình.');
      return;
    }
    if (!form.subject.trim()) {
      toast.error('Vui lòng nhập tên nhóm chương trình.');
      return;
    }
    form.catalog = catalogForGroupName(form.subject);
    if (savingProgramRef.current) return;
    savingProgramRef.current = true;
    setSavingProgram(true);
    try {
      if (form._isNew) {
        if (programs.some((p) => p.id === form.id.trim())) {
          toast.error('Mã chương trình đã tồn tại.');
          setSavingProgram(false);
          return;
        }
        const id = await createProgram(form.id, form);
        toast.success('Đã tạo chương trình.');
        await reloadPrograms(id);
      } else {
        await updateProgramMeta(form.id, form);
        toast.success('Đã cập nhật chương trình.');
        const list = await reloadPrograms();
        const refreshed = await getCurriculumProgram(form.id, { full: false });
        setProgram(refreshed);
        void list;
      }
      setProgramForm(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      savingProgramRef.current = false;
      setSavingProgram(false);
    }
  };

  const lessonActions = useMemo(() => (
    <div className="flex items-center gap-2">
      {dirty && (
        <Button size="sm" onClick={handleSave} loading={saving}>
          Lưu thay đổi
        </Button>
      )}
      <Button size="sm" variant="secondary" onClick={openCreateProgram}>
        <Plus className="h-4 w-4" />
        Chương trình mới
      </Button>
    </div>
  ), [dirty, handleSave, openCreateProgram, saving]);
  useAdminPageChrome('Bài giảng', lessonActions);

  return (
    <>
      {loadingPrograms ? (
        <SkeletonRows count={3} />
      ) : programs.length === 0 ? (
        <EmptyState
          icon={<BookOpen className="h-7 w-7" />}
          title="Chưa có chương trình học"
          action={
            <Button onClick={openCreateProgram}>
              <Plus className="h-4 w-4" />
              Chương trình mới
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex min-w-0 flex-1 items-end gap-2 sm:max-w-xl">
              <GroupedProgramSelect
                programs={programs}
                value={selectedProgramId}
                onChange={requestProgramChange}
                className="min-w-0 flex-1"
              />
              {program ? (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={openEditProgram}
                  title="Sửa thông tin chương trình"
                >
                  <Settings2 className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
            {program ? (
              <Button size="sm" onClick={openNew}>
                <Plus className="h-4 w-4" />
                Thêm bài giảng
              </Button>
            ) : null}
          </div>

          {program && (
            <p className="mb-4 text-sm text-slate-500">
              {resolveProgramSubjectMeta(program.id, program).label}
              {program.level ? ` · ${resolveProgramLevelMeta(program).label}` : ''}
              {' · '}
              {lessons.length} bài giảng
            </p>
          )}

          {loading ? (
            <SkeletonRows count={4} />
          ) : !selectedProgramId ? (
            <p className="text-sm text-slate-500">Chọn chương trình để xem bài giảng.</p>
          ) : lessons.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-7 w-7" />}
              title="Chưa có bài giảng"
              action={
                <Button onClick={openNew}>
                  <Plus className="h-4 w-4" />
                  Thêm bài giảng
                </Button>
              }
            />
          ) : (
            <div className="space-y-3">
              {lessons.map((lesson) => (
                <div key={lesson.id} className="card flex items-center gap-4 p-4">
                  {lesson.bannerImageUrl || lesson.coverImageUrl ? (
                    <img
                      src={lesson.bannerImageUrl || lesson.coverImageUrl}
                      alt={lesson.title}
                      className="h-14 w-20 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <BookOpen className="h-5 w-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Badge tone="brand">Buổi {lesson.sessionNumber}</Badge>
                    </div>
                    <h3 className="mt-1 truncate font-medium text-slate-800 dark:text-slate-100">
                      {lesson.title || 'Chưa có tiêu đề'}
                    </h3>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-1">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openEditor(lesson)}
                      loading={openingLessonId === lesson.id}
                      disabled={Boolean(openingLessonId)}
                    >
                      Bài giảng
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-red-600"
                      onClick={() => setDeleteTarget(lesson)}
                    >
                      Xoá
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {dirty && (
            <div className="sticky bottom-4 mt-6 flex justify-end">
              <div className="card flex items-center gap-3 px-4 py-3 shadow-lg">
                <span className="text-sm text-slate-500">Có thay đổi chưa lưu</span>
                <Button size="sm" onClick={handleSave} loading={saving}>
                  Lưu thay đổi
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {showEditor && (
        <LessonEditor
          lesson={editingLesson}
          programId={selectedProgramId}
          onClose={() => setShowEditor(false)}
          onApply={applyLesson}
          onResourcesSynced={syncLessonResources}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingProgramId)}
        title="Bỏ thay đổi chưa lưu?"
        message="Bài giảng đang sửa chưa được lưu. Đổi chương trình sẽ bỏ bản sửa trên màn hình."
        confirmLabel="Đổi chương trình"
        cancelLabel="Ở lại"
        onConfirm={confirmProgramChange}
        onCancel={() => setPendingProgramId('')}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xoá bài giảng"
        message={`Xoá bài giảng "${deleteTarget?.title || 'Buổi ' + deleteTarget?.sessionNumber}"? Nhớ bấm Lưu thay đổi sau đó.`}
        confirmLabel="Xoá"
        onConfirm={removeLesson}
        onCancel={() => setDeleteTarget(null)}
      />

      {programForm && (
        <ProgramFormModal
          initial={programForm}
          programs={programs}
          saving={savingProgram}
          onClose={() => setProgramForm(null)}
          onSave={handleSaveProgram}
        />
      )}
    </>
  );
}
