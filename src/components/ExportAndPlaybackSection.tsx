import React, { useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Archive,
  FileAudio,
  Trash2,
  Loader2,
} from 'lucide-react';
import { SlideItem, formatDuration, formatFileSize } from '../data/slides';
import { StoredSlideAudio } from '../utils/audioStorage';

interface ExportAndPlaybackSectionProps {
  slides: SlideItem[];
  audioMap: Record<number, StoredSlideAudio>;
  playingSlideId: number | null;
  isPlaying: boolean;
  isContinuousMode: boolean;
  playbackTime: number;
  playbackDuration: number;
  isExportingZip: boolean;
  isMergingWav: boolean;
  onStartContinuous: () => void;
  onTogglePlayCurrent: () => void;
  onStepSlide: (direction: -1 | 1) => void;
  onExportZip: () => void;
  onExportMergedWav: () => void;
  onClearAll: () => void;
}

export const ExportAndPlaybackSection: React.FC<ExportAndPlaybackSectionProps> = ({
  slides,
  audioMap,
  playingSlideId,
  isPlaying,
  isContinuousMode,
  playbackTime,
  playbackDuration,
  isExportingZip,
  isMergingWav,
  onStartContinuous,
  onTogglePlayCurrent,
  onStepSlide,
  onExportZip,
  onExportMergedWav,
  onClearAll,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  const readySlides = slides.filter((s) => Boolean(audioMap[s.id]));
  const readyCount = readySlides.length;
  const totalBytes = readySlides.reduce((acc, s) => acc + (audioMap[s.id]?.sizeBytes ?? 0), 0);
  const totalDurationSec = readySlides.reduce((acc, s) => acc + (audioMap[s.id]?.durationSec ?? 0), 0);

  const activeSlideIndex = Math.max(
    0,
    slides.findIndex((s) => s.id === (playingSlideId ?? readySlides[0]?.id ?? slides[0]?.id))
  );
  const activeSlide = slides[activeSlideIndex] ?? slides[0];
  const activeSlideCode = `Slide ${String(activeSlideIndex + 1).padStart(2, '0')}`;

  return (
    <section id="xuat-am-thanh" className="scroll-mt-24 py-14 border-t border-[#E2DCD0]">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Continuous Presentation Preview */}
        <div
          id="trinh-phat-lien-tuc"
          className="scroll-mt-24 lg:col-span-6 bg-white border border-[#E2DCD0] rounded-lg p-6 sm:p-8 flex flex-col justify-between"
        >
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#6B655D]">
              Nghe thử liền mạch
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] text-balance">
              Trình phát toàn bộ bài thuyết trình
            </h2>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              Kiểm tra độ đồng nhất về cao độ, nhịp thở và ngữ điệu xứ Nghệ khi chuyển tiếp tự động qua tất cả {slides.length} slide.
            </p>

            {readyCount > 0 && activeSlide ? (
              <div className="mt-6 pt-5 border-t border-[#EFECE5]">
                <div className="flex items-center justify-between text-xs text-[#6B655D]">
                  <span className="font-mono text-[#78350F] tabular-nums">
                    {activeSlideCode}
                  </span>
                  <span className="font-mono tabular-nums">
                    {isPlaying || playingSlideId
                      ? `${formatDuration(playbackTime)} / ${formatDuration(playbackDuration || audioMap[activeSlide.id]?.durationSec || 0)}`
                      : `Tổng ${formatDuration(totalDurationSec)}`}
                  </span>
                </div>
                <p className="mt-1.5 font-serif text-lg font-medium text-[#1C1917] truncate">
                  {activeSlide.title}
                </p>

                <div className="mt-4 h-1.5 w-full rounded-full bg-[#EFECE5] overflow-hidden">
                  <div
                    className="h-full bg-[#78350F] transition-all duration-150"
                    style={{
                      width: `${
                        playbackDuration > 0
                          ? Math.min(100, (playbackTime / playbackDuration) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
            ) : (
              <p className="mt-6 pt-5 border-t border-[#EFECE5] text-sm text-[#6B655D]">
                Hãy tạo ít nhất một file âm thanh ở danh sách phía trên để kích hoạt trình phát liên tục.
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={isContinuousMode && isPlaying ? onTogglePlayCurrent : onStartContinuous}
              disabled={readyCount === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
            >
              {isContinuousMode && isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Tạm dừng</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Phát liên tục ({readyCount} slide)</span>
                </>
              )}
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onStepSlide(-1)}
                disabled={readyCount < 2}
                aria-label="Chuyển về slide trước"
                className="p-2.5 rounded-md border border-[#D6CEBE] text-[#44403C] hover:bg-[#F5F2EB] transition-colors disabled:opacity-40"
              >
                <SkipBack className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onStepSlide(1)}
                disabled={readyCount < 2}
                aria-label="Chuyển sang slide tiếp theo"
                className="p-2.5 rounded-md border border-[#D6CEBE] text-[#44403C] hover:bg-[#F5F2EB] transition-colors disabled:opacity-40"
              >
                <SkipForward className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        {/* Export Suite */}
        <div className="lg:col-span-6 bg-white border border-[#E2DCD0] rounded-lg p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-[0.14em] text-[#6B655D]">
              Đóng gói & Tải xuống
            </p>
            <h2 className="mt-2 font-serif text-2xl font-semibold text-[#1C1917] text-balance">
              Xuất bộ file âm thanh cho PowerPoint / Canva
            </h2>
            <p className="mt-2 text-sm text-[#57534E] leading-relaxed">
              Tải trọn bộ từng file <span className="font-mono text-[#1C1917]">.WAV</span> đã đặt tên theo thứ tự slide kèm kịch bản đọc, hoặc ghép thành một file thuyết trình duy nhất có khoảng nghỉ 1,2 giây giữa các trang.
            </p>

            <div className="mt-6 pt-5 border-t border-[#EFECE5] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6B655D] font-mono tabular-nums">
              <span>Đã sẵn sàng: {readyCount}/{slides.length} slide</span>
              <span aria-hidden="true">·</span>
              <span>Tổng thời lượng: {formatDuration(totalDurationSec)}</span>
              <span aria-hidden="true">·</span>
              <span>Dung lượng: {formatFileSize(totalBytes)}</span>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onExportZip}
                disabled={readyCount === 0 || isExportingZip}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1C1917] rounded-md hover:bg-[#292524] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                {isExportingZip ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Archive className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Tải tất cả file rời (.ZIP)</span>
              </button>

              <button
                type="button"
                onClick={onExportMergedWav}
                disabled={readyCount === 0 || isMergingWav}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0 disabled:opacity-40"
              >
                {isMergingWav ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <FileAudio className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Ghép 1 file tổng (.WAV)</span>
              </button>
            </div>

            {readyCount > 0 && (
              <div className="pt-2 flex items-center gap-3">
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 text-xs text-[#6B655D] hover:text-[#991B1B] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Xóa các bản thu đã lưu trên trình duyệt</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-3 text-xs">
                    <span className="text-[#991B1B]">Xóa toàn bộ {readyCount} file đã tạo?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearAll();
                        setConfirmClear(false);
                      }}
                      className="font-semibold text-[#991B1B] underline underline-offset-2 whitespace-nowrap shrink-0"
                    >
                      Xác nhận xóa
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0"
                    >
                      Giữ lại
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
