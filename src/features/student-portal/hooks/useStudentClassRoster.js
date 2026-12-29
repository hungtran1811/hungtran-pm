import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { subscribeCurriculumProgram } from '../../../services/curriculum.service.js';
import { getStudentFeedbackLessonIds } from '../../../services/knowledgeReports.service.js';
import {
  fetchClassContext,
  fetchClassRoster,
  fetchStudentWorkspace,
  resolveClassCode,
} from '../../../services/studentGate.service.js';
import { isProjectNameAwaitingReview } from '../../../lib/classFinalMode.js';
import { useToast } from '../../../ui/components/Toast.jsx';
import { FEATURE_KNOWLEDGE_FEEDBACK_ENABLED } from '../../../config/features.js';
import { REFRESH_MIN_GAP_MS, nextRefreshDelay } from '../refreshPolicy.js';

export function studentStorageKey(classCode) {
  return `student:${classCode}`;
}

function readSavedStudentId(classCode) {
  try {
    return localStorage.getItem(studentStorageKey(classCode)) || null;
  } catch {
    return null;
  }
}

function writeSavedStudentId(classCode, studentId) {
  try {
    if (studentId) localStorage.setItem(studentStorageKey(classCode), studentId);
    else localStorage.removeItem(studentStorageKey(classCode));
  } catch {
    // storage may be blocked; selection stays in memory
  }
}

const IDLE_WORKSPACE = { status: 'idle', studentId: null, data: null, error: '' };

export function useStudentClassRoster({ classCode, navigate }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [classDoc, setClassDoc] = useState(null);
  const [students, setStudents] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');
  const [rosterRetry, setRosterRetry] = useState(0);
  const [program, setProgram] = useState(null);
  const [error, setError] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [workspace, setWorkspace] = useState(IDLE_WORKSPACE);
  const [submittedLessonIds, setSubmittedLessonIds] = useState([]);
  const locationSearchRef = useRef('');
  const requestEpoch = useRef(0);
  const workspaceSeq = useRef(0);
  const refreshRef = useRef(() => {});
  const navigateRef = useRef(navigate);
  navigateRef.current = navigate;
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const setLocationSearch = (search) => {
    locationSearchRef.current = search;
  };

  useEffect(() => {
    setSelectedStudentId(readSavedStudentId(classCode));
  }, [classCode]);

  useEffect(() => {
    if (!classCode) return undefined;
    const epoch = requestEpoch.current + 1;
    requestEpoch.current = epoch;
    let cancelled = false;
    const isCurrent = () => !cancelled && requestEpoch.current === epoch;
    setLoading(true);
    setError('');
    setStudents([]);
    setRosterError('');
    setRosterLoading(true);
    setClassDoc(null);

    const loadRoster = (canonical) => fetchClassRoster(canonical)
      .then((payload) => {
        if (!isCurrent()) return;
        setStudents(Array.isArray(payload.students) ? payload.students : []);
        setRosterError('');
        setRosterLoading(false);
      })
      .catch((rosterFailure) => {
        if (!isCurrent()) return;
        setRosterError(rosterFailure.message || 'Không tải được danh sách học sinh.');
        setRosterLoading(false);
      });

    fetchClassContext(classCode)
      .then(async (payload) => {
        if (!isCurrent()) return;
        setClassDoc(payload.class);
        setLoading(false);
        await loadRoster(payload.class.classCode);
      })
      .catch((contextError) => {
        if (!isCurrent()) return;
        if (contextError.status !== 404) {
          setError(contextError.message || 'Không tải được lớp học.');
          setRosterLoading(false);
          setLoading(false);
          return;
        }
        resolveClassCode(classCode)
          .then((result) => {
            if (!isCurrent()) return;
            if (result.status === 'resolved' && result.canonicalClassCode && result.canonicalClassCode !== classCode) {
              navigateRef.current(`/c/${encodeURIComponent(result.canonicalClassCode)}${locationSearchRef.current}`, { replace: true });
              return;
            }
            setError(
              result.status === 'ambiguous'
                ? result.message
                : result.status === 'unavailable'
                  ? 'Lớp học này hiện không mở. Vui lòng liên hệ giáo viên.'
                  : 'Không tìm thấy lớp học với mã này.',
            );
            setRosterLoading(false);
            setLoading(false);
          })
          .catch(() => {
            if (!isCurrent()) return;
            setError('Không tìm thấy lớp học với mã này.');
            setRosterLoading(false);
            setLoading(false);
          });
      });

    return () => {
      cancelled = true;
    };
  }, [classCode, rosterRetry]);

  useEffect(() => {
    if (!classDoc?.curriculumProgramId) {
      setProgram(null);
      return undefined;
    }
    return subscribeCurriculumProgram(
      classDoc.curriculumProgramId,
      (data) => setProgram(data),
      (err) => toast.error(err?.message || 'Không tải được chương trình học.'),
      { full: false },
    );
  }, [classDoc?.curriculumProgramId, toast]);

  const forgetStudent = useCallback((studentId) => {
    setSelectedStudentId((current) => (current === studentId ? null : current));
    if (readSavedStudentId(classCode) === studentId) writeSavedStudentId(classCode, null);
  }, [classCode]);

  const canonicalCode = classDoc?.classCode || '';

  useEffect(() => {
    if (!canonicalCode || !selectedStudentId) {
      setWorkspace(IDLE_WORKSPACE);
      return undefined;
    }
    const studentId = selectedStudentId;
    let cancelled = false;
    let timer = 0;
    let failures = 0;
    let retryAfter = 0;
    let inflight = false;
    let lastSuccessAt = 0;
    let awaiting = false;
    setWorkspace({ status: 'loading', studentId, data: null, error: '' });

    const schedule = () => {
      window.clearTimeout(timer);
      if (cancelled || document.visibilityState === 'hidden') return;
      timer = window.setTimeout(run, nextRefreshDelay({
        awaitingReview: awaiting,
        failures,
        retryAfterSeconds: retryAfter,
      }));
    };

    async function run({ force = false } = {}) {
      if (cancelled || inflight) return;
      if (!force && document.visibilityState === 'hidden') return;
      inflight = true;
      const seq = workspaceSeq.current + 1;
      workspaceSeq.current = seq;
      try {
        const payload = await fetchStudentWorkspace(canonicalCode, studentId);
        if (cancelled || seq !== workspaceSeq.current) return;
        const classMismatch = payload?.class?.classCode && payload.class.classCode !== canonicalCode;
        if (payload?.student?.id !== studentId || classMismatch) {
          throw Object.assign(new Error('Phản hồi không khớp lớp hoặc học sinh.'), { code: 'SCOPE_MISMATCH' });
        }
        failures = 0;
        retryAfter = 0;
        lastSuccessAt = Date.now();
        awaiting = isProjectNameAwaitingReview(payload.student);
        if (payload.class) setClassDoc(payload.class);
        setWorkspace({ status: 'ready', studentId, data: payload.student, error: '' });
      } catch (err) {
        if (cancelled || seq !== workspaceSeq.current) return;
        if (err.code === 'STUDENT_NOT_FOUND') {
          toastRef.current.error('Tên này không còn trong danh sách lớp. Hãy chọn lại tên.');
          forgetStudent(studentId);
          setRosterRetry((attempt) => attempt + 1);
          return;
        }
        if (err.code === 'CLASS_CLOSED' || err.code === 'CLASS_NOT_FOUND') {
          setError(err.message || 'Lớp học này hiện không mở.');
          return;
        }
        failures += 1;
        retryAfter = err.retryAfter || 0;
        const message = err.message || 'Không tải được thông tin học tập.';
        setWorkspace((prev) => (prev.studentId === studentId && prev.data
          ? { ...prev, error: message }
          : { status: 'error', studentId, data: null, error: message }));
      } finally {
        inflight = false;
        if (!cancelled) schedule();
      }
    }

    const onVisibility = () => {
      if (document.visibilityState !== 'visible') {
        window.clearTimeout(timer);
        return;
      }
      if (Date.now() - lastSuccessAt >= REFRESH_MIN_GAP_MS) run();
      else schedule();
    };

    refreshRef.current = () => {
      failures = 0;
      retryAfter = 0;
      run({ force: true });
    };
    document.addEventListener('visibilitychange', onVisibility);
    run({ force: true });
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      refreshRef.current = () => {};
    };
  }, [canonicalCode, selectedStudentId, forgetStudent]);

  useEffect(() => {
    if (!FEATURE_KNOWLEDGE_FEEDBACK_ENABLED || !selectedStudentId || !classDoc?.classCode) {
      setSubmittedLessonIds([]);
      return undefined;
    }
    let cancelled = false;
    getStudentFeedbackLessonIds(classDoc.classCode, selectedStudentId)
      .then((lessonIds) => {
        if (!cancelled) setSubmittedLessonIds(lessonIds);
      })
      .catch((err) => {
        if (!cancelled) toast.error(err?.message || 'Không tải được phản hồi.');
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStudentId, classDoc?.classCode, toast]);

  useEffect(() => {
    if (!selectedStudentId || rosterLoading || rosterError || !classDoc) return;
    if (!students.some((item) => item.id === selectedStudentId)) forgetStudent(selectedStudentId);
  }, [students, selectedStudentId, rosterLoading, rosterError, classDoc, forgetStudent]);

  const selectedStudent = useMemo(() => {
    if (!selectedStudentId || !classDoc) return null;
    const row = students.find((item) => item.id === selectedStudentId);
    if (!row) return null;
    const data = workspace.studentId === selectedStudentId ? workspace.data : null;
    return { ...(data || {}), id: row.id, fullName: row.fullName, classCode: classDoc.classCode };
  }, [selectedStudentId, students, classDoc, workspace]);

  const selectStudent = useCallback((student) => {
    if (!student?.id) return;
    writeSavedStudentId(classCode, student.id);
    setSelectedStudentId(student.id);
  }, [classCode]);

  const clearSelection = useCallback(() => {
    writeSavedStudentId(classCode, null);
    setSelectedStudentId(null);
  }, [classCode]);

  const refreshWorkspace = useCallback(() => refreshRef.current(), []);

  return {
    loading,
    classDoc,
    students,
    rosterLoading,
    rosterError,
    setRosterRetry,
    program,
    error,
    selectedStudentId,
    selectedStudent,
    selectStudent,
    clearSelection,
    workspaceStatus: workspace.studentId === selectedStudentId ? workspace.status : 'idle',
    workspaceError: workspace.studentId === selectedStudentId ? workspace.error : '',
    refreshWorkspace,
    submittedLessonIds,
    setSubmittedLessonIds,
    setLocationSearch,
  };
}
