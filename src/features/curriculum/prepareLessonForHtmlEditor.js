import { renderSafeMarkdown } from '../../lib/markdown.js';
import {
  LESSON_PRESENTATION_PRESET_LEGACY,
  sanitizeLessonHtml,
} from '../../lib/lessonHtml.js';

function markdownToLessonHtml(content = '') {
  return content ? sanitizeLessonHtml(renderSafeMarkdown(content)) : '';
}

export function hasRelativeImageUrl(source = '') {
  return [...String(source).matchAll(/<img\b[^>]*\bsrc\s*=\s*(["'])(.*?)\1/gi)].some(
    ([, , url]) => !/^(?:https?:)?\/\//i.test(url.trim()) && !/^data:image\//i.test(url.trim()),
  );
}

export function prepareLessonForHtmlEditor(lesson) {
  const contentSourceFormat = lesson.contentRenderFormat ?? lesson.contentFormat;
  const exerciseSourceFormat = lesson.exerciseRenderFormat ?? lesson.contentFormat;
  const content =
    contentSourceFormat === 'html' ? lesson.content : markdownToLessonHtml(lesson.content);
  const exercise =
    exerciseSourceFormat === 'html' ? lesson.exercise : markdownToLessonHtml(lesson.exercise);

  return {
    ...lesson,
    contentFormat: 'html',
    contentRenderFormat: 'html',
    exerciseRenderFormat: 'html',
    presentationPreset: LESSON_PRESENTATION_PRESET_LEGACY,
    content,
    exercise,
  };
}

export function makeLessonId() {
  return `lesson-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}
