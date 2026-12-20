// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../ui/components/Toast.jsx';

const submitProjectName = vi.hoisted(() => vi.fn(async () => 'ignored'));
vi.mock('../../services/students.service.js', () => ({ submitProjectName }));

import { ProjectNameSetup } from './ProjectNameSetup.jsx';

let container;
let root;

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  submitProjectName.mockClear();
});

afterEach(async () => {
  await act(async () => root.unmount());
  container.remove();
  localStorage.clear();
  delete globalThis.IS_REACT_ACT_ENVIRONMENT;
});

async function setValue(el, value) {
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

describe('ProjectNameSetup', () => {
  it('answers a proposal neutrally, keeps the text, and stores no device receipt', async () => {
    await act(async () => {
      root.render(createElement(ToastProvider, null, createElement(ProjectNameSetup, {
        student: { id: 's1', fullName: 'An' },
        classCode: 'WEB1',
      })));
    });
    const [name, topic] = container.querySelectorAll('input');
    const [problem, features] = container.querySelectorAll('textarea');
    await setValue(name, 'Website thư viện');
    await setValue(topic, 'Quản lý sách');
    await setValue(problem, 'Lớp khó tìm sách, web giúp tra nhanh.');
    await setValue(features, 'Tìm sách, mượn sách, trả sách.');
    await act(async () => {
      container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });

    expect(submitProjectName).toHaveBeenCalledTimes(1);
    const text = document.body.textContent;
    expect(text).toContain('Yêu cầu đã được tiếp nhận để kiểm tra');
    for (const word of ['Đã gửi', 'đã gửi', 'Đã lưu', 'đã lưu', 'thành công']) expect(text).not.toContain(word);
    expect(name.value).toBe('Website thư viện');
    expect(Object.keys(localStorage).filter((key) => key.startsWith('hungtran-receipt:'))).toEqual([]);
  });
});
