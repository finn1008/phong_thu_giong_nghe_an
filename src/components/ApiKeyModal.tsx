import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Trash2,
  X,
} from 'lucide-react';

export const GOOGLE_AI_STUDIO_API_KEY_URL = 'https://aistudio.google.com/apikey';

interface ApiKeyModalProps {
  open: boolean;
  currentApiKey: string;
  hasServerApiKey: boolean | null;
  onSave: (apiKey: string) => void;
  onClear: () => void;
  onClose: () => void;
}

function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 8) return '••••••••';
  return `${trimmed.slice(0, 4)}••••••••${trimmed.slice(-4)}`;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({
  open,
  currentApiKey,
  hasServerApiKey,
  onSave,
  onClear,
  onClose,
}) => {
  const [draftKey, setDraftKey] = useState(currentApiKey);
  const [showKey, setShowKey] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setDraftKey(currentApiKey);
      setShowKey(false);
      setInputError(null);
    }
  }, [open, currentApiKey]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleaned = draftKey.trim();
    if (!cleaned) {
      setInputError('Vui lòng nhập Gemini API key trước khi lưu.');
      return;
    }
    if (/\s/.test(cleaned)) {
      setInputError('API key không được chứa khoảng trắng. Vui lòng kiểm tra lại.');
      return;
    }
    setInputError(null);
    onSave(cleaned);
  };

  const handleClearKey = () => {
    setDraftKey('');
    setInputError(null);
    onClear();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1C1917]/50 backdrop-blur-[2px]"
    >
      <div className="w-full max-w-lg bg-white border border-[#E2DCD0] rounded-lg p-6 shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 w-9 h-9 rounded-md bg-[#EFECE5] border border-[#E2DCD0] flex items-center justify-center text-[#78350F] shrink-0">
              <KeyRound className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3
                id="api-key-modal-title"
                className="font-serif text-xl font-semibold text-[#1C1917] leading-snug"
              >
                Lấy &amp; Nhập Gemini API Key
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#57534E]">
                Chọn nhập API key sẵn có hoặc mở Google AI Studio để tạo khóa miễn phí.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại API key"
            className="p-1 text-[#6B655D] hover:text-[#1C1917] transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Current key status */}
        <div className="mt-4 px-3.5 py-2.5 rounded-md border text-xs flex items-center gap-2 bg-[#FAF8F4] border-[#E2DCD0] text-[#44403C]">
          {currentApiKey ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#1F5A46] shrink-0" aria-hidden="true" />
              <span>
                Đang sử dụng API key cá nhân:{' '}
                <span className="font-mono font-medium text-[#1C1917]">
                  {maskApiKey(currentApiKey)}
                </span>
              </span>
            </>
          ) : hasServerApiKey ? (
            <>
              <Check className="w-3.5 h-3.5 text-[#1F5A46] shrink-0" aria-hidden="true" />
              <span>
                Máy chủ đã có sẵn API key mặc định. Bạn vẫn có thể nhập API key riêng bên dưới.
              </span>
            </>
          ) : (
            <>
              <AlertCircle className="w-3.5 h-3.5 text-[#9A3412] shrink-0" aria-hidden="true" />
              <span>
                Chưa có API key. Vui lòng nhập API key hoặc lấy từ Google AI Studio để tạo âm thanh.
              </span>
            </>
          )}
        </div>

        {/* Option 1: API Key Input */}
        <form onSubmit={handleSubmit} className="mt-5 p-4 rounded-lg border border-[#E2DCD0] bg-[#FAF8F4]">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="gemini-api-key-input"
              className="text-xs font-semibold uppercase tracking-[0.06em] text-[#78350F]"
            >
              Lựa chọn 1 · Nhập API key
            </label>
            {currentApiKey && (
              <button
                type="button"
                onClick={handleClearKey}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#991B1B] hover:underline underline-offset-2"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>Xóa key đã lưu</span>
              </button>
            )}
          </div>

          <div className="mt-2.5 relative">
            <input
              id="gemini-api-key-input"
              type={showKey ? 'text' : 'password'}
              value={draftKey}
              onChange={(e) => {
                setDraftKey(e.target.value);
                if (inputError) setInputError(null);
              }}
              placeholder="Dán Gemini API key tại đây (ví dụ: AIzaSy...)"
              autoComplete="off"
              spellCheck={false}
              autoFocus
              className="w-full rounded-md border border-[#D6CEBE] bg-white pl-3.5 pr-10 py-2.5 text-sm font-mono text-[#1C1917] placeholder:font-sans placeholder:text-[#8C8479] focus:border-[#78350F] focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setShowKey((prev) => !prev)}
              aria-label={showKey ? 'Ẩn API key' : 'Hiện API key'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B655D] hover:text-[#1C1917] transition-colors"
            >
              {showKey ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {inputError && (
            <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-[#991B1B]">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{inputError}</span>
            </p>
          )}

          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-[11px] text-[#6B655D]">
              Key chỉ dùng để gửi yêu cầu tạo giọng đọc cho bạn.
            </span>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lưu API key</span>
            </button>
          </div>
        </form>

        {/* Divider */}
        <div className="my-4 flex items-center gap-3 text-[11px] uppercase tracking-wider text-[#8C8479]">
          <div className="h-px flex-1 bg-[#E2DCD0]" />
          <span>hoặc</span>
          <div className="h-px flex-1 bg-[#E2DCD0]" />
        </div>

        {/* Option 2: Navigate to Google AI Studio */}
        <div className="p-4 rounded-lg border border-[#E2DCD0] bg-white">
          <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#78350F]">
            Lựa chọn 2 · Lấy API từ Google AI Studio
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#57534E]">
            Nhấn nút bên dưới để mở Google AI Studio, chọn{' '}
            <span className="font-medium text-[#1C1917]">Create API key</span> rồi sao chép và dán vào ô ở trên.
          </p>
          <div className="mt-3">
            <a
              href={GOOGLE_AI_STUDIO_API_KEY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D6CEBE] rounded-md hover:bg-[#EFECE5] hover:border-[#78350F] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#78350F]" aria-hidden="true" />
              <span>Đi tới Google AI Studio để lấy API key</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
