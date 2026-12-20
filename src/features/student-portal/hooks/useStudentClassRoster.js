import { useEffect, useMemo, useRef, useState } from 'react';
import { subscribeClass } from '../../../services/classes.service.js';
import { subscribeCurriculumProgram } from '../../../services/curriculum.service.js';
import { getStudentFeedbackLessonIds } from '../../../services/knowledgeReports.service.js';
import {
  fetchClassContext,
  fetchClassRoster,
  fetchStudentWorkspace,
  resolveClassCode,
} from '../../../services/studentGate.service.js';
import { useToast } from '../../../ui/components/Toast.jsx';
import { FEATURE_KNOWLEDGE_FEEDBACK_ENABLED } from '../../../config/features.js';
import { pickWorkspaceDto } from '../../../lib/studentPortalDto.js';

const REFRESH_MS = 30_000;
const NO_GAME_POINTERS = { activeSpySessionId: null, activeShowdownSessionId: null };

/** Class-level session ids only; the rest of the live class document is not kept. */
export function pickGamePointers(cls) {
  return {
    activeSpySessionId: typeof cls?.activeSpySessionId === 'string' ? cls.activeSpySessionId : null,
    activeShowdownSessionId: typeof cls?.activeShowdownSessionId === 'string' ? cls.activeShowdownSessionId : null,
  };
}

export function studentStorageKey(classCode) {
  return `student:${classCode}`;
}

export function useStudentClassRoster({ classCode, navigate }) {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [classContext, setClassContext] = useState(null);
  const [gamePointers, setGamePointers] = useState(NO_GAME_POINTERS);
  const classDoc = useMemo(
    () => (classContext ? { ...classContext, ...gamePointers } : null),
    [classContext, gamePointers],
  );
  const [students, setStudents] = useState([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState('');
  const [rosterRetry, setRosterRetry] = useState(0);
  const [program, setProgram] = useState(null);
  const [error, setError] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [submittedLessonIds, setSubmittedLessonIds] = useState([]);
  const locationSearchRef = useRef('');
  const requestEpoch = useRef(0);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const setLocationSearch = (search) => {
    locationSearchRef.current = search;
  };

  useEffect(() => {
    try {
      setSelectedStudentId(localStorage.getItem(studentStorageKey(classCode)) || null);
    } catch {
      setSelectedStudentId(null);
    }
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
    setClassContext(null);
    setSelectedStudent(null);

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
        setClassContext(payload.class);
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
              navigate(`/c/${encodeURIComponent(result.canonicalClassCode)}${locationSearchRef.current}`, { replace: true });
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
  }, [classCode, navigate, rosterRetry]);

  useEffect(() => {
    if (!classDoc?.classCode) return undefined;
    const tick = () => {
      if (document.visibilityState === 'hidden') return;
      fetchClassContext(classDoc.classCode)
        .then((payload) => {
          if (payload.class?.classCode === classDoc.classCode) setClassContext(payload.class);
        })
        .catch(() => {});
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(tick, REFRESH_MS);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [classDoc?.classCode]);

  useEffect(() => {
    const liveClassCode = classDoc?.classCode;
    setGamePointers(NO_GAME_POINTERS);
    if (!liveClassCode) return undefined;
    return subscribeClass(
      liveClassCode,
      (cls) => setGamePointers(pickGamePointers(cls)),
      () => setGamePointers(NO_GAME_POINTERS),
    );
  }, [classDoc?.classCode]);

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

  useEffect(() => {
    if (!selectedStudentId || !classDoc?.classCode) return undefined;
    let cancelled = false;
    const load = () => {
      if (document.visibilityState === 'hidden') return;
      fetchStudentWorkspace(classDoc.classCode, selectedStudentId)
        .then((payload) => {
          if (cancelled || !payload.student) return;
          setSelectedStudent((prev) => ({
            ...prev,
            ...pickWorkspaceDto(payload.student),
            id: selectedStudentId,
            classCode: classDoc.classCode,
          }));
        })
        .catch((err) => {
          if (!cancelled) toastRef.current.error(err.message || 'Không tải được thông tin học tập.');
        });
    };
    load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    document.addEventListener('visibilitychange', onVisible);
    const timer = window.setInterval(load, REFRESH_MS);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.clearInterval(timer);
    };
  }, [selectedStudentId, classDoc?.classCode]);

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
    if (!selectedStudentId || rosterLoading || !classDoc) return;
    if (rosterError) return;
    const saved = students.find((item) => item.id === selectedStudentId);
    if (!saved) {
      setSelectedStudentId(null);
      setSelectedStudent(null);
      try {
        localStorage.removeItem(studentStorageKey(classCode));
      } catch {
        // ignore
      }
      return;
    }
    setSelectedStudent((prev) => ({
      ...saved,
      ...prev,
      id: saved.id,
      fullName: saved.fullName,
      classCode: classDoc.classCode,
    }));
  }, [students, selectedStudentId, rosterLoading, rosterError, classDoc, classCode]);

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
    setSelectedStudentId,
    selectedStudent,
    setSelectedStudent,
    submittedLessonIds,
    setSubmittedLessonIds,
    setLocationSearch,
  };
}
