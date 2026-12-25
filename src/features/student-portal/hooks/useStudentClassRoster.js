import { useEffect, useRef, useState } from 'react';
import { subscribeCurriculumProgram } from '../../../services/curriculum.service.js';
import { getErrorMessage } from '../../../lib/firestore.js';
import { fetchClassContext, fetchClassRoster, fetchStudentWorkspace, resolveClassCode } from '../../../services/studentGate.service.js';
import { pickWorkspaceDto } from '../../../lib/studentPortalDto.js';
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
  const [workspaceStatus, setWorkspaceStatus] = useState('idle');
  const [workspaceError, setWorkspaceError] = useState('');
  const [workspaceRetry, setWorkspaceRetry] = useState(0);
  const locationSearchRef = useRef('');
  const requestEpoch = useRef(0);
  const workspaceEpoch = useRef(0);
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

    let rosterCode = classCode;
    const loadRoster = (canonicalCode) => {
      rosterCode = canonicalCode;
      return fetchClassRoster(canonicalCode)
        .then((payload) => {
          if (!isCurrent() || rosterCode !== canonicalCode) return;
          setStudents(Array.isArray(payload.students) ? payload.students : []);
          setRosterError('');
          setRosterLoading(false);
        })
        .catch((rosterFailure) => {
          if (!isCurrent() || rosterCode !== canonicalCode) return;
          setRosterError(rosterFailure.message || 'Không tải được danh sách học sinh.');
          setRosterLoading(false);
        });
    };

    const rosterReady = loadRoster(classCode);

    fetchClassContext(classCode)
      .then(async (payload) => {
        if (!isCurrent()) return;
        setClassDoc(payload.class);
        setLoading(false);
        const canonicalCode = payload.class?.classCode || classCode;
        if (canonicalCode !== classCode) {
          setRosterLoading(true);
          setRosterError('');
          await loadRoster(canonicalCode);
          return;
        }
        await rosterReady;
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
      setWorkspaceStatus('idle');
      setWorkspaceError('');
      return undefined;
    }
    const saved = students.find((student) => student.id === selectedStudentId);
    if (!saved) {
      if (!rosterLoading && !rosterError) {
        setSelectedStudentId(null);
        setSelectedStudent(null);
        try {
          localStorage.removeItem(studentStorageKey(classCode));
        } catch {
          // ignore storage failures
        }
      }
      return undefined;
    }

    const canonicalCode = classDoc?.classCode || classCode;
    const epoch = workspaceEpoch.current + 1;
    workspaceEpoch.current = epoch;
    let cancelled = false;
    setSelectedStudent({ ...saved, classCode: canonicalCode });
    setWorkspaceStatus('loading');
    setWorkspaceError('');

    fetchStudentWorkspace(canonicalCode, saved.id)
      .then((payload) => {
        if (cancelled || workspaceEpoch.current !== epoch) return;
        const workspace = pickWorkspaceDto(payload?.student || {});
        if (workspace.id && workspace.id !== saved.id) {
          setWorkspaceStatus('error');
          setWorkspaceError('Phản hồi không khớp học sinh.');
          return;
        }
        setSelectedStudent({ ...saved, ...workspace, id: saved.id, fullName: workspace.fullName || saved.fullName, classCode: canonicalCode });
        setWorkspaceStatus('ready');
      })
      .catch((workspaceFailure) => {
        if (cancelled || workspaceEpoch.current !== epoch) return;
        setWorkspaceStatus('error');
        setWorkspaceError(workspaceFailure.message || 'Không tải được thông tin học tập.');
      });

    return () => {
      cancelled = true;
    };
  }, [students, selectedStudentId, rosterLoading, rosterError, classDoc?.classCode, classCode, workspaceRetry]);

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
    workspaceReady: workspaceStatus === 'ready',
    workspaceError,
    refreshWorkspace: () => setWorkspaceRetry((attempt) => attempt + 1),
  };
}
