export const EVENT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Bản nháp",
  UPCOMING: "Sắp diễn ra",
  OPEN: "Đang mở",
  PAUSED: "Tạm dừng",
  CLOSED: "Đã đóng",
  CANCELLED: "Đã lưu trữ",
  COMPLETED: "Hoàn tất",
};

export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  NOT_CHECKED_IN: "Chưa điểm danh vào",
  CHECKED_IN: "Đã điểm danh vào",
  COMPLETED: "Hoàn tất",
  MISSING_CHECKOUT: "Thiếu điểm danh ra",
  FLAGGED: "Bị gắn cờ",
  REJECTED: "Bị từ chối",
  ADMIN_REVIEWED: "Quản trị viên đã xem xét",
};

export const EVIDENCE_STAGE_LABELS: Record<string, string> = {
  CHECK_IN: "Điểm danh vào",
  CHECK_OUT: "Điểm danh ra",
};

export const EVIDENCE_REVIEW_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ duyệt",
  REVIEWED: "Đã xem xét",
  FLAGGED: "Bị gắn cờ",
  APPROVED: "Đã duyệt",
  REJECTED: "Bị từ chối",
};

export const VERIFICATION_STATUS_LABELS: Record<string, string> = {
  PASSED: "Đạt",
  FAILED: "Không đạt",
  PENDING: "Chờ xác thực",
  SKIPPED: "Bỏ qua",
};

export const USER_STATUS_LABELS: Record<string, string> = {
  active: "Đang hoạt động",
  suspended: "Tạm khóa",
  disabled: "Vô hiệu hóa",
};

export const ACCESS_TYPE_LABELS: Record<string, string> = {
  PUBLIC: "Công khai",
  ACCESS_CODE: "Mã truy cập",
  LOGIN_REQUIRED: "Yêu cầu đăng nhập",
};

export function labelOf(map: Record<string, string>, value: string | null | undefined, fallback = "—"): string {
  if (!value) return fallback;
  return map[value] ?? value.replace(/_/g, " ");
}
