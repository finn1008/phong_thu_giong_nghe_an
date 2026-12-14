import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  Download,
  RotateCcw,
  Volume2,
  Loader2,
  Pencil,
  Check,
  X,
  AlertCircle,
  Undo2,
  Trash2,
  Type,
} from 'lucide-react';
import {
  SlideItem,
  VOICE_PERSONAS,
  VoicePersonaGender,
  buildSlideFileName,
  countVietnameseWords,
  estimateReadingSeconds,
  formatDuration,
  formatFileSize,
} from '../data/slides';
import { StoredSlideAudio } from '../utils/audioStorage';
import { computeWaveformPeaks } from '../utils/wavUtils';

interface SlideAudioCardProps {
  slide: SlideItem;
  orderNumber: number;
  scriptText: string;
  selectedGender: VoicePersonaGender;
  audioRecord?: StoredSlideAudio;
  isGenerating: boolean;
  isBatchRunning: boolean;
  errorMessage?: string;
  isCurrentlyPlaying: boolean;
  playbackTime: number;
  playbackDuration: number;
  playbackRate: number;
  canDelete: boolean;
  autoFocusEdit?: boolean;
  onGenerate: (slideId: number) => void;
  onPlayToggle: (slideId: number) => void;
  onSeek: (slideId: number, seconds: number) => void;
  onDownload: (slideId: number) => void;
  onScriptChange: (slideId: number, newText: string) => void;
  onRename: (slideId: number, newTitle: string) => void;
  onDelete: (slideId: number) => void;
  onRateChange: (rate: number) => void;
}

export const SlideAudioCard: React.FC<SlideAudioCardProps> = ({
  slide,
  orderNumber,
  scriptText,
  selectedGender,
  audioRecord,
  isGenerating,
  isBatchRunning,
  errorMessage,
  isCurrentlyPlaying,
  playbackTime,
  playbackDuration,
  playbackRate,
  canDelete,
  autoFocusEdit = false,
  onGenerate,
  onPlayToggle,
  onSeek,
  onDownload,
  onScriptChange,
  onRename,
  onDelete,
  onRateChange,
}) => {
  const [isEditingScript, setIsEditingScript] = useState(autoFocusEdit);
  const [draftText, setDraftText] = useState(scriptText);

  const [isRenaming, setIsRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(slide.title);

  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!isEditingScript) {
      setDraftText(scriptText);
    }
  }, [scriptText, isEditingScript]);

  useEffect(() => {
    if (!isRenaming) {
      setDraftTitle(slide.title);
    }
  }, [slide.title, isRenaming]);

  const displayCode = `Slide ${String(orderNumber).padStart(2, '0')}`;
  const computedFileName = useMemo(
    () => buildSlideFileName(orderNumber, slide.title),
    [orderNumber, slide.title]
  );

  const wordCount = useMemo(() => countVietnameseWords(scriptText), [scriptText]);
  const estimatedSec = useMemo(() => estimateReadingSeconds(scriptText), [scriptText]);

  const peaks = useMemo(() => {
    if (!audioRecord?.audioBase64) return [];
    return computeWaveformPeaks(audioRecord.audioBase64, 52);
  }, [audioRecord?.audioBase64]);

  const recordedGender: VoicePersonaGender = audioRecord?.personaGender ?? 'female';
  const isPersonaMismatched = Boolean(audioRecord && recordedGender !== selectedGender);

  const isTextModifiedFromAudio = Boolean(
    audioRecord && audioRecord.textSnapshot.trim() !== scriptText.trim()
  );
  const isTextModifiedFromDefault =
    !slide.isCustom && scriptText.trim() !== slide.defaultText.trim();

  const totalDuration =
    isCurrentlyPlaying && playbackDuration > 0
      ? playbackDuration
      : audioRecord?.durationSec ?? estimatedSec;
  const activeTime = isCurrentlyPlaying ? playbackTime : 0;
  const progressRatio = totalDuration > 0 ? Math.min(1, activeTime / totalDuration) : 0;

  const handleOpenEditScript = () => {
    setDraftText(scriptText);
    setIsEditingScript(true);
  };

  const handleSaveEditScript = () => {
    onScriptChange(slide.id, draftText.trim());
    setIsEditingScript(false);
  };

  const handleRestoreDefault = () => {
    setDraftText(slide.defaultText);
    onScriptChange(slide.id, slide.defaultText);
    setIsEditingScript(false);
  };

  const handleOpenRename = () => {
    setDraftTitle(slide.title);
    setIsRenaming(true);
  };

  const handleSaveRename = () => {
    const trimmed = draftTitle.trim();
    if (trimmed.length > 0) {
      onRename(slide.id, trimmed);
    }
    setIsRenaming(false);
  };

  const handleWaveformClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRecord || totalDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const ratio = clickX / rect.width;
    onSeek(slide.id, ratio * totalDuration);
  };

  const needsUpdate = isTextModifiedFromAudio || isPersonaMismatched;
  const statusText = isGenerating
    ? 'Đang tạo âm thanh...'
    : errorMessage
      ? 'Gặp lỗi khi tạo'
      : audioRecord
        ? needsUpdate
          ? 'Đã tạo · Cần cập nhật lại'
          : `Đã sẵn sàng (${VOICE_PERSONAS[recordedGender].shortLabel})`
        : 'Chưa tạo âm thanh';

  return (
    <article
      id={`slide-${slide.id}`}
      className="scroll-mt-24 bg-white border border-[#E2DCD0] rounded-lg p-6 sm:p-8 transition-colors duration-150"
    >
      {/* Top quiet unboxed metadata & inline controls row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EFECE5]">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655D] font-sans">
          <span className="font-mono font-medium text-[#78350F] tabular-nums">{displayCode}</span>
          <span aria-hidden="true">·</span>
          <span>{slide.sectionLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{wordCount} từ</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">
            {audioRecord ? formatDuration(audioRecord.durationSec) : `~${formatDuration(estimatedSec)}`}
          </span>
          <span aria-hidden="true">·</span>
          <span
            className={
              errorMessage
                ? 'text-[#991B1B] font-medium'
                : audioRecord && !needsUpdate
                  ? 'text-[#1F5A46] font-medium'
                  : isGenerating || needsUpdate
                    ? 'text-[#78350F] font-medium'
                    : 'text-[#6B655D]'
            }
          >
            {statusText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {!isRenaming && (
            <button
              type="button"
              onClick={handleOpenRename}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Type className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đổi tên</span>
            </button>
          )}

          {!isEditingScript && (
            <button
              type="button"
              onClick={handleOpenEditScript}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sửa lời</span>
            </button>
          )}

          {isTextModifiedFromDefault && !isEditingScript && (
            <button
              type="button"
              onClick={handleRestoreDefault}
              disabled={isGenerating}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#78350F] hover:text-[#52260B] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Bản gốc</span>
            </button>
          )}

          {canDelete && !confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              disabled={isGenerating || isBatchRunning}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B655D] hover:text-[#991B1B] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xóa</span>
            </button>
          )}

          {confirmDelete && (
            <div className="inline-flex items-center gap-2 text-xs">
              <span className="text-[#991B1B] font-medium">Xóa slide này?</span>
              <button
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  onDelete(slide.id);
                }}
                className="font-semibold text-[#991B1B] underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Xác nhận
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0"
              >
                Hủy
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Editorial Heading & Content */}
      <div className="mt-5">
        {isRenaming ? (
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={`rename-slide-${slide.id}`} className="sr-only">
              Đổi tên {displayCode}
            </label>
            <input
              id={`rename-slide-${slide.id}`}
              type="text"
              value={draftTitle}
              autoFocus
              onChange={(e) => setDraftTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSaveRename();
                if (e.key === 'Escape') setIsRenaming(false);
              }}
              placeholder="Nhập tên mới cho slide..."
              className="flex-1 min-w-[220px] rounded-md border border-[#78350F] bg-[#FAF8F4] px-3 py-1.5 font-serif text-lg sm:text-xl font-semibold text-[#1C1917] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSaveRename}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lưu tên</span>
            </button>
            <button
              type="button"
              onClick={() => setIsRenaming(false)}
              className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-[#57534E] border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hủy</span>
            </button>
          </div>
        ) : (
          <h3 className="font-serif text-xl sm:text-2xl font-semibold text-[#1C1917] leading-snug text-balance">
            {slide.title}
          </h3>
        )}

        {isEditingScript ? (
          <div className="mt-4 space-y-3">
            <label htmlFor={`editor-slide-${slide.id}`} className="sr-only">
              Chỉnh sửa lời thuyết minh {displayCode}
            </label>
            <textarea
              id={`editor-slide-${slide.id}`}
              value={draftText}
              onChange={(e) => setDraftText(e.target.value)}
              placeholder="Nhập lời thuyết minh nguyên văn cho slide này..."
              rows={6}
              className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] p-4 text-[15px] leading-relaxed text-[#1C1917] focus:border-[#78350F] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs text-[#6B655D] tabular-nums">
                {countVietnameseWords(draftText)} từ · Ước tính {formatDuration(estimateReadingSeconds(draftText))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingScript(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hủy</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveEditScript}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0"
                >
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Lưu lời đọc</span>
                </button>
              </div>
            </div>
          </div>
        ) : scriptText.trim().length > 0 ? (
          <p className="mt-3.5 text-[15.5px] leading-[1.78] text-[#292524] max-w-prose">
            {scriptText}
          </p>
        ) : (
          <div className="mt-3.5 flex flex-wrap items-center gap-3 text-sm text-[#6B655D]">
            <span>Slide này chưa có lời thuyết minh.</span>
            <button
              type="button"
              onClick={handleOpenEditScript}
              className="font-medium text-[#78350F] underline underline-offset-2"
            >
              Nhập lời thuyết minh ngay
            </button>
          </div>
        )}
      </div>

      {/* Inline Error Alert */}
      {errorMessage && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-2.5 px-4 py-3 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B]"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="flex-1">
            <p>{errorMessage}</p>
          </div>
        </div>
      )}

      {/* Outdated audio reminder after script edit or character switch */}
      {!isGenerating && isPersonaMismatched && (
        <p className="mt-4 text-xs text-[#9A3412]">
          Bản thu hiện tại đang là giọng {VOICE_PERSONAS[recordedGender].shortLabel}. Nhấn &ldquo;Tạo lại&rdquo; để đồng bộ sang nhân vật {VOICE_PERSONAS[selectedGender].shortLabel}.
        </p>
      )}
      {!isGenerating && !isPersonaMismatched && isTextModifiedFromAudio && (
        <p className="mt-4 text-xs text-[#9A3412]">
          Lời thuyết minh vừa được chỉnh sửa. Nhấn &ldquo;Tạo lại&rdquo; để đồng bộ file âm thanh với nội dung mới.
        </p>
      )}

      {/* Audio Control Footer */}
      <div className="mt-6 pt-5 border-t border-[#EFECE5]">
        {audioRecord && !isGenerating ? (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={() => onPlayToggle(slide.id)}
                aria-label={isCurrentlyPlaying ? `Tạm dừng ${displayCode}` : `Phát ${displayCode}`}
                className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-[#78350F] text-white hover:bg-[#5B270A] transition-colors shrink-0"
              >
                {isCurrentlyPlaying ? (
                  <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" aria-hidden="true" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                <div
                  role="slider"
                  tabIndex={0}
                  aria-label={`Thanh tiến độ âm thanh ${displayCode}`}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(totalDuration)}
                  aria-valuenow={Math.round(activeTime)}
                  onClick={handleWaveformClick}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowRight') onSeek(slide.id, Math.min(totalDuration, activeTime + 3));
                    if (e.key === 'ArrowLeft') onSeek(slide.id, Math.max(0, activeTime - 3));
                  }}
                  className="h-11 flex items-center gap-[3px] cursor-pointer select-none py-1"
                >
                  {peaks.map((peak, index) => {
                    const barRatio = (index + 0.5) / peaks.length;
                    const isPassed = barRatio <= progressRatio;
                    return (
                      <div
                        key={index}
                        className="flex-1 rounded-full transition-colors duration-100"
                        style={{
                          height: `${Math.max(16, Math.round(peak * 100))}%`,
                          backgroundColor: isPassed ? '#78350F' : '#DDD6C9',
                        }}
                      />
                    );
                  })}
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] font-mono text-[#6B655D] tabular-nums">
                  <span>
                    {formatDuration(activeTime)} / {formatDuration(totalDuration)}
                  </span>
                  <span className="truncate ml-3">
                    {computedFileName} · {formatFileSize(audioRecord.sizeBytes)}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex items-center gap-1.5 text-xs text-[#6B655D]">
                <span>Tốc độ nghe thử:</span>
                {[0.9, 1.0, 1.1].map((rate) => (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => onRateChange(rate)}
                    className={`px-2 py-1 rounded text-xs font-mono tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                      playbackRate === rate
                        ? 'bg-[#EFECE5] text-[#1C1917] font-medium'
                        : 'text-[#6B655D] hover:text-[#1C1917]'
                    }`}
                  >
                    {rate.toFixed(1)}x
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onGenerate(slide.id)}
                  disabled={isBatchRunning || scriptText.trim().length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#44403C] border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tạo lại</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDownload(slide.id)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#1C1917] rounded-md hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tải file .WAV</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 text-xs text-[#6B655D] min-w-0">
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 text-[#78350F] animate-spin shrink-0" aria-hidden="true" />
                  <span className="text-[#78350F] font-medium">
                    Đang tạo giọng {VOICE_PERSONAS[selectedGender].shortLabel} cho {displayCode}...
                  </span>
                </>
              ) : (
                <>
                  <Volume2 className="w-4 h-4 text-[#8C8479] shrink-0" aria-hidden="true" />
                  <span className="font-mono truncate">{computedFileName}</span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onGenerate(slide.id)}
              disabled={isGenerating || isBatchRunning || scriptText.trim().length === 0}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Đang tạo...</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tạo âm thanh slide này</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </article>
  );
};
