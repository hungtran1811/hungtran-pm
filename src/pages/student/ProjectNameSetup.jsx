import { useEffect, useState } from 'react';
import { ChevronDown, FolderKanban, Send } from 'lucide-react';
import { Button } from '../../ui/components/Button.jsx';
import { Field, Input, Textarea } from '../../ui/components/Field.jsx';
import { useToast } from '../../ui/components/Toast.jsx';
import { submitProjectName } from '../../services/students.service.js';
import { formatDateTime, getErrorMessage } from '../../lib/firestore.js';
import { readReceipts } from '../../lib/studentDeviceReceipts.js';

function lastProposalAt(classCode, studentId) {
  return readReceipts(classCode, studentId)
    .filter((row) => row.kind === 'proposal')
    .reduce((latest, row) => (row.at > latest ? row.at : latest), '');
}

/** Same form for every student: the portal must not know whether a proposal is missing, pending or approved. */
export function ProjectNameSetup({ student, classCode }) {
  const toast = useToast();
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [problem, setProblem] = useState('');
  const [features, setFeatures] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sentAt, setSentAt] = useState(() => lastProposalAt(classCode, student.id));
  const [open, setOpen] = useState(() => !lastProposalAt(classCode, student.id));

  useEffect(() => {
    const at = lastProposalAt(classCode, student.id);
    setSentAt(at);
    setOpen(!at);
    setName('');
    setTopic('');
    setProblem('');
    setFeatures('');
  }, [classCode, student.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await submitProjectName(student.id, {
        classCode,
        studentName: student.fullName,
        projectName: name,
        projectTopic: topic,
        projectProblemSolution: problem,
        projectPlannedFeatures: features,
      });
      toast.success('Đã gửi đề xuất tới giáo viên.');
      setSentAt(lastProposalAt(classCode, student.id) || new Date().toISOString());
      setOpen(false);
      setName('');
      setTopic('');
      setProblem('');
      setFeatures('');
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mb-3">
      <details
        open={open}
        onToggle={(e) => setOpen(e.currentTarget.open)}
        className="card group overflow-hidden border-brand-200 shadow-md dark:border-brand-500/30"
      >
        <summary className="flex cursor-pointer list-none items-start gap-3 border-b border-brand-100 bg-gradient-to-r from-brand-50 to-white px-4 py-3 dark:border-brand-500/20 dark:from-brand-500/10 dark:to-slate-900">
          <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
            <FolderKanban className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold text-slate-800 dark:text-slate-100">Đề xuất sản phẩm cá nhân</span>
            <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">
              {sentAt ? `Máy này đã gửi đề xuất lúc ${formatDateTime(sentAt)}` : 'Gửi tên và ý tưởng dự án để giáo viên duyệt.'}
            </span>
          </span>
          <ChevronDown className="mt-2 h-4 w-4 shrink-0 text-slate-500 transition group-open:rotate-180" aria-hidden="true" />
        </summary>

        <form onSubmit={handleSubmit} className="space-y-3 p-4">
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600 dark:bg-slate-800/60 dark:text-slate-300">
            Giáo viên duyệt đề xuất và báo kết quả trên lớp. Nếu em đã gửi đề xuất trước đó, gửi lại chỉ được ghi nhận khi giáo viên yêu cầu em sửa. Muốn đổi tên, em báo giáo viên.
          </p>
          <Field label="Tên dự án" required>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ví dụ: Website quản lý thư viện lớp"
              maxLength={80}
            />
          </Field>

          <Field label="Chủ đề" required>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Ví dụ: Quản lý sách / Theo dõi thói quen học tập"
              maxLength={120}
            />
          </Field>

          <Field label="Vấn đề — cách giải quyết" required>
            <Textarea
              rows={6}
              value={problem}
              onChange={(e) => setProblem(e.target.value)}
              placeholder="Ai gặp khó khăn gì? Sản phẩm của bạn giúp họ như thế nào?"
              maxLength={800}
              className="min-h-36"
            />
          </Field>

          <Field label="Các tính năng dự kiến" required>
            <Textarea
              rows={6}
              value={features}
              onChange={(e) => setFeatures(e.target.value)}
              placeholder="Liệt kê 3–5 tính năng chính bạn dự định làm (mỗi dòng một ý)."
              maxLength={800}
              className="min-h-36"
            />
          </Field>

          <Button type="submit" className="w-full min-h-11" loading={submitting}>
            <Send className="h-4 w-4" />
            Gửi đề xuất dự án
          </Button>
        </form>
      </details>
    </div>
  );
}
