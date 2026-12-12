import { useEffect, useState } from 'react';
import {
  FEATURE_CODING_SHOWDOWN_ENABLED,
  FEATURE_SPY_GAME_ENABLED,
} from '../../../config/features.js';

export function useStudentGameEntry({
  classCode,
  classDoc,
  selectedStudent,
  searchParams,
  setSearchParams,
  toast,
  initialShowdown,
  initialSpy,
}) {
  const showdownParam = searchParams.get('showdown');
  const spyParam = searchParams.get('spy');
  const [activeShowdown, setActiveShowdown] = useState(null);
  const [showdownSessionId, setShowdownSessionId] = useState(() => initialShowdown || null);
  const [activeSpy, setActiveSpy] = useState(null);
  const [spySessionId, setSpySessionId] = useState(() => initialSpy || null);

  useEffect(() => {
    if (!FEATURE_CODING_SHOWDOWN_ENABLED || !showdownParam || !classCode) return undefined;
    let cancelled = false;
    import('../../../services/showdown.service.js').then(({ fetchShowdownSession }) => {
      fetchShowdownSession(showdownParam).then((session) => {
        if (cancelled) return;
        if (!session) {
          toast.error('Không tìm thấy phòng thi.');
          setShowdownSessionId(null);
          const next = new URLSearchParams(searchParams);
          next.delete('showdown');
          setSearchParams(next, { replace: true });
          return;
        }
        if (session.classCode !== classCode) {
          toast.error('Phòng thi không thuộc lớp học này.');
          setShowdownSessionId(null);
          const next = new URLSearchParams(searchParams);
          next.delete('showdown');
          setSearchParams(next, { replace: true });
          return;
        }
        setShowdownSessionId(showdownParam);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [showdownParam, classCode, toast, searchParams, setSearchParams]);

  const activeShowdownPointer = classDoc?.activeShowdownSessionId || null;
  useEffect(() => {
    if (!FEATURE_CODING_SHOWDOWN_ENABLED || !activeShowdownPointer) {
      setActiveShowdown(null);
      return undefined;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    import('../../../services/showdown.service.js').then(({ subscribeShowdownSession }) => {
      if (cancelled) return;
      unsubscribe = subscribeShowdownSession(
        activeShowdownPointer,
        (data) => setActiveShowdown(data),
        (err) => {
          console.error('[showdown] active session subscription failed:', err);
          setActiveShowdown(null);
        },
      );
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeShowdownPointer]);

  useEffect(() => {
    if (!FEATURE_SPY_GAME_ENABLED || !spyParam || !classCode) return undefined;
    let cancelled = false;
    const clearSpyParam = () => {
      setSpySessionId(null);
      const next = new URLSearchParams(searchParams);
      next.delete('spy');
      setSearchParams(next, { replace: true });
    };
    import('../../../services/spy.service.js').then(({ fetchSpySession }) => {
      fetchSpySession(spyParam).then((session) => {
        if (cancelled) return;
        if (!session) {
          toast.error('Không tìm thấy phòng chơi.');
          clearSpyParam();
          return;
        }
        if (session.classCode !== classCode) {
          toast.error('Phòng chơi không thuộc lớp học này.');
          clearSpyParam();
          return;
        }
        if (
          selectedStudent?.id &&
          Array.isArray(session.presentStudentIds) &&
          !session.presentStudentIds.includes(selectedStudent.id)
        ) {
          toast.error('Bạn không có mặt buổi này — không thể tham gia.');
          clearSpyParam();
          return;
        }
        setSpySessionId(spyParam);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [spyParam, classCode, selectedStudent?.id, toast, searchParams, setSearchParams]);

  const activeSpyPointer = classDoc?.activeSpySessionId || null;
  useEffect(() => {
    if (!FEATURE_SPY_GAME_ENABLED || !activeSpyPointer) {
      setActiveSpy(null);
      return undefined;
    }
    let cancelled = false;
    let unsubscribe = () => {};
    import('../../../services/spy.service.js').then(({ subscribeSpySession }) => {
      if (cancelled) return;
      unsubscribe = subscribeSpySession(
        activeSpyPointer,
        (data) => setActiveSpy(data),
        () => setActiveSpy(null),
      );
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [activeSpyPointer]);

  const enterSpy = (sessionId) => {
    if (activeSpy?.classCode && activeSpy.classCode !== classCode) {
      toast.error('Phòng chơi không thuộc lớp học này.');
      return;
    }
    if (
      selectedStudent?.id &&
      Array.isArray(activeSpy?.presentStudentIds) &&
      !activeSpy.presentStudentIds.includes(selectedStudent.id)
    ) {
      toast.error('Bạn không có mặt buổi này — không thể tham gia.');
      return;
    }
    setSpySessionId(sessionId);
    const next = new URLSearchParams(searchParams);
    next.set('spy', sessionId);
    setSearchParams(next, { replace: true });
  };

  const exitSpy = () => {
    setSpySessionId(null);
    const next = new URLSearchParams(searchParams);
    next.delete('spy');
    setSearchParams(next, { replace: true });
  };

  const enterShowdown = (sessionId) => {
    if (activeShowdown?.classCode && activeShowdown.classCode !== classCode) {
      toast.error('Phòng thi không thuộc lớp học này.');
      return;
    }
    setShowdownSessionId(sessionId);
    const next = new URLSearchParams(searchParams);
    next.set('showdown', sessionId);
    setSearchParams(next, { replace: true });
  };

  const exitShowdown = () => {
    setShowdownSessionId(null);
    const next = new URLSearchParams(searchParams);
    next.delete('showdown');
    setSearchParams(next, { replace: true });
  };

  return {
    activeShowdown,
    showdownSessionId,
    activeSpy,
    spySessionId,
    enterSpy,
    exitSpy,
    enterShowdown,
    exitShowdown,
  };
}
