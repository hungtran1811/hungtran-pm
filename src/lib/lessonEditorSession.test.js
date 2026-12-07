import { describe, expect, it } from 'vitest';
import { canSaveLessons, programSwitchAction } from './lessonEditorSession.js';

describe('lesson editor session', () => {
  it('does not save while the selected program is still loading', () => {
    expect(canSaveLessons({
      loadedProgramId: 'A',
      selectedProgramId: 'B',
      loading: true,
    })).toBe(false);
    expect(canSaveLessons({
      loadedProgramId: 'A',
      selectedProgramId: 'A',
      loading: false,
    })).toBe(true);
  });

  it('asks before leaving unsaved lessons and blocks a switch while loading', () => {
    expect(programSwitchAction({
      dirty: true,
      nextId: 'B',
      currentId: 'A',
    })).toBe('confirm');
    expect(programSwitchAction({
      dirty: true,
      loading: true,
      nextId: 'B',
      currentId: 'A',
    })).toBe('block');
    expect(programSwitchAction({
      dirty: false,
      nextId: 'B',
      currentId: 'A',
    })).toBe('apply');
  });
});
