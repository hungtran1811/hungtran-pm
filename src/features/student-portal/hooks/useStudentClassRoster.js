import { useEffect, useRef, useState } from 'react';
import { subscribeClass } from '../../../services/classes.service.js';
import { subscribeActiveStudentsByClass, subscribeStudent } from '../../../services/students.service.js';
import { subscribeCurriculumProgram } from '../../../services/curriculum.service.js';
import { getStudentFeedbackLessonIds } from '../../../services/knowledgeReports.service.js';
import { getErrorMessage } from '../../../lib/firestore.js';
import { resolveClassCode } from '../../../services/studentGate.service.js';
import { useToast } from '../../../ui/components/Toast.jsx';
import { FEATURE_KNOWLEDGE_FEEDBACK_ENABLED } from '../../../config/features.js';

export function studentStorageKey(classCode) {
  return `student:${classCode}`;
}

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
  const [selectedStudentId, setSelectedStudentId] = useState(() => {
    try {
      return localStorage.getItem(studentStorageKey(classCode)) || null;
    } catch {
      return null;
    }
  });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [submittedLessonIds, setSubmittedLessonIds] = useState([]);
  const locationSearchRef = useRef('');
  const rosterEpoch = useRef(0);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const setLocationSearch = (search) => {
    locationSearchRef.current = search;
  };

  useEffect(() => {
    if (!classCode) return undefined;
    const epoch = rosterEpoch.current + 1;
    rosterEpoch.current = epoch;
    setLoading(true);
    setError('');
    setStudents([]);
    setRosterError('');
    setRosterLoading(true);
    setClassDoc(null);

    let cancelled = false;
    const isCurrent = () => !cancelled && rosterEpoch.current === epoch;
    const unsubscribeClass = subscribeClass(
      classCode,
      (cls) => {
        if (!isCurrent()) return;
        if (!cls) {
          resolveClassCode(classCode)
            .then((result) => {
              if (!isCurrent()) return;
              if (result.status === 'resolved' && result.canonicalClassCode !== classCode) {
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
              setClassDoc(null);
              setStudents([]);
              setRosterLoading(false);
              setLoading(false);
            })
            .catch(() => {
              if (!isCurrent()) return;
              setError('Không tìm thấy lớp học với mã này.');
              setClassDoc(null);
              setStudents([]);
              setRosterLoading(false);
              setLoading(false);
            });
          return;
        }
        if (cls.hidden || !['active', 'completed', 'archived'].includes(cls.status)) {
          setError('Lớp học này hiện không mở. Vui lòng liên hệ giáo viên.');
          setClassDoc(null);
          setStudents([]);
          setRosterLoading(false);
          setLoading(false);
          return;
        }
        setClassDoc(cls);
        setLoading(false);
      },
      (err) => {
        if (!isCurrent()) return;
        const msg = getErrorMessage(err);
        setError(
          err?.code === 'permission-denied'
            ? 'Không đọc được lớp này. Kiểm tra mã lớp hoặc nhờ giáo viên mở lớp (trạng thái đang hoạt động).'
            : msg,
        );
        setRosterLoading(false);
        setLoading(false);
      },
    );

    return () => {
      cancelled = true;
      if (rosterEpoch.current === epoch) rosterEpoch.current += 1;
      unsubscribeClass();
    };
  }, [classCode, navigate]);

  useEffect(() => {
    const rosterClassCode = classDoc?.classCode;
    if (!rosterClassCode) return undefined;
    const epoch = rosterEpoch.current;
    let cancelled = false;
    setRosterLoading(true);
    setRosterError('');
    const unsubscribe = subscribeActiveStudentsByClass(
      rosterClassCode,
      (rows) => {
        if (cancelled || rosterEpoch.current !== epoch) return;
        setStudents(rows);
        setRosterError('');
        setRosterLoading(false);
      },
      (err) => {
        if (cancelled || rosterEpoch.current !== epoch) return;
        setRosterError(getErrorMessage(err));
        setRosterLoading(false);
        toastRef.current.error(getErrorMessage(err));
      },
    );
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [classDoc?.classCode, rosterRetry]);

  useEffect(() => {
    if (!classDoc?.curriculumProgramId) {
      setProgram(null);
      return undefined;
    }
    return subscribeCurriculumProgram(
      classDoc.curriculumProgramId,
      (data) => setProgram(data),
      (err) => toast.error(getErrorMessage(err)),
      { full: false },
    );
  }, [classDoc?.curriculumProgramId, toast]);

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
        if (!cancelled) toast.error(getErrorMessage(err));
      });
    return () => {
      cancelled = true;
    };
  }, [selectedStudentId, classDoc?.classCode, toast]);

  useEffect(() => {
    if (!selectedStudentId) {
      setSelectedStudent(null);
      return;
    }
    const saved = students.find((s) => s.id === selectedStudentId);
    if (saved) setSelectedStudent(saved);
  }, [students, selectedStudentId]);

  useEffect(() => {
    if (!selectedStudentId) return undefined;
    const unsubscribe = subscribeStudent(
      selectedStudentId,
      (student) => {
        if (student?.active) setSelectedStudent(student);
      },
      () => {},
    );
    return unsubscribe;
  }, [selectedStudentId]);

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
