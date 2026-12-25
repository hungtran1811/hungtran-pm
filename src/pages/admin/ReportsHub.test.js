// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const panelProps = vi.hoisted(() => ({ current: null }));

vi.mock('../../ui/components/adminShellChrome.jsx', () => ({
  useAdminPageChrome: () => {},
}));

vi.mock('./Reports.jsx', () => ({
  ReportsPanel: (props) => {
    panelProps.current = props;
    return null;
  },
}));

const { ReportsHubPage } = await import('./ReportsHub.jsx');
const { progressReportsPath } = await import('../../lib/reportsUrl.js');

let container;
let root;
let currentLocation;

function LocationProbe() {
  currentLocation = useLocation();
  return null;
}

function LegacyFeedbackRoute() {
  const { search } = useLocation();
  return createElement(Navigate, { to: progressReportsPath(search), replace: true });
}

async function renderAt(entry) {
  await act(async () => {
    root.render(
      createElement(
        MemoryRouter,
        { initialEntries: [entry] },
        createElement(LocationProbe),
        createElement(
          Routes,
          null,
          createElement(Route, { path: '/admin/reports', element: createElement(ReportsHubPage) }),
          createElement(Route, { path: '/admin/feedback', element: createElement(LegacyFeedbackRoute) }),
        ),
      ),
    );
  });
}

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  panelProps.current = null;
  currentLocation = null;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

describe('ReportsHubPage legacy tab handling', () => {
  it('normalizes ?tab=feedback to ?tab=progress and keeps the class filter', async () => {
    await renderAt('/admin/reports?tab=feedback&class=WEB1');

    const params = new URLSearchParams(currentLocation.search);
    expect(currentLocation.pathname).toBe('/admin/reports');
    expect(params.getAll('tab')).toEqual(['progress']);
    expect(params.get('class')).toBe('WEB1');
    expect(panelProps.current.selectedClass).toBe('WEB1');
    expect(Object.keys(panelProps.current)).not.toContain('tab');
  });

  it('leaves a progress URL untouched', async () => {
    await renderAt('/admin/reports?tab=progress&class=WEB1');

    expect(currentLocation.search).toBe('?tab=progress&class=WEB1');
  });

  it('redirects /admin/feedback to the progress reports tab', async () => {
    await renderAt('/admin/feedback?class=WEB1');

    const params = new URLSearchParams(currentLocation.search);
    expect(currentLocation.pathname).toBe('/admin/reports');
    expect(params.getAll('tab')).toEqual(['progress']);
    expect(params.get('class')).toBe('WEB1');
  });
});
