// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getProgramLesson } from '../../services/curriculum.service.js';
import { LessonsView } from './LessonsView.jsx';

vi.mock('../../services/students.service.js', () => ({
  recordLessonOpened: vi.fn(async () => {}),
}));

vi.mock('../../services/curriculum.service.js', () => ({
  getProgramLesson: vi.fn(async () => null),
  peekProgramLesson: vi.fn(() => null),
}));

let container;
let root;

const classDoc = {
  classCode: 'WEB-TEST',
  curriculumCurrentSession: 2,
};

const program = {
  id: 'web-basic',
  lessons: [
    {
      id: 'lesson-1',
      sessionNumber: 1,
      title: 'HTML cơ bản',
      content: '<section class="lesson-section"><h2>Nội dung thử nghiệm</h2></section>',
      contentFormat: 'html',
      presentationPreset: 'hungtran-v1',
    },
    {
      id: 'lesson-2',
      sessionNumber: 2,
      title: 'CSS cơ bản',
      content: '<section class="lesson-section"><h2>Buổi hai</h2></section>',
      contentFormat: 'html',
      presentationPreset: 'hungtran-v1',
    },
  ],
};

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  document.body.style.overflow = '';
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  getProgramLesson.mockReset();
  getProgramLesson.mockResolvedValue(null);
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  document.body.style.overflow = '';
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

function findButton(label) {
  return [...container.querySelectorAll('button')].find((button) =>
    button.textContent.includes(label),
  );
}

function renderLessonsView(props = {}) {
  return act(async () => {
    root.render(
      createElement(LessonsView, {
        classDoc,
        program,
        student: { id: 'student-1' },
        autoOpenResume: false,
        ...props,
      }),
    );
  });
}

describe('LessonsView reading workspace', () => {
  it('shows only the taught sessions when reviewing a past course', async () => {
    await renderLessonsView({
      classDoc: { classCode: 'WEB-TEST', curriculumCurrentSession: 1 },
      program: {
        ...program,
        totalSessionCount: 4,
        lessons: [
          ...program.lessons,
          {
            id: 'lesson-3',
            sessionNumber: 3,
            title: 'Buổi 3',
            content: '<section class="lesson-section"><h2>Buổi ba</h2></section>',
            contentFormat: 'html',
            presentationPreset: 'hungtran-v1',
          },
          {
            id: 'lesson-4',
            sessionNumber: 4,
            title: 'Buổi 4',
            content: '<section class="lesson-section"><h2>Buổi bốn</h2></section>',
            contentFormat: 'html',
            presentationPreset: 'hungtran-v1',
          },
        ],
      },
      readOnly: true,
      maxSession: 2,
      autoOpenResume: true,
      hideLessonList: true,
      showBack: false,
      initialLessonIndex: 0,
    });

    expect(container.querySelector('button[aria-label="Buổi 1: HTML cơ bản"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="Buổi 2: CSS cơ bản"]')).not.toBeNull();
    expect(container.querySelector('button[aria-label="Buổi 3: Buổi 3"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Buổi 3 chưa mở"]')).toBeNull();
    expect(container.querySelector('button[aria-label="Buổi 4 chưa mở"]')).toBeNull();
  });

  it('keeps sessions after the current one locked', async () => {
    await renderLessonsView({
      classDoc: { classCode: 'WEB-TEST', curriculumCurrentSession: 2 },
      program: { ...program, totalSessionCount: 4 },
    });
    await act(async () => findButton('HTML cơ bản').click());

    const locked = container.querySelector('button[aria-label="Buổi 3 chưa mở"]');
    expect(locked).not.toBeNull();
    expect(locked.disabled).toBe(true);
    expect(container.querySelector('button[aria-label="Buổi 4 chưa mở"]')?.disabled).toBe(true);
    expect(findButton('Buổi 3')).toBeUndefined();
  });

  it('keeps lesson content mounted while focus mode opens and restores focus on exit', async () => {
    const onActiveSessionChange = vi.fn();
    await renderLessonsView({ onActiveSessionChange });

    await act(async () => findButton('HTML cơ bản').click());

    expect(onActiveSessionChange).toHaveBeenLastCalledWith(1);
    expect(container.querySelector('aside[aria-label="Điều hướng buổi học"]')).not.toBeNull();

    const contentBeforeFocus = container.querySelector('.lesson-content');
    const focusButton = findButton('Chế độ tập trung');
    await act(async () => focusButton.click());

    expect(container.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');
    expect(container.querySelector('.lesson-content')).toBe(contentBeforeFocus);

    const dialog = container.querySelector('[role="dialog"]');
    const focusableElements = [
      ...dialog.querySelectorAll(
        'a[href], button:not([disabled]), iframe, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ];
    dialog.focus();
    await act(async () => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, cancelable: true }),
      );
    });
    expect(document.activeElement).toBe(focusableElements.at(-1));

    focusableElements.at(-1).focus();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }));
    });
    expect(document.activeElement).toBe(focusableElements[0]);

    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      await new Promise((resolve) => window.setTimeout(resolve, 0));
    });

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement?.textContent).toContain('Chế độ tập trung');
    expect(container.querySelector('.lesson-content')).toBe(contentBeforeFocus);

    await act(async () => findButton('Chế độ tập trung').click());
    const backToListButton = container.querySelector('button[aria-label="Danh sách"]');
    await act(async () => backToListButton.click());

    expect(container.querySelector('[role="dialog"]')).toBeNull();
    expect(document.activeElement?.textContent).toContain('HTML cơ bản');
  });

  it('keeps a legacy lesson iframe reachable inside the focus trap', async () => {
    const legacyProgram = {
      ...program,
      lessons: [
        {
          ...program.lessons[0],
          content:
            '<!doctype html><html><head><style>body{font-family:sans-serif}</style></head><body><h2>Tài liệu cũ</h2></body></html>',
          presentationPreset: 'legacy-document',
        },
      ],
    };

    await renderLessonsView({ program: legacyProgram });
    await act(async () => findButton('Về buổi hiện tại').click());
    await act(async () => findButton('Chế độ tập trung').click());

    const dialog = container.querySelector('[role="dialog"]');
    const iframe = dialog.querySelector('iframe');
    const focusableElements = [
      ...dialog.querySelectorAll(
        'a[href], button:not([disabled]), iframe, input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ];

    expect(iframe).not.toBeNull();
    expect(focusableElements).toContain(iframe);
    expect(focusableElements.at(-1)).toBe(iframe);
    iframe.focus();
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }));
    });
    expect(document.activeElement).toBe(focusableElements[0]);
  });

  it('shows downloadable lesson resources at the top of the lesson', async () => {
    const withFiles = {
      ...program,
      lessons: [
        {
          ...program.lessons[0],
          resources: [
            {
              id: 'r1',
              title: 'Starter HTML',
              fileName: 'starter.zip',
              downloadUrl: 'https://drive.google.com/uc?export=download&id=abc',
              size: 1024,
            },
          ],
        },
      ],
    };

    await renderLessonsView({ program: withFiles });
    await act(async () => findButton('Về buổi hiện tại').click());

    expect(container.querySelector('[aria-label="Tài nguyên buổi 1"]')).not.toBeNull();
    const link = container.querySelector('a[href*="uc?export=download"]');
    expect(link?.textContent).toContain('Starter HTML');
    expect(link?.getAttribute('download')).toBe('starter.zip');
  });

  it('loads lesson resources after hydrating a slim program lesson', async () => {
    getProgramLesson.mockResolvedValueOnce({
      id: 'lesson-1',
      sessionNumber: 1,
      title: 'HTML cơ bản',
      content: '<section class="lesson-section"><h2>Nội dung đầy đủ</h2></section>',
      contentFormat: 'html',
      presentationPreset: 'hungtran-v1',
      resources: [
        {
          id: 'r2',
          title: 'Starter Python',
          fileName: 'starter.py',
          downloadUrl: 'https://drive.google.com/uc?export=download&id=slim',
          size: 2048,
        },
      ],
    });

    await renderLessonsView({
      program: {
        id: 'web-basic',
        lessons: [
          {
            id: 'lesson-1',
            sessionNumber: 1,
            title: 'HTML cơ bản',
            _slim: true,
          },
        ],
      },
    });
    await act(async () => findButton('Về buổi hiện tại').click());
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.querySelector('[aria-label="Tài nguyên buổi 1"]')).not.toBeNull();
    expect(container.querySelector('a[href*="id=slim"]')?.textContent).toContain('Starter Python');
  });

  it('does not refetch a slim lesson after returning to it', async () => {
    getProgramLesson.mockImplementation(async (_programId, lessonId) => ({
      id: lessonId,
      sessionNumber: lessonId === 'lesson-1' ? 1 : 2,
      title: lessonId === 'lesson-1' ? 'HTML cơ bản' : 'CSS cơ bản',
      content: `<section class="lesson-section"><h2>${lessonId}</h2></section>`,
      contentFormat: 'html',
      presentationPreset: 'hungtran-v1',
    }));

    await renderLessonsView({
      classDoc: { classCode: 'WEB-TEST', curriculumCurrentSession: 1 },
      program: {
        id: 'web-basic',
        lessons: [
          { id: 'lesson-1', sessionNumber: 1, title: 'HTML cơ bản', _slim: true },
          { id: 'lesson-2', sessionNumber: 2, title: 'CSS cơ bản', _slim: true },
        ],
      },
      autoOpenResume: true,
      hideLessonList: true,
      showBack: false,
    });
    await act(async () => {
      await Promise.resolve();
    });

    const lessonOneCalls = () => getProgramLesson.mock.calls.filter((call) => call[1] === 'lesson-1').length;
    const callsAfterOpen = lessonOneCalls();
    expect(callsAfterOpen).toBeGreaterThan(0);

    await act(async () => container.querySelector('button[aria-label="Buổi sau"]').click());
    await act(async () => {
      await Promise.resolve();
    });
    await act(async () => container.querySelector('button[aria-label="Buổi trước"]').click());
    await act(async () => {
      await Promise.resolve();
    });

    expect(lessonOneCalls()).toBe(callsAfterOpen);
    expect(container.querySelector('h1')?.textContent).toContain('HTML cơ bản');
  });

  it('loads lecture first and exercise only after opening that tab', async () => {
    getProgramLesson
      .mockResolvedValueOnce({
        id: 'lesson-1',
        sessionNumber: 1,
        title: 'HTML cơ bản',
        content: '<section class="lesson-section"><h2>Bài giảng</h2></section>',
        exercise: '',
        exerciseVisible: true,
        contentFormat: 'html',
        presentationPreset: 'hungtran-v1',
      })
      .mockResolvedValueOnce({
        id: 'lesson-1',
        sessionNumber: 1,
        title: 'HTML cơ bản',
        content: '',
        exercise: '<section class="lesson-section"><h2>Bài tập</h2></section>',
        exerciseVisible: true,
        contentFormat: 'html',
        presentationPreset: 'hungtran-v1',
      });

    await renderLessonsView({
      program: {
        id: 'web-basic',
        lessons: [
          {
            id: 'lesson-1',
            sessionNumber: 1,
            title: 'HTML cơ bản',
            exerciseVisible: true,
            _slim: true,
          },
        ],
      },
    });
    await act(async () => findButton('Về buổi hiện tại').click());
    await act(async () => {
      await Promise.resolve();
    });

    expect(getProgramLesson).toHaveBeenCalledWith(
      'web-basic',
      'lesson-1',
      expect.objectContaining({ parts: ['lecture'] }),
    );
    expect(container.textContent).toContain('Nội dung');

    await act(async () => findButton('Bài tập').click());
    await act(async () => {
      await Promise.resolve();
    });

    expect(getProgramLesson).toHaveBeenCalledWith(
      'web-basic',
      'lesson-1',
      expect.objectContaining({ parts: ['exercise'] }),
    );
    expect(container.textContent).toContain('Bài tập');
  });

  it('shows a retry when Drive HTML hydration fails', async () => {
    getProgramLesson.mockResolvedValue({
      id: 'lesson-1',
      sessionNumber: 1,
      title: 'HTML cơ bản',
      content: '',
      htmlSource: 'drive',
      lectureHtmlDrive: { driveFileId: 'file-1', byteSize: 1_200_000 },
      htmlHydrationError: 'Không tải được bài giảng. Thử lại.',
    });

    await renderLessonsView({
      program: {
        id: 'web-basic',
        lessons: [{ id: 'lesson-1', sessionNumber: 1, title: 'HTML cơ bản', _slim: true }],
      },
    });
    await act(async () => findButton('Về buổi hiện tại').click());
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.textContent).toContain('Không tải được bài giảng. Thử lại.');
    expect(findButton('Thử lại')).toBeTruthy();
    await act(async () => findButton('Thử lại').click());
    await act(async () => {
      await Promise.resolve();
    });
    expect(getProgramLesson.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it('collapses the desktop rail to session numbers by default', async () => {
    await renderLessonsView();
    await act(async () => findButton('HTML cơ bản').click());

    expect(container.querySelector('button[aria-label="Mở rộng thanh buổi học"]')).not.toBeNull();
    expect(
      container.querySelector('aside[aria-label="Điều hướng buổi học"] .line-clamp-2'),
    ).toBeNull();
    expect(container.querySelector('button[aria-label="Quay lại đầu trang"]')).toBeNull();
  });

  it('honors a saved expanded rail preference', async () => {
    localStorage.setItem('student:lesson-rail-collapsed:v1', '0');
    await renderLessonsView();
    await act(async () => findButton('HTML cơ bản').click());

    expect(container.querySelector('button[aria-label="Thu gọn thanh buổi học"]')).not.toBeNull();
    expect(
      container.querySelector('aside[aria-label="Điều hướng buổi học"] .line-clamp-2')?.textContent,
    ).toContain('HTML cơ bản');
  });

  it('shows a back-to-top control after scrolling and returns to the top', async () => {
    const originalScrollTo = window.scrollTo;
    const originalScrollY = Object.getOwnPropertyDescriptor(window, 'scrollY');
    const scrollTo = vi.fn();
    window.scrollTo = scrollTo;
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0, writable: true });

    await renderLessonsView();
    await act(async () => findButton('HTML cơ bản').click());

    window.scrollY = 480;
    await act(async () => window.dispatchEvent(new Event('scroll')));

    const backToTop = container.querySelector('button[aria-label="Quay lại đầu trang"]');
    expect(backToTop).not.toBeNull();
    await act(async () => backToTop.click());
    expect(scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' });

    window.scrollTo = originalScrollTo;
    if (originalScrollY) Object.defineProperty(window, 'scrollY', originalScrollY);
    else delete window.scrollY;
  });

  it('persists the desktop rail preference without affecting lesson navigation', async () => {
    await renderLessonsView();
    await act(async () => findButton('HTML cơ bản').click());

    const expandButton = container.querySelector('button[aria-label="Mở rộng thanh buổi học"]');
    await act(async () => expandButton.click());
    expect(localStorage.getItem('student:lesson-rail-collapsed:v1')).toBe('0');
    expect(container.querySelector('button[aria-label="Thu gọn thanh buổi học"]')).not.toBeNull();

    const collapseButton = container.querySelector('button[aria-label="Thu gọn thanh buổi học"]');
    await act(async () => collapseButton.click());
    expect(localStorage.getItem('student:lesson-rail-collapsed:v1')).toBe('1');
    expect(container.querySelector('button[aria-label="Mở rộng thanh buổi học"]')).not.toBeNull();

    const nextButtons = [...container.querySelectorAll('button[aria-label="Buổi sau"]')];
    await act(async () => nextButtons[0].click());
    expect(container.querySelector('h1')?.textContent).toContain('CSS cơ bản');
  });
});

describe('LessonsView auto-open resume', () => {
  it('opens the current session on mount and stays on the list after going back', async () => {
    const onActiveSessionChange = vi.fn();
    await renderLessonsView({ autoOpenResume: true, onActiveSessionChange });

    expect(onActiveSessionChange).toHaveBeenLastCalledWith(2);
    expect(container.querySelector('h1')?.textContent).toContain('CSS cơ bản');
    expect(container.querySelector('aside[aria-label="Điều hướng buổi học"]')).not.toBeNull();

    await act(async () => findButton('Danh sách').click());

    expect(onActiveSessionChange).toHaveBeenLastCalledWith(null);
    expect(findButton('Về buổi hiện tại')).not.toBeUndefined();
    expect(findButton('HTML cơ bản')).not.toBeUndefined();
    expect(findButton('CSS cơ bản')).toBeUndefined();
    expect(container.querySelector('h2')?.textContent).toBe('Bài đã học');
    expect(container.querySelector('aside[aria-label="Điều hướng buổi học"]')).toBeNull();
  });

  it('hides the lesson grid when hideLessonList is set', async () => {
    await renderLessonsView({ autoOpenResume: true, hideLessonList: true, showBack: false });

    expect(container.querySelector('h1')?.textContent).toContain('CSS cơ bản');
    expect(findButton('Về buổi hiện tại')).toBeUndefined();
    expect(findButton('Danh sách')).toBeUndefined();
    expect(container.querySelector('h2')?.textContent).not.toBe('Bài đã học');
  });

  it('opens the first read-only lesson without showing the old lesson list', async () => {
    await renderLessonsView({
      readOnly: true,
      autoOpenResume: true,
      hideLessonList: true,
      showBack: false,
      maxSession: 2,
      initialLessonIndex: 0,
    });

    expect(container.querySelector('h1')?.textContent).toContain('HTML cơ bản');
    expect(container.querySelector('h2')?.textContent).not.toBe('Bài giảng đã học');
    expect(container.querySelector('aside[aria-label="Điều hướng buổi học"]')).not.toBeNull();
  });

  it('exits to the parent workspace instead of the lesson grid', async () => {
    const onExitReader = vi.fn();
    await renderLessonsView({
      autoOpenResume: true,
      hideLessonList: true,
      backLabel: 'Về dự án',
      onExitReader,
    });

    await act(async () => findButton('Về dự án').click());

    expect(onExitReader).toHaveBeenCalledTimes(1);
    expect(findButton('Về buổi hiện tại')).toBeUndefined();
    expect(container.querySelector('h1')?.textContent).toContain('CSS cơ bản');
  });

  it('does not render a lesson feedback form in the reader', async () => {
    await renderLessonsView({ autoOpenResume: true, hideLessonList: true, showBack: false });

    expect(container.querySelector('h1')?.textContent).toContain('CSS cơ bản');
    expect(container.textContent).not.toContain('Phản hồi buổi học');
    expect(findButton('Gửi phản hồi')).toBeUndefined();
    expect(container.querySelector('form')).toBeNull();
  });
});
