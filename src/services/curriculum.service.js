import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../config/firebase.js';
import { FEATURE_DRIVE_LESSON_HTML_ENABLED } from '../config/features.js';
import { LESSON_DOCUMENT_MAX_BYTES, lessonDocumentSizeBytes } from '../lib/curriculumSize.js';
import { hasRenderableLessonHtml, resolveLessonPresentationPreset } from '../lib/lessonHtml.js';
import {
  normalizeLessonHtmlDrivePointer,
  planLessonHtmlOverflow,
  retireLessonHtmlFileIds,
} from '../lib/lessonHtmlDrive.js';
import { normalizeLessonResources } from '../lib/lessonResources.js';
import { createMemoryCache } from '../lib/memoryCache.js';
import { normalizeLesson, toCurriculumProgramModel } from '../models/index.js';
import {
  deleteLessonHtmlFile,
  hydrateLessonHtml,
  uploadLessonHtmlPart,
} from './lessonHtmlDrive.service.js';

export { LESSON_DOCUMENT_MAX_BYTES, lessonDocumentSizeBytes } from '../lib/curriculumSize.js';

const programsRef = collection(db, 'curriculumPrograms');

const PROGRAM_LIST_TTL_MS = 90_000;
const programLessonCache = createMemoryCache({ max: 64, ttlMs: 10 * 60 * 1000 });
const programLessonInflight = new Map();
const programRevisionById = new Map();
let lessonCacheGeneration = 0;

let programListCache = null;
let programListInflight = null;
let programListEpoch = 0;

function lessonPartsKey(parts) {
  if (!Array.isArray(parts) || parts.length === 0) return 'all';
  return [...parts].map(String).sort().join(',');
}

function programRevisionValue(revision) {
  if (revision == null || revision === '') return '';
  if (typeof revision?.getTime === 'function') return String(revision.getTime());
  return String(revision);
}

function lessonCacheKey(programDocId, lessonId, parts, revision) {
  return `${programDocId}|${lessonId}|${lessonPartsKey(parts)}|${programRevisionValue(revision)}`;
}

function rememberProgramRevision(programId, revision) {
  if (!programId) return;
  const next = programRevisionValue(revision);
  const previous = programRevisionById.get(programId);
  if (previous !== undefined && previous !== next) {
    invalidateProgramLessonCache();
  }
  programRevisionById.set(programId, next);
}

export function invalidateProgramLessonCache() {
  lessonCacheGeneration += 1;
  programLessonCache.clear();
  programLessonInflight.clear();
}

export function invalidateCurriculumProgramsCache() {
  programListEpoch += 1;
  programListCache = null;
  programListInflight = null;
}

export function peekProgramLesson(programId, lessonId, { parts, revision, programDocId } = {}) {
  if (!programId || !lessonId) return null;
  const docId = programDocId || programId;
  const resolvedRevision = revision ?? programRevisionById.get(docId) ?? programRevisionById.get(programId) ?? '';
  return programLessonCache.get(lessonCacheKey(docId, lessonId, parts, resolvedRevision)) ?? null;
}

/**
 * Map ID cũ → ID chuẩn (dùng cho quiz bank keys khi ghi).
 * Bài giảng luôn ghi theo document ID thực trên Firestore (getProgramDocId).
 */
export const PROGRAM_ID_ALIASES = {
  'python-app-basic': 'python-basic',
  'python-app-advanced': 'python-advanced',
};

export function resolveProgramId(programId) {
  if (!programId) return programId;
  return PROGRAM_ID_ALIASES[programId] ?? programId;
}

/** Các curriculumPrograms/{id} cần thử khi đọc (ưu tiên id gốc trước). */
export function programDocIdCandidates(programId) {
  if (!programId) return [];
  const ids = [];
  const seen = new Set();
  const add = (id) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    ids.push(id);
  };

  add(programId);
  add(resolveProgramId(programId));
  for (const [legacy, canonical] of Object.entries(PROGRAM_ID_ALIASES)) {
    if (
      legacy === programId ||
      canonical === programId ||
      canonical === resolveProgramId(programId)
    ) {
      add(legacy);
      add(canonical);
    }
  }
  return ids;
}

function lessonsCollection(programDocId) {
  return collection(db, 'curriculumPrograms', programDocId, 'lessons');
}

function normalizeMeta(meta = {}) {
  return {
    name: meta.name?.trim() ?? '',
    subject: meta.subject?.trim() ?? '',
    level: meta.level?.trim() ?? '',
    catalog: meta.catalog === 'custom' ? 'custom' : 'mindx',
    description: meta.description?.trim() ?? '',
    active: Boolean(meta.active),
    totalSessionCount: Number(meta.totalSessionCount) || 14,
    knowledgePhaseEndSession: Number(meta.knowledgePhaseEndSession) || 1,
    finalMode: meta.finalMode === 'exam' ? 'exam' : 'project',
  };
}

function imageToStore(img) {
  if (!img || !img.secureUrl) return null;
  return {
    id: img.id || '',
    secureUrl: img.secureUrl,
    publicId: img.publicId || '',
    width: Number(img.width || 0),
    height: Number(img.height || 0),
    alt: img.alt || '',
    order: Number(img.order || 1),
  };
}

/** Gallery images (excludes banner). Preserves all supplementary images when cover is set. */
function collectLessonGalleryImages(lesson) {
  const bannerUrl = imageToStore(lesson.bannerImage)?.secureUrl;
  const seen = new Set();
  const list = [];
  const add = (img) => {
    const stored = imageToStore(img);
    if (!stored || seen.has(stored.secureUrl)) return;
    if (bannerUrl && stored.secureUrl === bannerUrl) return;
    seen.add(stored.secureUrl);
    list.push(stored);
  };
  if (Array.isArray(lesson.images)) {
    lesson.images.forEach(add);
  }
  const cover = imageToStore(lesson.coverImage);
  if (cover && !seen.has(cover.secureUrl)) {
    list.unshift({ ...cover, order: cover.order || 1 });
  }
  return list;
}

function normalizeHtmlPartForStorage(source, label) {
  const rawSource = typeof source === 'string' ? source : source == null ? '' : String(source);
  if (rawSource.trim() && !hasRenderableLessonHtml(rawSource)) {
    throw new Error(
      `${label} không có nội dung HTML tĩnh có thể hiển thị sau khi loại script/iframe.`,
    );
  }
  return rawSource;
}

function serializeHtmlPart(lesson, raw, { field, renderFormatField, value, label }) {
  const rawHtml = raw[field];
  const isRetainedMarkdownFallback =
    lesson[renderFormatField] === 'markdown' && raw.contentFormat === 'html';
  // A broken historic HTML value may currently be falling back to retained
  // Markdown. Preserve that raw value when another lesson in the program is
  // saved; opening this lesson in the editor converts the fallback explicitly.
  if (isRetainedMarkdownFallback) return typeof rawHtml === 'string' ? rawHtml : '';
  return normalizeHtmlPartForStorage(value, label);
}

export function serializeLesson(lesson) {
  const raw = lesson._raw && typeof lesson._raw === 'object' ? lesson._raw : {};
  const hasRawContent = Object.prototype.hasOwnProperty.call(raw, 'content');
  const hasRawExercise = Object.prototype.hasOwnProperty.call(raw, 'exercise');
  const banner = imageToStore(lesson.bannerImage);
  const cover = imageToStore(lesson.coverImage);
  const images = collectLessonGalleryImages(lesson);
  const contentFormat = lesson.contentFormat === 'html' ? 'html' : 'markdown';
  const presentationSource = (
    contentFormat === 'html'
      ? [lesson.content, lesson.exercise, raw.lectureHtml, raw.exerciseHtml]
      : [raw.lectureHtml, raw.exerciseHtml]
  )
    .filter((value) => typeof value === 'string')
    .join('\n');
  const presentationPreset = resolveLessonPresentationPreset(
    presentationSource,
    lesson.presentationPreset ?? raw.presentationPreset,
  );

  const next = {
    ...raw,
    id: lesson.id,
    sessionNumber: Number(lesson.sessionNumber) || 1,
    title: lesson.title ?? '',
    contentFormat,
    presentationPreset,
    exerciseVisible: Boolean(lesson.exerciseVisible),
    archived: Boolean(lesson.archived),
    bannerImage: banner,
    coverImage: cover,
    images,
  };
  if (contentFormat === 'html') {
    next.lectureHtml = serializeHtmlPart(lesson, raw, {
      field: 'lectureHtml',
      renderFormatField: 'contentRenderFormat',
      value: lesson.content,
      label: 'Nội dung bài giảng',
    });
    next.exerciseHtml = serializeHtmlPart(lesson, raw, {
      field: 'exerciseHtml',
      renderFormatField: 'exerciseRenderFormat',
      value: lesson.exercise,
      label: 'Nội dung bài tập',
    });
  } else {
    next.lectureMarkdown = lesson.content ?? '';
    next.contentMarkdown = lesson.content ?? '';
    next.exerciseMarkdown = lesson.exercise ?? '';
  }
  delete next._raw;
  delete next.bannerImageUrl;
  delete next.coverImageUrl;
  delete next.content;
  delete next.exercise;
  // `content`/`exercise` are also legacy Markdown aliases. Keep the raw values
  // when they came from Firestore; the normalized editor fields must never
  // overwrite them with HTML, but rollback still needs the original text.
  if (hasRawContent) next.content = raw.content;
  if (hasRawExercise) next.exercise = raw.exercise;
  next.resources = normalizeLessonResources(
    Object.prototype.hasOwnProperty.call(lesson, 'resources') ? lesson.resources : raw.resources,
  );

  const lectureDrive = normalizeLessonHtmlDrivePointer(
    Object.prototype.hasOwnProperty.call(lesson, 'lectureHtmlDrive')
      ? lesson.lectureHtmlDrive
      : raw.lectureHtmlDrive,
  );
  const exerciseDrive = normalizeLessonHtmlDrivePointer(
    Object.prototype.hasOwnProperty.call(lesson, 'exerciseHtmlDrive')
      ? lesson.exerciseHtmlDrive
      : raw.exerciseHtmlDrive,
  );
  let overflowLecture = false;
  let overflowExercise = false;

  if (FEATURE_DRIVE_LESSON_HTML_ENABLED && contentFormat === 'html') {
    const plan = planLessonHtmlOverflow(next);
    if (!plan.ok) throw new Error(plan.error);
    overflowLecture = plan.overflowLecture;
    overflowExercise = plan.overflowExercise;
  }

  if (overflowLecture) {
    if (!lectureDrive) {
      throw new Error(
        FEATURE_DRIVE_LESSON_HTML_ENABLED
          ? 'Bài giảng vượt quá 750 KiB. Lưu lại để đưa HTML lớn lên Drive, hoặc rút gọn nội dung.'
          : 'Bài giảng vượt quá giới hạn 750 KiB. Hãy rút gọn HTML hoặc bớt nội dung nhúng.',
      );
    }
    next.lectureHtml = '';
    next.lectureHtmlDrive = lectureDrive;
  } else {
    next.lectureHtmlDrive = null;
  }
  if (overflowExercise) {
    if (!exerciseDrive) {
      throw new Error(
        FEATURE_DRIVE_LESSON_HTML_ENABLED
          ? 'Bài giảng vượt quá 750 KiB. Lưu lại để đưa HTML lớn lên Drive, hoặc rút gọn nội dung.'
          : 'Bài giảng vượt quá giới hạn 750 KiB. Hãy rút gọn HTML hoặc bớt nội dung nhúng.',
      );
    }
    next.exerciseHtml = '';
    next.exerciseHtmlDrive = exerciseDrive;
  } else {
    next.exerciseHtmlDrive = null;
  }
  next.htmlSource = next.lectureHtmlDrive || next.exerciseHtmlDrive ? 'drive' : 'inline';
  delete next.htmlHydrationError;

  if (lessonDocumentSizeBytes(next) > LESSON_DOCUMENT_MAX_BYTES) {
    throw new Error(
      'Bài giảng vượt quá giới hạn 750 KiB. Hãy rút gọn HTML hoặc bớt nội dung nhúng.',
    );
  }
  return next;
}

function toSlimLessonIndex(lesson) {
  const banner = imageToStore(lesson.bannerImage);
  const cover = imageToStore(lesson.coverImage);
  return {
    id: lesson.id,
    sessionNumber: Number(lesson.sessionNumber) || 1,
    title: lesson.title ?? '',
    archived: Boolean(lesson.archived),
    exerciseVisible: Boolean(lesson.exerciseVisible),
    presentationPreset: resolveLessonPresentationPreset('', lesson.presentationPreset),
    bannerImage: banner,
    coverImage: cover,
    images: collectLessonGalleryImages(lesson),
  };
}

function lessonIndexFields(lesson = {}) {
  return {
    id: lesson.id,
    sessionNumber: lesson.sessionNumber,
    title: lesson.title,
    archived: lesson.archived,
    exerciseVisible: lesson.exerciseVisible,
    presentationPreset: lesson.presentationPreset,
    bannerImage: lesson.bannerImage,
    coverImage: lesson.coverImage,
    images: lesson.images,
    contentFormat: lesson.contentFormat,
  };
}

export function isSlimLesson(lesson) {
  return Boolean(lesson?._slim);
}

function slimLessonsFromIndex(lessonIndex = []) {
  return lessonIndex
    .map((row, index) => ({
      ...normalizeLesson(
        {
          ...lessonIndexFields(row),
          lectureMarkdown: '',
          contentMarkdown: '',
          exerciseMarkdown: '',
        },
        index,
      ),
      _slim: true,
    }))
    .sort((a, b) => a.sessionNumber - b.sessionNumber);
}

async function loadLessonsFromSubcollection(programDocId) {
  for (const candidateId of programDocIdCandidates(programDocId)) {
    const snapshot = await getDocs(
      query(lessonsCollection(candidateId), orderBy('sessionNumber', 'asc')),
    );
    if (!snapshot.empty) {
      return snapshot.docs
        .map((lessonDoc, index) =>
          normalizeLesson({ ...lessonDoc.data(), id: lessonDoc.id }, index),
        )
        .sort((a, b) => a.sessionNumber - b.sessionNumber);
    }
  }
  return [];
}

async function resolveLessonsForProgram(data, programDocId, { full = true } = {}) {
  if (data.lessonsStorage === 'subcollection') {
    if (full) return loadLessonsFromSubcollection(programDocId);
    const index = Array.isArray(data.lessonIndex) ? data.lessonIndex : [];
    if (index.length) return slimLessonsFromIndex(index);
    const stored = await loadLessonsFromSubcollection(programDocId);
    return slimLessonsFromIndex(stored.map(toSlimLessonIndex));
  }

  const embedded = Array.isArray(data.lessons) ? data.lessons : [];
  if (!full) return slimLessonsFromIndex(embedded);

  return embedded
    .map((lesson, index) => normalizeLesson(lesson, index))
    .sort((a, b) => a.sessionNumber - b.sessionNumber);
}

async function readProgramSnapshot(programId) {
  for (const candidateId of programDocIdCandidates(programId)) {
    const snapshot = await getDoc(doc(db, 'curriculumPrograms', candidateId));
    if (snapshot.exists()) return snapshot;
  }
  return null;
}

/** Document ID thực trên Firestore — dùng cho mọi thao tác GHI bài giảng. */
export async function getProgramDocId(programId) {
  const snapshot = await readProgramSnapshot(programId);
  return snapshot?.id ?? programId;
}

export async function createProgram(programId, meta) {
  const id = programId.trim();
  await setDoc(doc(db, 'curriculumPrograms', id), {
    ...normalizeMeta(meta),
    lessons: [],
    lessonIndex: [],
    lessonsStorage: 'embedded',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  invalidateCurriculumProgramsCache();
  invalidateProgramLessonCache();
  return id;
}

export async function updateProgramMeta(programId, meta) {
  const docId = await getProgramDocId(programId);
  const snapshot = await readProgramSnapshot(programId);
  if (!snapshot) {
    throw new Error('Không tìm thấy chương trình học.');
  }
  await updateDoc(doc(db, 'curriculumPrograms', docId), {
    ...normalizeMeta(meta),
    updatedAt: serverTimestamp(),
  });
  invalidateCurriculumProgramsCache();
  invalidateProgramLessonCache();
}

export async function listCurriculumPrograms({ force = false } = {}) {
  if (!force && programListCache && Date.now() - programListCache.fetchedAt < PROGRAM_LIST_TTL_MS) {
    return programListCache.programs;
  }
  if (!force && programListInflight) return programListInflight;

  const epochAtStart = programListEpoch;
  const pending = getDocs(query(programsRef, orderBy('name', 'asc')))
    .then((snapshot) => {
      const programs = snapshot.docs.map((snap) => toCurriculumProgramModel(snap, []));
      if (epochAtStart === programListEpoch) {
        programListCache = { programs, fetchedAt: Date.now() };
      }
      return programs;
    })
    .finally(() => {
      if (programListInflight === pending) programListInflight = null;
    });

  programListInflight = pending;
  return pending;
}

/** full=false: chỉ metadata + lessonIndex (học sinh — không tải nội dung bài). */
export async function getCurriculumProgram(programId, { full = true } = {}) {
  const snapshot = await readProgramSnapshot(programId);
  if (!snapshot) return null;
  rememberProgramRevision(snapshot.id, snapshot.data()?.updatedAt);
  const lessons = await resolveLessonsForProgram(snapshot.data(), snapshot.id, { full });
  return toCurriculumProgramModel(snapshot, lessons);
}

export async function lessonDocumentExists(programId, lessonId) {
  if (!programId || !lessonId) return false;
  const docId = await getProgramDocId(programId);
  const lessonSnap = await getDoc(doc(db, 'curriculumPrograms', docId, 'lessons', lessonId));
  return lessonSnap.exists();
}

export async function saveLessonResources(programId, lessonId, resources) {
  if (!programId || !lessonId) {
    throw new Error('Thiếu mã chương trình hoặc bài giảng.');
  }
  const docId = await getProgramDocId(programId);
  const lessonRef = doc(db, 'curriculumPrograms', docId, 'lessons', lessonId);
  const lessonSnap = await getDoc(lessonRef);
  if (!lessonSnap.exists()) {
    throw new Error('Bài giảng chưa được lưu. Hãy Áp dụng rồi Lưu thay đổi trước khi thêm file.');
  }
  const next = normalizeLessonResources(resources);
  await updateDoc(lessonRef, { resources: next });
  invalidateProgramLessonCache();
  return next;
}

async function readLessonDocument(programId, lessonId, programDocId) {
  const candidateIds = [];
  const seen = new Set();
  const addCandidate = (id) => {
    if (!id || seen.has(id)) return;
    seen.add(id);
    candidateIds.push(id);
  };
  addCandidate(programDocId);
  for (const candidateId of programDocIdCandidates(programDocId || programId)) {
    addCandidate(candidateId);
  }

  for (const candidateId of candidateIds) {
    const lessonSnap = await getDoc(
      doc(db, 'curriculumPrograms', candidateId, 'lessons', lessonId),
    );
    if (lessonSnap.exists()) {
      return {
        loaded: normalizeLesson({ ...lessonSnap.data(), id: lessonSnap.id }, 0),
        programDocId: candidateId,
      };
    }
  }

  const snapshot = await readProgramSnapshot(programId);
  if (!snapshot) return null;
  rememberProgramRevision(snapshot.id, snapshot.data()?.updatedAt);
  const embedded = snapshot.data()?.lessons;
  if (Array.isArray(embedded)) {
    const found = embedded.find((lesson, index) => (lesson.id || `lesson-${index + 1}`) === lessonId);
    if (found) {
      return {
        loaded: normalizeLesson({ ...found, id: found.id || lessonId }, 0),
        programDocId: snapshot.id,
      };
    }
  }
  return null;
}

export async function getProgramLesson(
  programId,
  lessonId,
  { parts, force = false, programDocId, revision } = {},
) {
  if (!programId || !lessonId) return null;

  const resolvedDocId = programDocId || programId;
  const resolvedRevision = revision ?? programRevisionById.get(resolvedDocId) ?? programRevisionById.get(programId) ?? '';
  const cacheKey = lessonCacheKey(resolvedDocId, lessonId, parts, resolvedRevision);

  if (!force) {
    const cached = programLessonCache.get(cacheKey);
    if (cached) return cached;
    const pending = programLessonInflight.get(cacheKey);
    if (pending) return pending;
  }

  const generation = lessonCacheGeneration;
  const pending = (async () => {
    const found = await readLessonDocument(programId, lessonId, programDocId);
    if (!found) return null;
    const hydrated = await hydrateLessonHtml(found.loaded, {
      programId: found.programDocId,
      parts,
      force,
    });
    if (generation === lessonCacheGeneration && hydrated) {
      programLessonCache.set(
        lessonCacheKey(found.programDocId, lessonId, parts, resolvedRevision),
        hydrated,
      );
      if (found.programDocId !== resolvedDocId) {
        programLessonCache.set(cacheKey, hydrated);
      }
    }
    return hydrated;
  })().finally(() => {
    if (programLessonInflight.get(cacheKey) === pending) {
      programLessonInflight.delete(cacheKey);
    }
  });

  if (!force) programLessonInflight.set(cacheKey, pending);
  return pending;
}

export function subscribeCurriculumProgram(programId, onData, onError, { full = true } = {}) {
  if (!programId) return () => {};

  let unsub = () => {};
  let cancelled = false;
  let generation = 0;

  readProgramSnapshot(programId)
    .then((initial) => {
      if (cancelled) return;
      if (!initial) {
        onData(null);
        return;
      }
      const ref = doc(db, 'curriculumPrograms', initial.id);
      unsub = onSnapshot(
        ref,
        (snapshot) => {
          const current = ++generation;
          (async () => {
            try {
              if (!snapshot.exists()) {
                if (current === generation) onData(null);
                return;
              }
              rememberProgramRevision(snapshot.id, snapshot.data()?.updatedAt);
              const lessons = await resolveLessonsForProgram(snapshot.data(), snapshot.id, { full });
              if (cancelled || current !== generation) return;
              onData(toCurriculumProgramModel(snapshot, lessons));
            } catch (error) {
              if (!cancelled && current === generation) onError?.(error);
            }
          })();
        },
        onError,
      );
    })
    .catch((error) => onError?.(error));

  return () => {
    cancelled = true;
    unsub();
  };
}

async function prepareLessonForSave(programId, lesson) {
  if (!FEATURE_DRIVE_LESSON_HTML_ENABLED || lesson.contentFormat !== 'html') {
    return { lesson, retireFileIds: [] };
  }

  const base = serializeLesson({
    ...lesson,
    content: '',
    exercise: '',
    lectureHtmlDrive: null,
    exerciseHtmlDrive: null,
  });
  const trial = {
    ...base,
    lectureHtml: lesson.content || '',
    exerciseHtml: lesson.exercise || '',
  };
  const plan = planLessonHtmlOverflow(trial);
  if (!plan.ok) throw new Error(plan.error);

  const next = { ...lesson };
  if (plan.overflowLecture) {
    next.lectureHtmlDrive = await uploadLessonHtmlPart({
      programId,
      lessonId: lesson.id,
      sessionNumber: lesson.sessionNumber,
      part: 'lecture',
      html: lesson.content,
    });
  } else {
    next.lectureHtmlDrive = null;
  }
  if (plan.overflowExercise) {
    next.exerciseHtmlDrive = await uploadLessonHtmlPart({
      programId,
      lessonId: lesson.id,
      sessionNumber: lesson.sessionNumber,
      part: 'exercise',
      html: lesson.exercise,
    });
  } else {
    next.exerciseHtmlDrive = null;
  }
  return { lesson: next, retireFileIds: retireLessonHtmlFileIds(lesson, next) };
}

export async function saveProgramLessons(programId, lessons) {
  const docId = await getProgramDocId(programId);
  const snapshot = await readProgramSnapshot(programId);
  if (!snapshot) {
    throw new Error('Không tìm thấy chương trình học.');
  }

  const prepared = [];
  const retireFileIds = [];
  for (const lesson of lessons) {
    if (isSlimLesson(lesson)) {
      prepared.push(lesson);
      continue;
    }
    const staged = await prepareLessonForSave(docId, lesson);
    prepared.push(staged.lesson);
    retireFileIds.push(...staged.retireFileIds);
  }

  const progRef = doc(db, 'curriculumPrograms', docId);
  const existing = await getDocs(collection(db, 'curriculumPrograms', docId, 'lessons'));
  const nextIds = new Set(prepared.map((lesson) => lesson.id));

  const batch = writeBatch(db);
  prepared.forEach((lesson) => {
    if (isSlimLesson(lesson)) return;
    batch.set(doc(db, 'curriculumPrograms', docId, 'lessons', lesson.id), serializeLesson(lesson), {
      merge: true,
    });
  });
  existing.docs.forEach((lessonDoc) => {
    if (!nextIds.has(lessonDoc.id)) {
      batch.delete(lessonDoc.ref);
    }
  });

  batch.update(progRef, {
    lessonIndex: lessons.map(toSlimLessonIndex),
    lessonsStorage: 'subcollection',
    lessons: deleteField(),
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
  invalidateCurriculumProgramsCache();
  invalidateProgramLessonCache();

  const cleanupPending = [];
  try {
    const referenced = new Set();
    const fresh = await getDocs(collection(db, 'curriculumPrograms', docId, 'lessons'));
    fresh.docs.forEach((lessonDoc) => {
      const data = lessonDoc.data() || {};
      [data.lectureHtmlDrive, data.exerciseHtmlDrive].forEach((pointer) => {
        const fileId = normalizeLessonHtmlDrivePointer(pointer)?.driveFileId;
        if (fileId) referenced.add(fileId);
      });
    });
    for (const fileId of new Set(retireFileIds)) {
      if (!fileId || referenced.has(fileId)) continue;
      const removed = await deleteLessonHtmlFile(fileId);
      if (!removed) cleanupPending.push(fileId);
    }
  } catch {
    new Set(retireFileIds).forEach((fileId) => {
      if (fileId) cleanupPending.push(fileId);
    });
  }
  return { cleanupPending };
}
