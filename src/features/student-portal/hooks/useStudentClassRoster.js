import { useEffect, useRef, useState } from 'react';
import { subscribeCurriculumProgram } from '../../../services/curriculum.service.js';
import { getErrorMessage } from '../../../lib/firestore.js';
import { fetchClassContext, fetchClassRoster, resolveClassCode } from '../../../services/studentGate.service.js';
import { useToast } from '../../../ui/components/Toast.jsx';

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
  const locationSearchRef = useRef('');
  const requestEpoch = useRef(0);
  const toastRef = useRef(toast);
  toastRef.current = toast;

  const setLocationSearch = (search) => {
    locationSearchRef.current = search;
  };

  useEffect(() => {
    if (!classCode) return undefined;
    const epoch = requestEpoch.current + 1;
    requestEpoch.current = epoch;
    let cancelled = false;
    const isCurrent = () => !cancelled && requestEpoch.current === epoch;
    setLoading(true);
    setError('');
    setStudents([]);
    setSelectedStudent(null);
    setRosterError('');
    setRosterLoading(true);
    setClassDoc(null);

    const loadRoster = (canonicalCode) => fetchClassRoster(canonicalCode)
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
    if (!classDoc?.curriculumProgramId) {
      setProgram(null);
      return undefined;
    }
    return subscribeCurriculumProgram(
      classDoc.curriculumProgramId,
      (data) => setProgram(data),
      (err) => toastRef.current.error(getErrorMessage(err)),
      { full: false },
    );
  }, [classDoc?.curriculumProgramId]);

  useEffect(() => {
    if (!selectedStudentId) {
      setSelectedStudent(null);
      return;
    }
    const saved = students.find((student) => student.id === selectedStudentId);
    if (saved) {
      setSelectedStudent({ ...saved, classCode: classDoc?.classCode || classCode });
    } else if (!rosterLoading && !rosterError) {
      setSelectedStudentId(null);
      setSelectedStudent(null);
      try {
        localStorage.removeItem(studentStorageKey(classCode));
      } catch {
        // ignore storage failures
      }
    }
  }, [students, selectedStudentId, rosterLoading, rosterError, classDoc?.classCode, classCode]);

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
    setLocationSearch,
  };
}
