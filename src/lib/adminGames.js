export function adminGameCards({ spyEnabled = false } = {}) {
  const cards = [
    { id: 'random-student', title: 'Quay tên', detail: 'Chọn ngẫu nhiên một học sinh' },
    { id: 'card-flip', title: 'Lật bài', detail: 'Lật thẻ trong lớp' },
    { id: 'mystery-box', title: 'Hộp bí ẩn', detail: 'Câu hỏi và thử thách' },
    { id: 'number-guess', title: 'Đoán số', detail: 'Trò chơi suy luận số' },
  ];
  if (spyEnabled) {
    cards.push({
      id: 'spy-game',
      title: 'Truy tìm gián điệp',
      detail: 'Học sinh tham gia từ cổng riêng',
    });
  }
  return cards;
}
