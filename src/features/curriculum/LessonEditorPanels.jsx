import { useId, useMemo, useRef, useState } from 'react';
import { Monitor, Smartphone, Tablet, Upload } from 'lucide-react';
import { Button } from '../../ui/components/Button.jsx';
import { Badge } from '../../ui/components/Badge.jsx';
import { Modal } from '../../ui/components/Modal.jsx';
import { Field, Input, Textarea } from '../../ui/components/Field.jsx';
import { Select } from '../../ui/components/Field.jsx';
import { LessonContent } from '../../ui/components/LessonContent.jsx';
import { ImageUpload } from '../../ui/components/ImageUpload.jsx';
import { ImageGalleryUpload } from '../../ui/components/ImageGalleryUpload.jsx';
import { LessonResourcesField } from '../../ui/components/LessonResourcesField.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { FEATURE_DRIVE_LESSON_HTML_ENABLED, FEATURE_LESSON_RESOURCES_ENABLED } from '../../config/features.js';
import { LESSON_HTML_DRIVE_MAX_BYTES } from '../../config/lessonHtmlDrive.js';
import { formatLessonHtmlDriveBadge } from '../../lib/lessonHtmlDrive.js';
import { CURRICULUM_FINAL_MODES } from '../../constants/index.js';
import { resolveProgramSubjectMeta } from '../../lib/subjectGroups.js';
import {
  LESSON_PRESENTATION_PRESET_LEGACY,
  hasRenderableLessonHtml,
} from '../../lib/lessonHtml.js';
import { hasRelativeImageUrl } from './prepareLessonForHtmlEditor.js';

const LESSON_HTML_IMPORT_MAX_BYTES = FEATURE_DRIVE_LESSON_HTML_ENABLED
  ? LESSON_HTML_DRIVE_MAX_BYTES
  : 750 * 1024;

export function ProgramFormModal({ initial, programs = [], saving, onClose, onSave }) {
  const [form, setForm] = useState(initial);
  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const groupNames = [...new Set(programs.map((item) => resolveProgramSubjectMeta(item.id, item).label).filter(Boolean))];
  const levelNames = [...new Set(programs.map((item) => String(item.level || '').trim()).filter(Boolean))];

  return (
    <Modal
      open
      busy={saving}
      onClose={onClose}
      title={initial._isNew ? 'Tạo chương trình học' : 'Sửa thông tin chương trình'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Huỷ
          </Button>
          <Button onClick={() => onSave(form)} loading={saving}>
            {initial._isNew ? 'Tạo chương trình' : 'Lưu'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {initial._isNew && (
          <Field label="Mã chương trình (ID)" required>
            <Input
              value={form.id}
              onChange={(e) => update('id', e.target.value)}
              placeholder="vd: scratch-co-ban"
            />
          </Field>
        )}
        <Field label="Tên chương trình" required>
          <Input value={form.name} onChange={(e) => update('name', e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nhóm chương trình" required>
            <Input
              list="program-group-names"
              value={form.subject}
              onChange={(event) => update('subject', event.target.value)}
              placeholder="Tên nhóm mới hoặc nhóm có sẵn"
            />
          </Field>
          <Field label="Trình độ">
            <Input
              list="program-level-names"
              value={form.level}
              onChange={(event) => update('level', event.target.value)}
              placeholder="Tự đặt, ví dụ Basic"
            />
          </Field>
        </div>
        <datalist id="program-group-names">
          {groupNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <datalist id="program-level-names">
          {levelNames.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <Field label="Mô tả">
          <Textarea
            rows={3}
            value={form.description}
            onChange={(e) => update('description', e.target.value)}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Tổng số buổi">
            <Input
              type="number"
              min="1"
              max="100"
              value={form.totalSessionCount}
              onChange={(e) => update('totalSessionCount', e.target.value)}
            />
          </Field>
          <Field label="Buổi kết thúc kiến thức">
            <Input
              type="number"
              min="0"
              max="100"
              value={form.knowledgePhaseEndSession}
              onChange={(e) => update('knowledgePhaseEndSession', e.target.value)}
            />
          </Field>
          <Field label="Hình thức cuối khóa">
            <Select value={form.finalMode} onChange={(e) => update('finalMode', e.target.value)}>
              {CURRICULUM_FINAL_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-700">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => update('active', e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
          />
          <span className="text-sm text-slate-700 dark:text-slate-200">
            Kích hoạt (học sinh mới xem được bài giảng)
          </span>
        </label>
      </div>
    </Modal>
  );
}

export function LessonPreviewPane({ form }) {
  const gallery = Array.isArray(form.images) ? form.images.filter((img) => img?.secureUrl) : [];
  const heroUrl = form.bannerImage?.secureUrl || form.coverImage?.secureUrl;
  return (
    <div className="max-h-[65vh] overflow-y-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-950">
      <div className="border-b border-slate-200 px-4 py-4 dark:border-slate-700 sm:px-5">
        <Badge tone="brand">Buổi {form.sessionNumber || 1}</Badge>
        <h1 className="mt-2 text-xl font-bold text-slate-800 dark:text-slate-50 sm:text-2xl">
          {form.title || 'Chưa có tiêu đề'}
        </h1>
      </div>
      <div className="p-4 sm:p-5">
        {heroUrl && (
          <img
            src={heroUrl}
            alt=""
            className="mb-4 aspect-[2/1] h-auto w-full rounded-xl bg-slate-100 object-contain dark:bg-slate-800"
          />
        )}
        {gallery.length > 0 && (
          <div className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {gallery.map((img, i) => (
              <img
                key={img.secureUrl || i}
                src={img.secureUrl}
                alt={img.alt || ''}
                className="aspect-video w-full rounded-xl bg-slate-100 object-contain dark:bg-slate-800"
              />
            ))}
          </div>
        )}
        <LessonContent
          format={form.contentRenderFormat ?? form.contentFormat}
          content={form.content}
        />
        {form.exercise && form.exerciseVisible && (
          <div className="mt-5 rounded-xl bg-amber-50 p-4 dark:bg-amber-500/10">
            <p className="mb-2 font-semibold text-amber-700 dark:text-amber-300">Bài tập</p>
            <LessonContent
              format={form.exerciseRenderFormat ?? form.contentFormat}
              content={form.exercise}
            />
          </div>
        )}
      </div>
    </div>
  );
}

const PREVIEW_VIEWPORTS = Object.freeze([
  { value: '375', label: '375', Icon: Smartphone, widthClass: 'w-[375px]' },
  { value: '768', label: '768', Icon: Tablet, widthClass: 'w-[768px]' },
  { value: '1200', label: '1200', Icon: Monitor, widthClass: 'w-[1200px]' },
  { value: 'full', label: 'Toàn vùng', Icon: Monitor, widthClass: 'w-full' },
]);

export function LessonPreviewWorkspace({ form }) {
  const [viewport, setViewport] = useState('full');
  const selectedViewport =
    PREVIEW_VIEWPORTS.find((option) => option.value === viewport) ?? PREVIEW_VIEWPORTS.at(-1);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">Xem trước học sinh</p>
        <div
          className="flex flex-wrap gap-1 rounded-lg bg-soft p-1"
          role="group"
          aria-label="Kích thước vùng xem trước"
        >
          {PREVIEW_VIEWPORTS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setViewport(value)}
              aria-pressed={viewport === value}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                viewport === value
                  ? 'bg-white text-slate-800 shadow-sm dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="overflow-x-auto rounded-xl bg-slate-100 p-2 sm:p-3 dark:bg-slate-800/60">
        <div
          className={`${selectedViewport.widthClass} mx-auto min-w-0 transition-[width] duration-200`}
          data-preview-width={selectedViewport.value}
        >
          <LessonPreviewPane form={form} />
        </div>
      </div>
    </div>
  );
}


export function HtmlSourceField({ label, value, onChange, onImport, rows, placeholder, drivePointer }) {
  const toast = useToast();
  const textareaId = useId();
  const fileInputRef = useRef(null);
  const containsRelativeImageUrl = useMemo(() => hasRelativeImageUrl(value), [value]);

  const handleImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    if (!lowerName.endsWith('.html') && !lowerName.endsWith('.htm')) {
      toast.error('Vui lòng chọn file .html hoặc .htm.');
      return;
    }
    if (file.size > LESSON_HTML_IMPORT_MAX_BYTES) {
      toast.error(
        FEATURE_DRIVE_LESSON_HTML_ENABLED
          ? 'File HTML vượt quá 2 MiB. Hãy rút gọn hoặc bỏ ảnh nhúng base64.'
          : 'File HTML vượt quá giới hạn 750 KiB.',
      );
      return;
    }
    try {
      const source = await file.text();
      if (!hasRenderableLessonHtml(source)) {
        toast.error(
          'File không có nội dung tĩnh có thể hiển thị. Hãy thêm nội dung trong <body>; script và iframe không được chạy.',
        );
        return;
      }
      onChange(source);
      onImport?.(source);
      toast.success(
        `Đã đọc ${file.name}. Đang mở xem trước. Bấm Áp dụng, sau đó Lưu thay đổi để ghi lên hệ thống.`,
      );
      if (hasRelativeImageUrl(source)) {
        toast.info(
          'File có đường dẫn ảnh tương đối. Hãy dùng URL ảnh đầy đủ hoặc data:image; hệ thống không tự tải thư mục ảnh đi kèm.',
          6500,
        );
      }
    } catch {
      toast.error('Không thể đọc file HTML này.');
    }
  };

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={textareaId} className="label-base mb-0">
          {label}
        </label>
        {drivePointer ? (
          <Badge tone="slate">{formatLessonHtmlDriveBadge(drivePointer)}</Badge>
        ) : null}
        <Button size="sm" onClick={() => fileInputRef.current?.click()}>
          <Upload className="h-3.5 w-3.5" />
          Nhập file HTML
        </Button>
      </div>
      <Textarea
        id={textareaId}
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="font-mono text-sm"
        spellCheck={false}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept=".html,.htm,text/html"
        className="hidden"
        onChange={handleImport}
      />
      {containsRelativeImageUrl && (
        <p
          role="note"
          className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
        >
          Có đường dẫn ảnh tương đối (kể cả file .svg). Hãy dùng URL https đầy đủ, nhúng
          <code>&lt;svg&gt;</code> trực tiếp, hoặc <code>data:image</code> (PNG/JPEG/SVG);
          hệ thống chỉ nhập một file HTML và không tải thư mục ảnh đi kèm.
        </p>
      )}
    </div>
  );
}

export function LessonEditor({ lesson, programId, onClose, onApply, onResourcesSynced }) {
  const toast = useToast();
  const [form, setForm] = useState({
    ...lesson,
    resources: Array.isArray(lesson.resources) ? lesson.resources : [],
    presentationPreset: LESSON_PRESENTATION_PRESET_LEGACY,
  });
  const [previewTab, setPreviewTab] = useState('edit');
  const update = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  const handleApply = () => {
    if (String(form.content || '').trim() && !hasRenderableLessonHtml(form.content)) {
      toast.error(
        'Bài giảng không còn nội dung tĩnh sau khi loại script/iframe. Chưa áp dụng thay đổi.',
      );
      return;
    }
    if (String(form.exercise || '').trim() && !hasRenderableLessonHtml(form.exercise)) {
      toast.error(
        'Bài tập không còn nội dung tĩnh sau khi loại script/iframe. Chưa áp dụng thay đổi.',
      );
      return;
    }
    onApply({
      ...form,
      contentFormat: 'html',
      contentRenderFormat: 'html',
      exerciseRenderFormat: 'html',
      presentationPreset: LESSON_PRESENTATION_PRESET_LEGACY,
      content: form.content,
      exercise: form.exercise,
      sessionNumber: Number(form.sessionNumber) || 1,
      resources: form.resources || [],
    });
  };

  const handleHtmlImport = () => {
    update('presentationPreset', LESSON_PRESENTATION_PRESET_LEGACY);
    setPreviewTab('preview');
  };

  const editFields = (
    <div className="space-y-4">
      <HtmlSourceField
        label="Nội dung bài giảng (HTML)"
        rows={18}
        value={form.content}
        onChange={(value) => update('content', value)}
        onImport={() => handleHtmlImport()}
        placeholder="Nhập file .html hoặc dán HTML vào đây."
        drivePointer={form.lectureHtmlDrive}
      />
      <HtmlSourceField
        label="Bài tập (HTML)"
        rows={10}
        value={form.exercise}
        onChange={(value) => update('exercise', value)}
        onImport={() => handleHtmlImport()}
        placeholder="Nhập file .html bài tập hoặc dán HTML vào đây."
        drivePointer={form.exerciseHtmlDrive}
      />
    </div>
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={lesson._isNew ? 'Thêm bài giảng' : 'Soạn bài giảng'}
      size="full"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Huỷ
          </Button>
          <Button onClick={handleApply}>Áp dụng</Button>
        </>
      }
    >
      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <Field label="Buổi số" required>
          <Input
            type="number"
            min="1"
            max="50"
            value={form.sessionNumber}
            onChange={(e) => update('sessionNumber', e.target.value)}
          />
        </Field>
        <Field label="Tiêu đề buổi học" required>
          <Input value={form.title} onChange={(e) => update('title', e.target.value)} />
        </Field>
      </div>

      <div className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <ImageUpload
            label="Ảnh banner"
            value={form.bannerImage}
            onChange={(v) => update('bannerImage', v)}
          />
          <ImageUpload
            label="Ảnh bìa"
            value={form.coverImage}
            onChange={(v) => update('coverImage', v)}
          />
          <ImageGalleryUpload
            label="Ảnh minh họa"
            value={form.images}
            onChange={(v) => update('images', v)}
          />
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 px-3.5 py-3 dark:border-slate-700">
            <input
              type="checkbox"
              checked={form.exerciseVisible}
              onChange={(e) => update('exerciseVisible', e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
            />
            <span className="text-sm text-slate-700 dark:text-slate-200">
              Hiển thị bài tập cho học sinh
            </span>
          </label>
        </div>

        {FEATURE_LESSON_RESOURCES_ENABLED && (
          <LessonResourcesField
            programId={programId}
            lessonId={lesson.id}
            sessionNumber={Number(form.sessionNumber) || 1}
            value={form.resources}
            onChange={(resources) => update('resources', resources)}
            onSynced={(resources) => onResourcesSynced?.(lesson.id, resources)}
          />
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-1 rounded-lg bg-soft p-1">
            <button
              type="button"
              onClick={() => setPreviewTab('edit')}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                previewTab === 'edit' ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
              }`}
            >
              Soạn nội dung
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('preview')}
              className={`flex-1 rounded-md px-3 py-1.5 text-sm font-medium transition ${
                previewTab === 'preview' ? 'bg-white shadow-sm dark:bg-slate-900' : 'text-slate-500'
              }`}
            >
              Xem trước
            </button>
          </div>

          {previewTab === 'edit' ? editFields : <LessonPreviewWorkspace form={form} />}
        </div>
      </div>
    </Modal>
  );
}

