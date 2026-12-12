import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '../../../ui/components/Toast.jsx';
import { listActiveStudentsByClass } from '../../../services/students.service.js';
import {
  fetchMinigameAttendance,
  saveMinigameAttendance,
  subscribeMinigameAttendance,
} from '../../../services/minigameAttendance.service.js';
import { getErrorMessage } from '../../../lib/firestore.js';
import {
  filterPresentStudents,
  loadPresentStudentIds,
  normalizePresentIds,
  savePresentStudentIds,
} from '../../../lib/minigameAttendance.js';

const EMPTY_PRESENT_IDS = new Set();

export function useMiniGameAttendance(selectedClass) {
  const toast = useToast();
  const [students, setStudents] = useState([]);
  const [presentStudentIds, setPresentStudentIds] = useState(() => new Set());
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [rosterClassCode, setRosterClassCode] = useState('');
  const rosterGeneration = useRef(0);

  useEffect(() => {
    const generation = rosterGeneration.current + 1;
    rosterGeneration.current = generation;
    if (!selectedClass) {
      setStudents([]);
      setPresentStudentIds(new Set());
      setRosterClassCode('');
      setLoadingStudents(false);
      return undefined;
    }

    setStudents([]);
    setPresentStudentIds(new Set());
    setRosterClassCode('');
    setLoadingStudents(true);
    setLoadError('');

    listActiveStudentsByClass(selectedClass)
      .then(async (list) => {
        if (rosterGeneration.current !== generation) return;
        let server = null;
        try {
          server = await fetchMinigameAttendance(selectedClass);
        } catch (error) {
          if (rosterGeneration.current !== generation) return;
          setStudents(list);
          setRosterClassCode(selectedClass);
          setLoadError(getErrorMessage(error));
          setLoadingStudents(false);
          return;
        }
        if (rosterGeneration.current !== generation) return;
        const allIds = list.map((s) => s.id);
        const ids = server
          ? normalizePresentIds(allIds, server.presentStudentIds)
          : loadPresentStudentIds(selectedClass, allIds);
        setStudents(list);
        setRosterClassCode(selectedClass);
        setPresentStudentIds(ids);
        savePresentStudentIds(selectedClass, ids);
        setLoadingStudents(false);
      })
      .catch((error) => {
        if (rosterGeneration.current !== generation) return;
        setLoadError(getErrorMessage(error));
        setStudents([]);
        setRosterClassCode('');
        setPresentStudentIds(new Set());
        setLoadingStudents(false);
      });

    return () => {
      rosterGeneration.current += 1;
    };
  }, [selectedClass]);

  useEffect(() => {
    if (!selectedClass || rosterClassCode !== selectedClass || !students.length) return undefined;
    const classCode = selectedClass;
    const generation = rosterGeneration.current;
    const allIds = students.map((s) => s.id);
    return subscribeMinigameAttendance(
      classCode,
      (data) => {
        if (rosterGeneration.current !== generation || !data) return;
        const ids = normalizePresentIds(allIds, data.presentStudentIds);
        setPresentStudentIds(ids);
        savePresentStudentIds(classCode, ids);
      },
      (error) => {
        if (rosterGeneration.current !== generation) return;
        setLoadError(getErrorMessage(error));
      },
    );
  }, [selectedClass, rosterClassCode, students]);

  const handlePresentChange = useCallback(
    (nextIds) => {
      setPresentStudentIds(nextIds);
      if (selectedClass) {
        savePresentStudentIds(selectedClass, nextIds);
        saveMinigameAttendance(selectedClass, nextIds).catch((error) => {
          toast.error(getErrorMessage(error));
        });
      }
    },
    [selectedClass, toast],
  );

  const rosterReady = Boolean(selectedClass) && rosterClassCode === selectedClass;
  const rosterStudents = useMemo(
    () => (rosterReady ? students : []),
    [rosterReady, students],
  );
  const rosterPresentIds = rosterReady ? presentStudentIds : EMPTY_PRESENT_IDS;
  const presentStudents = useMemo(
    () => filterPresentStudents(rosterStudents, rosterPresentIds),
    [rosterStudents, rosterPresentIds],
  );

  return {
    rosterStudents,
    rosterPresentIds,
    presentStudents,
    handlePresentChange,
    loadingStudents,
    loadError,
  };
}
