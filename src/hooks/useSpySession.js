import { useEffect, useMemo, useRef, useState } from 'react';
import {
  getActiveParticipants,
  getCurrentSpeaker,
  getSpySessionResults,
  subscribeSpyParticipants,
  subscribeSpyParticipantsByIds,
  subscribeCrewTaskProgress,
  subscribeSpySession,
  subscribeSpyVotes,
  syncSpyClassPointer,
  tallySpyVotes,
} from '../services/spy.service.js';

export function useSpySession(
  sessionId,
  {
    syncClassPointer = true,
    loadReveal = true,
    watchStudentIds = null,
    onParticipantsError,
  } = {},
) {
  const [session, setSession] = useState(null);
  const [participants, setParticipants] = useState([]);
  const [votes, setVotes] = useState([]);
  const [taskProgress, setTaskProgress] = useState([]);
  const [revealData, setRevealData] = useState(null);
  const [loading, setLoading] = useState(Boolean(sessionId));

  const watchIdsKey = Array.isArray(watchStudentIds)
    ? [...watchStudentIds].filter(Boolean).sort().join('|')
    : '';

  useEffect(() => {
    if (!sessionId) {
      setSession(null);
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    const unsubscribe = subscribeSpySession(
      sessionId,
      (data) => {
        if (!active) return;
        setSession(data);
        setLoading(false);
      },
      () => {
        if (active) setLoading(false);
      },
    );
    return () => {
      active = false;
      unsubscribe();
    };
  }, [sessionId]);

  const onParticipantsErrorRef = useRef(onParticipantsError);
  onParticipantsErrorRef.current = onParticipantsError;

  const presentIdsKey = useMemo(() => {
    const ids = Array.isArray(session?.presentStudentIds) ? session.presentStudentIds : [];
    return ids.filter(Boolean).sort().join('|');
  }, [session?.presentStudentIds]);
  const sessionReady = session != null;

  useEffect(() => {
    if (!sessionId) {
      setParticipants([]);
      return undefined;
    }

    let active = true;
    const handleError = (err) => {
      if (active) onParticipantsErrorRef.current?.(err);
    };
    const handleData = (rows) => {
      if (active) setParticipants(rows);
    };

    const idsFromProp = watchIdsKey ? watchIdsKey.split('|').filter(Boolean) : null;
    const idsFromSession = presentIdsKey ? presentIdsKey.split('|').filter(Boolean) : [];
    const ids = idsFromProp?.length ? idsFromProp : idsFromSession;

    if (ids.length) {
      const unsubscribe = subscribeSpyParticipantsByIds(sessionId, ids, handleData, handleError);
      return () => {
        active = false;
        unsubscribe();
      };
    }

    if (!sessionReady) {
      return () => {
        active = false;
      };
    }

    const unsubscribe = subscribeSpyParticipants(sessionId, handleData, handleError);
    return () => {
      active = false;
      unsubscribe();
    };
  }, [sessionId, watchIdsKey, presentIdsKey, sessionReady]);

  useEffect(() => {
    if (!sessionId) {
      setVotes([]);
      return undefined;
    }
    return subscribeSpyVotes(sessionId, setVotes, () => {});
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) {
      setTaskProgress([]);
      return undefined;
    }
    if (session?.mode !== 'crew') {
      setTaskProgress([]);
      return undefined;
    }
    return subscribeCrewTaskProgress(sessionId, setTaskProgress, () => {});
  }, [sessionId, session?.mode]);

  useEffect(() => {
    if (!syncClassPointer || !sessionId || !session?.status) return;
    syncSpyClassPointer(sessionId).catch(() => {});
  }, [sessionId, session?.status, syncClassPointer]);

  useEffect(() => {
    if (!loadReveal || session?.status !== 'reveal' || !sessionId) {
      setRevealData(null);
      return;
    }
    getSpySessionResults(sessionId).then(setRevealData).catch(() => {});
  }, [session?.status, sessionId, loadReveal]);

  const speakerId = getCurrentSpeaker(session);
  const speakerName = participants.find((p) => p.id === speakerId)?.studentName || '';
  const tally = useMemo(() => {
    const { tally: rows, topCandidates: tops, topCount } = tallySpyVotes(
      votes,
      participants,
      session?.eliminatedIds,
    );
    return { rows, topCandidates: tops, topCount };
  }, [votes, participants, session?.eliminatedIds]);
  const activeParticipants = useMemo(
    () => getActiveParticipants(participants, session?.eliminatedIds),
    [participants, session?.eliminatedIds],
  );
  const spyNames = useMemo(() => {
    if (session?.status === 'reveal' && revealData?.spies) {
      return revealData.spies.map((p) => p.studentName);
    }
    return [];
  }, [session?.status, revealData]);

  return {
    session,
    participants,
    votes,
    taskProgress,
    revealData,
    tally: tally.rows,
    topCandidates: tally.topCandidates,
    topCount: tally.topCount,
    activeParticipants,
    speakerId,
    speakerName,
    spyNames,
    loading,
  };
}
