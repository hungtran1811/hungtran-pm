export const REPORTS_TAB = 'progress';

export function hasStaleReportsTab(params) {
  const tab = params.get('tab');
  return tab !== null && tab !== REPORTS_TAB;
}

export function toProgressReportsParams(search) {
  const params = new URLSearchParams(search);
  params.set('tab', REPORTS_TAB);
  return params;
}

export function progressReportsPath(search = '') {
  return `/admin/reports?${toProgressReportsParams(search).toString()}`;
}
