import { useEffect, useMemo, useState } from 'react';
import { Badge } from '../../ui/components/Badge.jsx';
import { Button } from '../../ui/components/Button.jsx';
import { Modal } from '../../ui/components/Modal.jsx';
import { Field, Input } from '../../ui/components/Field.jsx';
import { GroupedProgramSelect } from '../../ui/components/GroupedProgramSelect.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { getErrorMessage } from '../../lib/firestore.js';
import { planUpLevel } from '../../lib/upLevelPlanner.js';
import { listStudentsByClass } from '../../services/students.service.js';
import { executeUpLevel } from '../../services/upLevel.service.js';

export function UpLevelModal({ source, programs, classes, onClose, onCompleted }) {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [loadingStudents, setLoadingStudents] = useState(true);
  const [studentError, setStudentError] = useState('');
  const [targetProgramId, setTargetProgramId] = useState('');
  const [targetClassCode, setTargetClassCode] = useState('');
  const [targetClassName, setTargetClassName] = useState('');
  const [selectionMode, setSelectionMode] = useState('all');
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [saving, setSaving] = useState(false);

  const sourceProgram = programs.find((program) => program.id === source.curriculumProgramId) || null;
  const targetProgram = programs.find((program) => program.id === targetProgramId) || null;
  const activePrograms = programs.filter((program) => program.active !== false);

  useEffect(() => {
    let cancelled = false;
    setLoadingStudents(true);
    setStudentError('');
    listStudentsByClass(source.classCode)
      .then((rows) => {
        if (!cancelled) {
          setStudents(rows);
          setSelectedStudentIds(rows.filter((student) => student.active !== false).map((student) => student.id));
        }
      })
      .catch((error) => {
        if (!cancelled) setStudentError(getErrorMessage(error));
      })
      .finally(() => {
        if (!cancelled) setLoadingStudents(false);
      });
    return () => {
      cancelled = true;
    };
  }, [source.classCode]);

  const selectedForPlan = selectionMode === 'all' ? undefined : selectedStudentIds;
  const plan = useMemo(
    () => planUpLevel({
      sourceClass: source,
      sourceProgram,
      target: {
        classCode: targetClassCode,
        className: targetClassName,
        programId: targetProgramId,
      },
      targetProgram,
      students,
      existingClasses: classes,
      selectedStudentIds: selectedForPlan,
    }),
    [classes, selectedForPlan, source, sourceProgram, students, targetClassCode, targetClassName, targetProgram, targetProgramId],
  );

  const activeStudents = students.filter((student) => student.active !== false);
  const inactiveStudents = students.filter((student) => student.active === false);

  const toggleStudent = (studentId) => {
    setSelectedStudentIds((current) => (
      current.includes(studentId)
        ? current.filter((id) => id !== studentId)
        : [...current, studentId]
    ));
  };

  const handleSubmit = async () => {
    if (!plan.ok || saving) return;
    setSaving(true);
    try {
      const result = await executeUpLevel({
        sourceClassCode: source.classCode,
        targetClassCode,
        targetClassName,
        targetProgramId,
        selectedStudentIds: selectedForPlan,
        expectedRequestHash: plan.operation.requestHash,
      });
      toast.success(result.alreadyCompleted ? 'Up Level đã hoàn tất trước đó.' : 'Đã tạo lớp mới và chuyển học sinh.');
      onCompleted(result);
    } catch (error) {
      toast.error(error?.blockers?.[0]?.message || getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open
      busy={saving}
      onClose={onClose}
      title={`Lên lớp mới · ${source.classCode}`}
      size="lg"
      footer={(
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Hủy</Button>
          <Button onClick={handleSubmit} loading={saving} disabled={!plan.ok || loadingStudents}>
            Xác nhận Up Level
          </Button>
        </>
      )}
    >
      <div className="space-y-5">
        <p className="text-sm text-muted">
          Lớp nguồn sẽ chuyển sang hoàn thành. Lớp mới bắt đầu từ buổi 0. Học sinh inactive được giữ nguyên ở lớp nguồn.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Chương trình mới" required>
            <GroupedProgramSelect
              programs={activePrograms}
              value={targetProgramId}
              onChange={setTargetProgramId}
              includeEmpty
              emptyLabel="— Chọn chương trình —"
            />
          </Field>
          <Field label="Mã lớp mới" required>
            <Input value={targetClassCode} onChange={(event) => setTargetClassCode(event.target.value)} />
          </Field>
        </div>
        <Field label="Tên lớp mới">
          <Input value={targetClassName} onChange={(event) => setTargetClassName(event.target.value)} />
        </Field>

        <section className="rounded-2xl border border-line p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-semibold text-ink">Học sinh chuyển lớp</h3>
              <p className="mt-1 text-sm text-muted">Mặc định chọn toàn bộ học sinh active.</p>
            </div>
            <Badge tone="brand">{activeStudents.length} active</Badge>
          </div>
          <label className="mt-3 flex items-center gap-2 text-sm text-ink">
            <input
              type="radio"
              checked={selectionMode === 'all'}
              onChange={() => setSelectionMode('all')}
            />
            Tất cả học sinh active
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm text-ink">
            <input
              type="radio"
              checked={selectionMode === 'custom'}
              onChange={() => setSelectionMode('custom')}
            />
            Chọn thủ công
          </label>
          {selectionMode === 'custom' ? (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {activeStudents.map((student) => (
                <label key={student.id} className="flex items-center gap-2 rounded-xl bg-soft px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedStudentIds.includes(student.id)}
                    onChange={() => toggleStudent(student.id)}
                  />
                  <span className="truncate">{student.fullName}</span>
                </label>
              ))}
            </div>
          ) : null}
          {inactiveStudents.length ? (
            <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">
              {inactiveStudents.length} học sinh inactive sẽ ở lại lớp nguồn và không bị reset.
            </p>
          ) : null}
          {loadingStudents ? <p className="mt-3 text-sm text-muted">Đang tải danh sách học sinh...</p> : null}
          {studentError ? <p className="mt-3 text-sm text-bad">{studentError}</p> : null}
        </section>

        <section className="rounded-2xl border border-line bg-soft p-4">
          <h3 className="font-semibold text-ink">Tóm tắt thao tác</h3>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">Lớp nguồn</dt><dd className="font-medium text-ink">{source.classCode}</dd></div>
            <div><dt className="text-muted">Khóa hiện tại</dt><dd className="font-medium text-ink">{sourceProgram?.name || source.curriculumProgramId || '—'}</dd></div>
            <div><dt className="text-muted">Học sinh được chuyển</dt><dd className="font-medium text-ink">{plan.selection.selectedCount}</dd></div>
            <div><dt className="text-muted">Lịch sử giữ lại</dt><dd className="font-medium text-ink">Admin-only</dd></div>
          </dl>
        </section>

        {plan.blockers.length ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
            <p className="font-semibold">Chưa thể thực hiện</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {plan.blockers.map((item) => <li key={item.code}>{item.message}</li>)}
            </ul>
          </div>
        ) : null}
        {plan.warnings.length ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
            <p className="font-semibold">Lưu ý</p>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              {plan.warnings.map((item, index) => <li key={`${item.code}-${index}`}>{item.message}</li>)}
            </ul>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}