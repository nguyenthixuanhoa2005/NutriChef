const TECHNICAL_PATTERNS = [
  /https?:\/\//i,
  /ngrok/i,
  /localhost/i,
  /127\.0\.0\.1/i,
  /econnrefused/i,
  /etimedout/i,
  /enotfound/i,
  /network request failed/i,
  /failed to fetch/i,
  /prisma/i,
  /\bsql\b/i,
  /postgres/i,
  /syntaxerror/i,
  /unexpected token/i,
  /typeerror/i,
  /referenceerror/i,
  /stack/i,
  /exception/i,
  /ai[-_ ]?service/i,
  /\bbackend\b/i,
  /\bserver\b/i,
  /\bhttp\s*[45]\d\d\b/i,
  /cloudinary/i,
  /app\.json/i,
  /expoclientid/i,
  /expo\.owner/i,
  /refresh token/i,
];

export const getFriendlyErrorMessage = (
  error,
  fallback = 'Đã có sự cố xảy ra. Vui lòng thử lại sau.'
) => {
  const status = Number(error?.status || error?.statusCode || 0);
  const raw = String(
    typeof error === 'string' ? error : error?.message || ''
  ).trim();

  if (!raw) {
    return fallback;
  }

  const lower = raw.toLowerCase();
  if (
    lower.includes('network request failed') ||
    lower.includes('failed to fetch') ||
    lower.includes('timeout') ||
    lower.includes('kết nối mạng') ||
    lower.includes('khong ket noi duoc api')
  ) {
    return 'Không thể kết nối mạng. Vui lòng kiểm tra Wi-Fi hoặc 4G và thử lại.';
  }

  if (status >= 500) {
    return fallback;
  }

  if (TECHNICAL_PATTERNS.some((pattern) => pattern.test(raw))) {
    return fallback;
  }

  return raw;
};
