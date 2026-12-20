import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppShell } from '../../ui/components/AppShell.jsx';
import { ALL_CLASSES_VALUE } from '../../lib/classFilterScope.js';
import { FEATURE_DRIVE_SUBMISSION_ENABLED } from '../../config/features.js';
import { hasStaleReportsTab, REPORTS_TAB, toProgressReportsParams } from '../../lib/reportsUrl.js';
import { ReportsPanel } from './Reports.jsx';

function readClassFromParams(params) {
  const value = params.get('class') || '';
  if (value === ALL_CLASSES_VALUE) return ALL_CLASSES_VALUE;
  return value;
}

function readCompletionFilter(params) {
  const value = params.get('filter');
  return value === 'missing' || value === 'done' ? value : 'all';
}

export function ReportsHubPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [selectedClass, setSelectedClass] = useState(() => readClassFromParams(searchParams));
  const [showArchived, setShowArchived] = useState(() => searchParams.get('archived') === '1');
  const [completionFilter, setCompletionFilter] = useState(() => readCompletionFilter(searchParams));
  const selectedClassRef = useRef(selectedClass);
  selectedClassRef.current = selectedClass;

  const syncFiltersToUrl = useCallback(
    (classCode, archived, filter, { clearLesson = false } = {}) => {
      setSearchParams(() => {
        const next = new URLSearchParams(window.location.search);
        const lesson = next.get('lesson') || '';
        const query = next.get('q') || '';
        if (classCode) next.set('class', classCode);
        else next.delete('class');
        if (archived) next.set('archived', '1');
        else next.delete('archived');
        if (filter === 'missing' || filter === 'done') next.set('filter', filter);
        else if (filter === 'all') next.delete('filter');
        if (clearLesson) next.delete('lesson');
        else if (lesson) next.set('lesson', lesson);
        if (query) next.set('q', query);
        else next.delete('q');
        next.set('tab', REPORTS_TAB);
        return next;
      }, { replace: true });
    },
    [setSearchParams],
  );

  useEffect(() => {
    if (!hasStaleReportsTab(searchParams)) return;
    setSearchParams((prev) => toProgressReportsParams(prev), { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    const classFromUrl = readClassFromParams(searchParams);
    const archivedFromUrl = searchParams.get('archived') === '1';
    const filterFromUrl = readCompletionFilter(searchParams);
    setSelectedClass((prev) => (prev === classFromUrl ? prev : classFromUrl));
    setShowArchived((prev) => (prev === archivedFromUrl ? prev : archivedFromUrl));
    setCompletionFilter((prev) => (prev === filterFromUrl ? prev : filterFromUrl));
  }, [searchParams]);

  const handleClassChange = useCallback(
    (code) => {
      if (code === selectedClassRef.current) return;
      setSelectedClass(code);
      syncFiltersToUrl(code, showArchived, completionFilter, { clearLesson: true });
    },
    [completionFilter, showArchived, syncFiltersToUrl],
  );

  const handleArchivedChange = (checked) => {
    setShowArchived(checked);
    const nextClass = checked ? '' : selectedClass;
    if (checked) setSelectedClass('');
    syncFiltersToUrl(nextClass, checked, completionFilter, { clearLesson: !nextClass });
  };

  const handleCompletionFilterChange = useCallback(
    (value) => {
      setCompletionFilter(value);
      syncFiltersToUrl(selectedClass, showArchived, value);
    },
    [selectedClass, showArchived, syncFiltersToUrl],
  );

  return (
    <AppShell title={FEATURE_DRIVE_SUBMISSION_ENABLED ? 'Báo cáo & nộp bài' : 'Báo cáo học sinh'}>
      <div className="space-y-6">
        <ReportsPanel
          selectedClass={selectedClass}
          onSelectedClassChange={handleClassChange}
          showArchived={showArchived}
          onShowArchivedChange={handleArchivedChange}
          completionFilter={completionFilter}
          onCompletionFilterChange={handleCompletionFilterChange}
        />
      </div>
    </AppShell>
  );
}
