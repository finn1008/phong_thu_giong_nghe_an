import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  Square,
  Archive,
  Play,
  Pause,
  Loader2,
  Check,
  AlertCircle,
  Plus,
  RotateCcw,
  FilePlus2,
  KeyRound,
} from 'lucide-react';
import {
  DEFAULT_PROJECT_NAME,
  INITIAL_SLIDES,
  SlideItem,
  VOICE_PERSONAS,
  VoicePersonaGender,
  buildSlideFileName,
  countVietnameseWords,
  estimateReadingSeconds,
  formatDuration,
  toSafeFileSlug,
} from './data/slides';
import {
  StoredSlideAudio,
  clearAllStoredAudio,
  clearStoredGeminiApiKey,
  deleteStoredAudio,
  loadAllStoredAudio,
  loadProjectName,
  loadSavedScripts,
  loadSavedSlides,
  loadSelectedPersona,
  loadStoredGeminiApiKey,
  saveProjectName,
  saveScriptsMap,
  saveSelectedPersona,
  saveSlidesList,
  saveStoredAudio,
  saveStoredGeminiApiKey,
} from './utils/audioStorage';
import {
  base64ToWavBlob,
  exportSlidesAsZip,
  mergeWavBase64List,
  triggerBrowserDownload,
} from './utils/wavUtils';
import { SlideAudioCard } from './components/SlideAudioCard';
import { VoicePersonaSection } from './components/VoicePersonaSection';
import { ExportAndPlaybackSection } from './components/ExportAndPlaybackSection';
import { ApiKeyModal } from './components/ApiKeyModal';
import { generateSlideSpeechClientSide } from './services/geminiTtsClient';

type SlideFilter = 'all' | 'ready' | 'pending';

const HERO_STUDIO_ILLUSTRATION = `${import.meta.env.BASE_URL}src/assets/images/nghe_an_voice_studio_hero_1797221684809.jpg`;

function buildInitialScriptMap(slideList: SlideItem[]): Record<number, string> {
  const map: Record<number, string> = {};
  for (const s of slideList) {
    map[s.id] = s.defaultText;
  }
  return map;
}

export default function App() {
  // Active workspace state (stored locally in the user's own browser only; zero remote user tracking)
  const [projectName, setProjectName] = useState<string>(() =>
    loadProjectName(DEFAULT_PROJECT_NAME)
  );
  const [slides, setSlides] = useState<SlideItem[]>(() => loadSavedSlides(INITIAL_SLIDES));
  const [scripts, setScripts] = useState<Record<number, string>>(() =>
    loadSavedScripts(buildInitialScriptMap(INITIAL_SLIDES))
  );
  const [selectedGender, setSelectedGender] = useState<VoicePersonaGender>(() =>
    loadSelectedPersona()
  );

  const [newlyAddedSlideId, setNewlyAddedSlideId] = useState<number | null>(null);
  const [confirmNewProject, setConfirmNewProject] = useState(false);
  const [audioMap, setAudioMap] = useState<Record<number, StoredSlideAudio>>({});
  const [generatingSlideId, setGeneratingSlideId] = useState<number | null>(null);
  const [isBatchRunning, setIsBatchRunning] = useState(false);
  const [batchStatusText, setBatchStatusText] = useState<string | null>(null);
  const [errorMap, setErrorMap] = useState<Record<number, string>>({});
  const [filter, setFilter] = useState<SlideFilter>('all');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  // Audio playback state
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const cancelBatchRef = useRef(false);
  const isContinuousRef = useRef(false);

  const [playingSlideId, setPlayingSlideId] = useState<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isContinuousMode, setIsContinuousMode] = useState(false);
  const [playbackTime, setPlaybackTime] = useState(0);
  const [playbackDuration, setPlaybackDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1.0);

  const [isExportingZip, setIsExportingZip] = useState(false);
  const [isMergingWav, setIsMergingWav] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  // User-supplied Gemini API key & backend mode state
  const [userApiKey, setUserApiKey] = useState<string>(() => loadStoredGeminiApiKey());
  const [hasBackend, setHasBackend] = useState<boolean | null>(null);
  const [hasServerApiKey, setHasServerApiKey] = useState<boolean | null>(null);
  const [isApiKeyModalOpen, setIsApiKeyModalOpen] = useState(false);

  const activePersona = VOICE_PERSONAS[selectedGender];

  // Refs synced for async callbacks
  const slidesRef = useRef(slides);
  slidesRef.current = slides;
  const audioMapRef = useRef(audioMap);
  audioMapRef.current = audioMap;
  const playingSlideIdRef = useRef(playingSlideId);
  playingSlideIdRef.current = playingSlideId;
  const playbackRateRef = useRef(playbackRate);
  playbackRateRef.current = playbackRate;
  const selectedGenderRef = useRef(selectedGender);
  selectedGenderRef.current = selectedGender;
  const userApiKeyRef = useRef(userApiKey);
  userApiKeyRef.current = userApiKey;

  const stopPlayback = useCallback(() => {
    const audio = audioElRef.current;
    if (audio) {
      audio.pause();
      audio.currentTime = 0;
    }
    setIsPlaying(false);
    setPlayingSlideId(null);
    setPlaybackTime(0);
    setPlaybackDuration(0);
    setIsContinuousMode(false);
    isContinuousRef.current = false;
  }, []);

  // Load locally saved audio and detect whether an Express backend is running
  useEffect(() => {
    void loadAllStoredAudio().then((stored) => {
      if (Object.keys(stored).length > 0) {
        setAudioMap(stored);
      }
    });

    if (
      typeof window !== 'undefined' &&
      (window.location.protocol === 'file:' || window.location.hostname.endsWith('.github.io'))
    ) {
      setHasBackend(false);
      setHasServerApiKey(false);
      return;
    }

    fetch('/api/health')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          setHasBackend(false);
          setHasServerApiKey(false);
          return;
        }
        const data = (await res.json()) as { ok?: boolean; hasServerApiKey?: boolean };
        if (data && data.ok) {
          setHasBackend(true);
          setHasServerApiKey(Boolean(data.hasServerApiKey));
        } else {
          setHasBackend(false);
          setHasServerApiKey(false);
        }
      })
      .catch(() => {
        setHasBackend(false);
        setHasServerApiKey(false);
      });
  }, []);

  // Persist workspace locally in the user's browser only
  useEffect(() => {
    saveProjectName(projectName);
  }, [projectName]);

  useEffect(() => {
    saveSlidesList(slides);
  }, [slides]);

  useEffect(() => {
    saveScriptsMap(scripts);
  }, [scripts]);

  useEffect(() => {
    saveSelectedPersona(selectedGender);
  }, [selectedGender]);

  const handleSaveApiKey = useCallback((nextKey: string) => {
    const cleaned = nextKey.trim();
    saveStoredGeminiApiKey(cleaned);
    setUserApiKey(cleaned);
    userApiKeyRef.current = cleaned;
    setErrorMap({});
    setIsApiKeyModalOpen(false);
    setActionNotice(
      'Đã lưu Gemini API key. Bạn có thể tạo âm thanh và sử dụng ứng dụng bình thường ngay bây giờ.'
    );
  }, []);

  const handleClearApiKey = useCallback(() => {
    clearStoredGeminiApiKey();
    setUserApiKey('');
    userApiKeyRef.current = '';
    setActionNotice('Đã xóa Gemini API key cá nhân khỏi trình duyệt.');
  }, []);

  const playSlideById = useCallback((slideId: number, continuous: boolean) => {
    const record = audioMapRef.current[slideId];
    if (!record) return;

    let audio = audioElRef.current;
    if (!audio) {
      audio = new Audio();
      audioElRef.current = audio;

      audio.addEventListener('timeupdate', () => {
        setPlaybackTime(audio?.currentTime ?? 0);
      });
      audio.addEventListener('loadedmetadata', () => {
        setPlaybackDuration(audio?.duration ?? 0);
      });
      audio.addEventListener('ended', () => {
        const currentId = playingSlideIdRef.current;
        if (isContinuousRef.current && currentId !== null) {
          const orderedSlides = slidesRef.current;
          const currentIndex = orderedSlides.findIndex((s) => s.id === currentId);
          const nextReady = orderedSlides
            .slice(currentIndex + 1)
            .find((s) => Boolean(audioMapRef.current[s.id]));
          if (nextReady) {
            setTimeout(() => {
              if (isContinuousRef.current) {
                playSlideById(nextReady.id, true);
              }
            }, 650);
            return;
          }
        }
        setIsPlaying(false);
        setPlaybackTime(0);
        setIsContinuousMode(false);
        isContinuousRef.current = false;
      });
    }

    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
      activeObjectUrlRef.current = null;
    }

    const blob = base64ToWavBlob(record.audioBase64, record.mimeType || 'audio/wav');
    const url = URL.createObjectURL(blob);
    activeObjectUrlRef.current = url;

    audio.src = url;
    audio.playbackRate = playbackRateRef.current;
    setPlayingSlideId(slideId);
    setPlaybackTime(0);
    setPlaybackDuration(record.durationSec);
    setIsContinuousMode(continuous);
    isContinuousRef.current = continuous;

    audio
      .play()
      .then(() => {
        setIsPlaying(true);
      })
      .catch(() => {
        setIsPlaying(false);
      });
  }, []);

  useEffect(() => {
    return () => {
      if (audioElRef.current) {
        audioElRef.current.pause();
        audioElRef.current.src = '';
      }
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
    };
  }, []);

  const handlePlayToggle = useCallback(
    (slideId: number) => {
      const audio = audioElRef.current;
      if (playingSlideId === slideId && audio) {
        if (isPlaying) {
          audio.pause();
          setIsPlaying(false);
        } else {
          audio.playbackRate = playbackRate;
          audio.play().then(() => setIsPlaying(true)).catch(() => {});
        }
        return;
      }
      playSlideById(slideId, false);
    },
    [playingSlideId, isPlaying, playbackRate, playSlideById]
  );

  const handleSeek = useCallback(
    (slideId: number, seconds: number) => {
      if (playingSlideId !== slideId) {
        playSlideById(slideId, false);
        setTimeout(() => {
          if (audioElRef.current) {
            audioElRef.current.currentTime = seconds;
            setPlaybackTime(seconds);
          }
        }, 80);
        return;
      }
      if (audioElRef.current) {
        audioElRef.current.currentTime = seconds;
        setPlaybackTime(seconds);
      }
    },
    [playingSlideId, playSlideById]
  );

  const handleRateChange = useCallback((rate: number) => {
    setPlaybackRate(rate);
    if (audioElRef.current) {
      audioElRef.current.playbackRate = rate;
    }
  }, []);

  const handleStartContinuous = useCallback(() => {
    const firstReady = slides.find((s) => Boolean(audioMap[s.id]));
    if (!firstReady) return;
    playSlideById(firstReady.id, true);
  }, [slides, audioMap, playSlideById]);

  const handleTogglePlayCurrent = useCallback(() => {
    const audio = audioElRef.current;
    if (!audio || playingSlideId === null) {
      handleStartContinuous();
      return;
    }
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [isPlaying, playingSlideId, handleStartContinuous]);

  const handleStepSlide = useCallback(
    (direction: -1 | 1) => {
      const readyIds = slides.filter((s) => Boolean(audioMap[s.id])).map((s) => s.id);
      if (readyIds.length === 0) return;
      const currentIdx = playingSlideId !== null ? readyIds.indexOf(playingSlideId) : -1;
      const nextIdx =
        currentIdx === -1
          ? 0
          : (currentIdx + direction + readyIds.length) % readyIds.length;
      playSlideById(readyIds[nextIdx], isContinuousMode);
    },
    [slides, audioMap, playingSlideId, isContinuousMode, playSlideById]
  );

  const handleSelectGender = useCallback(
    (gender: VoicePersonaGender) => {
      if (isBatchRunning) return;
      setSelectedGender(gender);
      setActionNotice(
        `Đã chọn nhân vật chính: ${VOICE_PERSONAS[gender].roleName}. Các thông số vùng miền, tính cách, tốc độ và quy tắc đồng nhất vẫn giữ nguyên.`
      );
    },
    [isBatchRunning]
  );

  const generateSingleSlide = useCallback(
    async (slideId: number): Promise<boolean> => {
      const customApiKey = userApiKeyRef.current.trim();
      if (!customApiKey && hasServerApiKey === false) {
        setErrorMap((prev) => ({
          ...prev,
          [slideId]:
            'Chưa có Gemini API key. Vui lòng nhấn nút "Lấy API key" để nhập khóa API hoặc lấy từ Google AI Studio.',
        }));
        setIsApiKeyModalOpen(true);
        return false;
      }

      const text = (scripts[slideId] ?? '').trim();
      if (!text) {
        setErrorMap((prev) => ({
          ...prev,
          [slideId]: 'Vui lòng nhập nội dung lời thuyết minh trước khi tạo âm thanh.',
        }));
        return false;
      }

      const gender = selectedGenderRef.current;
      const persona = VOICE_PERSONAS[gender];

      setGeneratingSlideId(slideId);
      setErrorMap((prev) => {
        const next = { ...prev };
        delete next[slideId];
        return next;
      });

      try {
        let resultData: {
          audioBase64?: string;
          mimeType?: string;
          durationSec?: number;
          sizeBytes?: number;
          voiceName?: string;
        };

        if (hasBackend === false) {
          resultData = await generateSlideSpeechClientSide(text, gender, customApiKey);
        } else {
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (customApiKey) {
            headers['x-gemini-api-key'] = customApiKey;
          }

          const response = await fetch('/api/tts/generate', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              slideId,
              text,
              personaGender: gender,
            }),
          });

          const contentType = response.headers.get('content-type') || '';
          if (response.status === 404 || (!contentType.includes('application/json') && response.status >= 400)) {
            setHasBackend(false);
            setHasServerApiKey(false);
            if (!customApiKey) {
              setIsApiKeyModalOpen(true);
              throw new Error(
                'Chưa có Gemini API key. Vui lòng nhấn nút "Lấy API key" để nhập khóa API hoặc lấy từ Google AI Studio.'
              );
            }
            resultData = await generateSlideSpeechClientSide(text, gender, customApiKey);
          } else {
            const data = await response.json().catch(() => ({}));
            if (data?.code === 'MISSING_API_KEY') {
              setIsApiKeyModalOpen(true);
            }
            if (!response.ok || !data.audioBase64) {
              throw new Error(
                data.error || `Máy chủ trả về mã lỗi ${response.status} khi tạo âm thanh.`
              );
            }
            resultData = data;
          }
        }

        if (!resultData.audioBase64) {
          throw new Error('Không nhận được dữ liệu âm thanh từ dịch vụ Gemini.');
        }

        const record: StoredSlideAudio = {
          slideId,
          audioBase64: resultData.audioBase64,
          mimeType: resultData.mimeType || 'audio/wav',
          durationSec:
            typeof resultData.durationSec === 'number'
              ? resultData.durationSec
              : estimateReadingSeconds(text),
          sizeBytes: typeof resultData.sizeBytes === 'number' ? resultData.sizeBytes : 0,
          voiceName: resultData.voiceName || persona.baseVoiceId,
          personaGender: gender,
          generatedAt: Date.now(),
          textSnapshot: text,
        };

        setAudioMap((prev) => ({ ...prev, [slideId]: record }));
        void saveStoredAudio(record);
        return true;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối đến dịch vụ tạo âm thanh. Vui lòng thử lại.';
        setErrorMap((prev) => ({ ...prev, [slideId]: message }));
        return false;
      } finally {
        setGeneratingSlideId((prev) => (prev === slideId ? null : prev));
      }
    },
    [scripts, hasBackend, hasServerApiKey]
  );

  const handleGenerateAll = useCallback(
    async (onlyPendingOrStale = false) => {
      if (isBatchRunning) return;

      if (!userApiKeyRef.current.trim() && hasServerApiKey === false) {
        setActionNotice(
          'Chưa có Gemini API key. Vui lòng nhập API key của bạn hoặc lấy miễn phí từ Google AI Studio.'
        );
        setIsApiKeyModalOpen(true);
        return;
      }

      cancelBatchRef.current = false;
      setIsBatchRunning(true);
      setActionNotice(null);

      const targetGender = selectedGenderRef.current;
      const currentSlides = slidesRef.current;

      const queue = currentSlides.filter((s) => {
        const text = (scripts[s.id] ?? '').trim();
        if (!text) return false;
        if (!onlyPendingOrStale) return true;
        const existing = audioMapRef.current[s.id];
        if (!existing) return true;
        const existingGender = existing.personaGender ?? 'female';
        if (existingGender !== targetGender) return true;
        return existing.textSnapshot.trim() !== text;
      });

      if (queue.length === 0) {
        setIsBatchRunning(false);
        setActionNotice(
          `Tất cả ${currentSlides.length} slide đã có âm thanh mới nhất với giọng ${VOICE_PERSONAS[targetGender].shortLabel}.`
        );
        return;
      }

      let successCount = 0;
      for (let i = 0; i < queue.length; i++) {
        if (cancelBatchRef.current) {
          setBatchStatusText(`Đã dừng tiến trình (${successCount}/${queue.length} slide hoàn tất).`);
          break;
        }
        const slide = queue[i];
        const orderIndex = currentSlides.findIndex((item) => item.id === slide.id) + 1;
        const codeLabel = `Slide ${String(orderIndex).padStart(2, '0')}`;
        setBatchStatusText(`Đang tạo ${codeLabel} (${i + 1}/${queue.length}): ${slide.title}`);
        const ok = await generateSingleSlide(slide.id);
        if (ok) {
          successCount++;
        }
      }

      setIsBatchRunning(false);
      if (!cancelBatchRef.current) {
        setBatchStatusText(null);
        setActionNotice(
          successCount === queue.length
            ? `Đã tạo hoàn chỉnh ${successCount} file âm thanh với nhân vật ${VOICE_PERSONAS[targetGender].roleName}. Bạn có thể nghe thử hoặc tải về dưới dạng .WAV / .ZIP.`
            : `Hoàn tất ${successCount}/${queue.length} slide. Các slide gặp lỗi có thể nhấn "Tạo lại" trực tiếp.`
        );
      }
    },
    [isBatchRunning, scripts, hasServerApiKey, generateSingleSlide]
  );

  const handleStopBatch = useCallback(() => {
    cancelBatchRef.current = true;
  }, []);

  const handleAddSlide = useCallback(() => {
    const maxId = slides.reduce((max, s) => Math.max(max, s.id), 0);
    const nextId = maxId + 1;
    const nextOrder = slides.length + 1;
    const defaultTitle = `Nội dung slide ${nextOrder}`;
    const newSlide: SlideItem = {
      id: nextId,
      code: `Slide ${String(nextOrder).padStart(2, '0')}`,
      sectionLabel: `Trang ${nextOrder}`,
      title: defaultTitle,
      fileName: buildSlideFileName(nextOrder, defaultTitle),
      defaultText: '',
      isCustom: true,
    };

    setSlides((prev) => [...prev, newSlide]);
    setScripts((prev) => ({ ...prev, [nextId]: '' }));
    setNewlyAddedSlideId(nextId);
    setFilter('all');
    setActionNotice(
      `Đã thêm Slide ${String(nextOrder).padStart(2, '0')}. Bạn có thể đổi tên và nhập lời thuyết minh ngay bên dưới.`
    );

    setTimeout(() => {
      const el = document.getElementById(`slide-${nextId}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  }, [slides]);

  const handleStartNewProject = useCallback(async () => {
    stopPlayback();
    const firstSlide: SlideItem = {
      id: 1,
      code: 'Slide 01',
      sectionLabel: 'Trang 1',
      title: 'Trang mở đầu',
      fileName: buildSlideFileName(1, 'Trang mở đầu'),
      defaultText: '',
      isCustom: true,
    };
    setProjectName('Dự án thuyết minh mới');
    setSlides([firstSlide]);
    setScripts({ 1: '' });
    setAudioMap({});
    setErrorMap({});
    setNewlyAddedSlideId(1);
    setFilter('all');
    setConfirmNewProject(false);
    await clearAllStoredAudio();
    setActionNotice('Đã khởi tạo dự án mới trống. Bạn có thể đặt tên dự án, đổi tên slide và nhập nội dung mới.');
  }, [stopPlayback]);

  const handleRenameSlide = useCallback((slideId: number, newTitle: string) => {
    setSlides((prev) =>
      prev.map((slide, idx) =>
        slide.id === slideId
          ? {
              ...slide,
              title: newTitle,
              fileName: buildSlideFileName(idx + 1, newTitle),
            }
          : slide
      )
    );
    setActionNotice(`Đã đổi tên slide thành "${newTitle}".`);
  }, []);

  const handleDeleteSlide = useCallback(
    async (slideId: number) => {
      if (playingSlideId === slideId) {
        stopPlayback();
      }
      setSlides((prev) => prev.filter((s) => s.id !== slideId));
      setScripts((prev) => {
        const next = { ...prev };
        delete next[slideId];
        return next;
      });
      setAudioMap((prev) => {
        const next = { ...prev };
        delete next[slideId];
        return next;
      });
      setErrorMap((prev) => {
        const next = { ...prev };
        delete next[slideId];
        return next;
      });
      await deleteStoredAudio(slideId);
      setActionNotice('Đã xóa slide và cập nhật lại số thứ tự danh sách.');
    },
    [playingSlideId, stopPlayback]
  );

  const handleRestoreDefaultSlides = useCallback(() => {
    stopPlayback();
    setProjectName(DEFAULT_PROJECT_NAME);
    setSlides(INITIAL_SLIDES);
    setScripts(buildInitialScriptMap(INITIAL_SLIDES));
    setNewlyAddedSlideId(null);
    setFilter('all');
    setActionNotice('Đã khôi phục bộ 9 slide mẫu ban đầu.');
  }, [stopPlayback]);

  const handleDownloadSlide = useCallback(
    (slideId: number) => {
      const orderIndex = slides.findIndex((s) => s.id === slideId);
      const slide = slides[orderIndex];
      const record = audioMap[slideId];
      if (!slide || !record) return;
      const blob = base64ToWavBlob(record.audioBase64, record.mimeType || 'audio/wav');
      const fileName = buildSlideFileName(orderIndex + 1, slide.title);
      triggerBrowserDownload(blob, fileName);
    },
    [slides, audioMap]
  );

  const handleExportZip = useCallback(async () => {
    const readyItems = slides
      .map((s, idx) => ({ slide: s, orderNumber: idx + 1 }))
      .filter(({ slide }) => Boolean(audioMap[slide.id]))
      .map(({ slide, orderNumber }) => ({
        fileName: buildSlideFileName(orderNumber, slide.title),
        title: slide.title,
        code: `Slide ${String(orderNumber).padStart(2, '0')}`,
        text: scripts[slide.id] ?? slide.defaultText,
        audioBase64: audioMap[slide.id].audioBase64,
      }));
    if (readyItems.length === 0) return;

    const cleanProjectName = projectName.trim() || 'Du an thuyet minh';
    const projectSlug = toSafeFileSlug(cleanProjectName, 6, 'Du_An_Thuyet_Minh');

    setIsExportingZip(true);
    try {
      const zipBlob = await exportSlidesAsZip(
        readyItems,
        activePersona.roleName,
        cleanProjectName,
        `${projectSlug}_Audio`
      );
      triggerBrowserDownload(zipBlob, `${projectSlug}_Audio.zip`);
      setActionNotice(`Đã tải xuống gói ZIP gồm ${readyItems.length} file âm thanh và kịch bản.`);
    } finally {
      setIsExportingZip(false);
    }
  }, [slides, audioMap, scripts, projectName, activePersona.roleName]);

  const handleExportMergedWav = useCallback(() => {
    const orderedBase64 = slides
      .filter((s) => Boolean(audioMap[s.id]))
      .map((s) => audioMap[s.id].audioBase64);
    if (orderedBase64.length === 0) return;

    const projectSlug = toSafeFileSlug(
      projectName.trim() || 'Du an thuyet minh',
      6,
      'Du_An_Thuyet_Minh'
    );

    setIsMergingWav(true);
    try {
      const mergedBlob = mergeWavBase64List(orderedBase64, 1.2);
      triggerBrowserDownload(mergedBlob, `${projectSlug}_Full.wav`);
      setActionNotice(`Đã ghép ${orderedBase64.length} slide thành một file WAV liền mạch.`);
    } finally {
      setIsMergingWav(false);
    }
  }, [slides, audioMap, projectName]);

  const handleClearAll = useCallback(async () => {
    stopPlayback();
    setAudioMap({});
    setErrorMap({});
    await clearAllStoredAudio();
    setActionNotice('Đã xóa toàn bộ bản thu trong phiên làm việc hiện tại.');
  }, [stopPlayback]);

  const handleScriptChange = useCallback((slideId: number, newText: string) => {
    setScripts((prev) => ({ ...prev, [slideId]: newText }));
  }, []);

  // Computed metrics
  const readyCount = useMemo(
    () => slides.filter((s) => Boolean(audioMap[s.id])).length,
    [slides, audioMap]
  );

  const staleOrPendingCount = useMemo(
    () =>
      slides.filter((s) => {
        const text = (scripts[s.id] ?? '').trim();
        if (!text) return false;
        const rec = audioMap[s.id];
        if (!rec) return true;
        const recGender = rec.personaGender ?? 'female';
        return recGender !== selectedGender || rec.textSnapshot.trim() !== text;
      }).length,
    [slides, scripts, audioMap, selectedGender]
  );

  const pendingCount = slides.length - readyCount;

  const totalWords = useMemo(
    () =>
      slides.reduce(
        (sum, s) => sum + countVietnameseWords(scripts[s.id] ?? s.defaultText),
        0
      ),
    [slides, scripts]
  );

  const totalDurationSec = useMemo(
    () =>
      slides.reduce((sum, s) => {
        const rec = audioMap[s.id];
        return (
          sum +
          (rec ? rec.durationSec : estimateReadingSeconds(scripts[s.id] ?? s.defaultText))
        );
      }, 0),
    [slides, audioMap, scripts]
  );

  const filteredSlides = useMemo(() => {
    const indexed = slides.map((slide, idx) => ({ slide, orderNumber: idx + 1 }));
    if (filter === 'ready') return indexed.filter(({ slide }) => Boolean(audioMap[slide.id]));
    if (filter === 'pending') return indexed.filter(({ slide }) => !audioMap[slide.id]);
    return indexed;
  }, [slides, filter, audioMap]);

  const isSlideListModified = useMemo(() => {
    if (slides.length !== INITIAL_SLIDES.length) return true;
    return slides.some(
      (s, i) => s.id !== INITIAL_SLIDES[i].id || s.title !== INITIAL_SLIDES[i].title
    );
  }, [slides]);

  const renderApiKeyButton = (compact = false) => (
    <button
      type="button"
      onClick={() => setIsApiKeyModalOpen(true)}
      className={`inline-flex items-center gap-1.5 font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-2.5 text-sm'
      } ${
        userApiKey
          ? 'bg-white text-[#1F5A46] border-[#B7D7CA] hover:bg-[#F3FAF7]'
          : hasServerApiKey === false
            ? 'bg-[#FEF7ED] text-[#78350F] border-[#D9B89C] hover:bg-[#FAEBDD]'
            : 'bg-white text-[#44403C] border-[#D6CEBE] hover:bg-[#F5F2EB] hover:text-[#1C1917]'
      }`}
    >
      <KeyRound className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} aria-hidden="true" />
      <span>Lấy API key</span>
      {userApiKey && (
        <span
          className="w-2 h-2 rounded-full bg-[#1F5A46]"
          title="Đã lưu API key cá nhân"
          aria-hidden="true"
        />
      )}
    </button>
  );

  return (
    <>
      <div id="top" className="min-h-screen bg-[#F8F6F1] text-[#1C1917]">
        {/* Strict 1-Row, 3-Zone Top Navigation Bar */}
        <header className="sticky top-0 z-30 bg-[#F8F6F1]/95 backdrop-blur-sm border-b border-[#E2DCD0]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 sm:gap-8">
            {/* Zone 1: Single-line Brand Wordmark */}
            <a
              href="#top"
              className="font-serif text-lg sm:text-xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
            >
              Phòng Thu Giọng Nghệ An
            </a>

            {/* Zone 2: Clean Single-Line Nav Links */}
            <nav
              aria-label="Điều hướng chính"
              className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57534E]"
            >
              <a
                href="#danh-sach-slide"
                className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                Danh sách Slide
              </a>
              <a
                href="#ho-so-giong-doc"
                className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                Hồ sơ giọng đọc
              </a>
              <a
                href="#xuat-am-thanh"
                className="hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0"
              >
                Xuất âm thanh
              </a>
            </nav>

            {/* Zone 3: API Key & Primary CTA */}
            <div className="flex items-center gap-2.5 shrink-0">
              {renderApiKeyButton(true)}
              {isBatchRunning ? (
                <button
                  type="button"
                  onClick={handleStopBatch}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#991B1B] rounded-md hover:bg-[#7F1D1D] transition-colors whitespace-nowrap shrink-0"
                >
                  <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                  <span>Dừng tạo</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleGenerateAll(staleOrPendingCount > 0 && readyCount > 0)}
                  disabled={slides.length === 0}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {staleOrPendingCount === 0
                      ? `Tạo lại cả ${slides.length} slide`
                      : readyCount > 0
                        ? `Tạo ${staleOrPendingCount} slide cần cập nhật`
                        : `Tạo tất cả ${slides.length} slide`}
                  </span>
                </button>
              )}
            </div>
          </div>
        </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Editorial Hero Split with Sunlit Nghe An Voice Studio Illustration */}
        <section className="pt-10 pb-10 lg:pt-14 lg:pb-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-7 flex flex-col justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[#6B655D]">
                  Phần mềm hỗ trợ thuyết minh slide · Không đăng nhập · Không thu thập dữ liệu
                </p>
                <h1 className="mt-3 font-serif text-3xl sm:text-4xl lg:text-[2.75rem] font-semibold text-[#1C1917] leading-[1.15] text-balance">
                  Tạo file âm thanh thuyết minh giọng Nghệ An
                </h1>
                <p className="mt-4 text-[15.5px] leading-[1.7] text-[#44403C] max-w-2xl">
                  Tạo bộ file âm thanh thuyết minh đồng nhất giọng học sinh lớp 6 người Nghệ An cho từng trang bài trình chiếu. Ứng dụng chạy như công cụ hỗ trợ độc lập ngay trên trình duyệt — không yêu cầu tài khoản, không thu thập dữ liệu người dùng; bạn chỉ cần nhập Gemini API key cá nhân để tạo, nghe thử và tải file <span className="font-mono text-[#1C1917]">.WAV</span> / <span className="font-mono text-[#1C1917]">.ZIP</span> về máy.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                {isBatchRunning ? (
                  <button
                    type="button"
                    onClick={handleStopBatch}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#991B1B] rounded-md hover:bg-[#7F1D1D] transition-colors whitespace-nowrap shrink-0"
                  >
                    <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                    <span>Dừng tiến trình tạo</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleGenerateAll(staleOrPendingCount > 0)}
                    disabled={slides.length === 0}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {staleOrPendingCount === 0
                        ? `Tạo lại toàn bộ ${slides.length} file`
                        : readyCount > 0
                          ? `Tạo ${staleOrPendingCount} slide cần cập nhật`
                          : `Tạo tất cả ${slides.length} file âm thanh`}
                    </span>
                  </button>
                )}

                {!userApiKey && renderApiKeyButton(false)}

                {readyCount > 0 && (
                  <>
                    <button
                      type="button"
                      onClick={
                        isContinuousMode && isPlaying
                          ? handleTogglePlayCurrent
                          : handleStartContinuous
                      }
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] bg-white border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
                    >
                      {isContinuousMode && isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" aria-hidden="true" />
                      ) : (
                        <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                      )}
                      <span>{isContinuousMode && isPlaying ? 'Tạm dừng' : 'Nghe liên tục'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleExportZip}
                      disabled={isExportingZip}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] bg-white border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                    >
                      {isExportingZip ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Archive className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>Tải bộ ZIP ({readyCount})</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Sunlit Nghe An Voiceover Desk Illustration */}
            <div className="lg:col-span-5 flex flex-col">
              <div className="aspect-[16/10] lg:aspect-auto lg:h-full min-h-[240px] w-full overflow-hidden rounded-lg bg-[#EFECE5] border border-[#DDD5C7]">
                {!heroImgFailed ? (
                  <img
                    src={HERO_STUDIO_ILLUSTRATION}
                    alt="Minh họa góc thu âm thuyết minh bên khung cửa sổ nhìn ra miền quê Nghệ An xanh mát với micro thu âm, sổ kịch bản và sóng âm nhẹ nhàng"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="h-full w-full flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-[#F3EFE6] to-[#E5DDD0]">
                    <Volume2 className="w-8 h-8 text-[#78350F]/70 mb-2" aria-hidden="true" />
                    <span className="font-serif text-base text-[#44403C]">
                      Phòng thu thuyết minh giọng Nghệ An
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-Width Project & Narrator Control Bar */}
          <div className="mt-8 bg-white border border-[#E2DCD0] rounded-lg p-5 sm:p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-end">
              <div className="lg:col-span-5">
                <label
                  htmlFor="project-name-input"
                  className="block text-xs font-medium text-[#57534E] mb-1.5"
                >
                  Tên dự án hiện tại (dùng cho tên file ZIP / WAV tải về)
                </label>
                <input
                  id="project-name-input"
                  type="text"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Nhập tên dự án thuyết trình..."
                  className="w-full rounded-md border border-[#D6CEBE] bg-[#FAF8F4] px-3.5 py-2 text-sm font-medium text-[#1C1917] focus:border-[#78350F] focus:outline-none"
                />
              </div>

              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#57534E] mb-1.5">
                  Nhân vật chính xuyên suốt tất cả slide
                </p>
                <div
                  role="radiogroup"
                  aria-label="Chọn nhân vật đọc chính"
                  className="grid grid-cols-2 gap-1.5 p-1 bg-[#EFECE5] rounded-lg"
                >
                  {(['female', 'male'] as const).map((genderKey) => {
                    const isSelected = selectedGender === genderKey;
                    return (
                      <button
                        key={genderKey}
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        disabled={isBatchRunning}
                        onClick={() => handleSelectGender(genderKey)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                          isSelected
                            ? 'bg-white text-[#1C1917] shadow-xs'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {genderKey === 'female' ? 'Nữ lớp 6 · Nghệ An' : 'Nam lớp 6 · Nghệ An'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="lg:col-span-2 flex lg:justify-end">
                {!confirmNewProject ? (
                  <button
                    type="button"
                    onClick={() => setConfirmNewProject(true)}
                    disabled={isBatchRunning}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#57534E] border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                  >
                    <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Dự án mới trống</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => void handleStartNewProject()}
                      className="font-semibold text-[#991B1B] underline underline-offset-2 whitespace-nowrap shrink-0"
                    >
                      Xác nhận tạo mới
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmNewProject(false)}
                      className="text-[#57534E] hover:text-[#1C1917] whitespace-nowrap shrink-0"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Operational Summary Strip */}
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border-y border-[#E2DCD0] divide-y lg:divide-y-0 lg:divide-x divide-[#E2DCD0]">
            <div className="py-4 pr-4">
              <p className="text-xs text-[#6B655D]">Tiến độ âm thanh</p>
              <p className="mt-1 font-mono text-lg font-medium text-[#1C1917] tabular-nums">
                {readyCount} / {slides.length} slide
              </p>
            </div>
            <div className="py-4 lg:px-6">
              <p className="text-xs text-[#6B655D]">
                Tổng thời lượng {readyCount === slides.length && slides.length > 0 ? 'thực tế' : 'ước tính'}
              </p>
              <p className="mt-1 font-mono text-lg font-medium text-[#1C1917] tabular-nums">
                {formatDuration(totalDurationSec)}{' '}
                <span className="text-xs font-sans font-normal text-[#6B655D]">
                  ({totalWords.toLocaleString('vi-VN')} từ)
                </span>
              </p>
            </div>
            <div className="py-4 pr-4 lg:px-6">
              <p className="text-xs text-[#6B655D]">Giọng đọc khóa cố định</p>
              <p className="mt-1 text-sm font-semibold text-[#1C1917]">
                {activePersona.shortLabel} (Nghệ An)
              </p>
            </div>
            <div className="py-4 lg:pl-6">
              <p className="text-xs text-[#6B655D]">Định dạng xuất chuẩn</p>
              <p className="mt-1 font-mono text-sm font-medium text-[#1C1917] tabular-nums">
                WAV 24kHz · 16-bit Mono
              </p>
            </div>
          </div>

          {/* Live Batch Progress or Completion Notice */}
          {(batchStatusText || actionNotice) && (
            <div
              role="status"
              className="mt-5 flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-md bg-white border border-[#E2DCD0] text-sm"
            >
              <div className="flex items-center gap-2.5 text-[#1C1917]">
                {isBatchRunning ? (
                  <Loader2 className="w-4 h-4 text-[#78350F] animate-spin shrink-0" aria-hidden="true" />
                ) : (
                  <Check className="w-4 h-4 text-[#1F5A46] shrink-0" aria-hidden="true" />
                )}
                <span>{batchStatusText ?? actionNotice}</span>
              </div>
              {isBatchRunning && slides.length > 0 && (
                <div className="w-40 h-1.5 rounded-full bg-[#EFECE5] overflow-hidden shrink-0">
                  <div
                    className="h-full bg-[#78350F] transition-all duration-300"
                    style={{ width: `${Math.round((readyCount / slides.length) * 100)}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </section>

        {/* Asymmetric Studio Workspace: Sticky Chapter Index + Main Slide Deck */}
        <section id="danh-sach-slide" className="scroll-mt-24 pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            {/* Left Sticky Rail (30% / 4 cols) */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-serif text-xl font-semibold text-[#1C1917]">
                  Mục lục {slides.length} trang
                </h2>
                <button
                  type="button"
                  onClick={handleAddSlide}
                  disabled={isBatchRunning}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#78350F] bg-white border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thêm slide</span>
                </button>
              </div>

              {/* Interactive Filter Tabs */}
              <div
                role="tablist"
                aria-label="Lọc danh sách slide"
                className="flex items-center gap-1 p-1 bg-[#EFECE5] rounded-lg"
              >
                {(
                  [
                    { key: 'all', label: `Tất cả (${slides.length})` },
                    { key: 'ready', label: `Đã tạo (${readyCount})` },
                    { key: 'pending', label: `Chưa tạo (${pendingCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={filter === tab.key}
                    onClick={() => setFilter(tab.key)}
                    className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filter === tab.key
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Chapter Timeline Navigation List */}
              <nav
                aria-label="Danh mục các slide"
                className="border-t border-[#E2DCD0] divide-y divide-[#E8E2D7] max-h-[58vh] overflow-y-auto pr-1"
              >
                {slides.map((slide, idx) => {
                  const rec = audioMap[slide.id];
                  const isGen = generatingSlideId === slide.id;
                  const hasErr = Boolean(errorMap[slide.id]);
                  const isActivePlay = playingSlideId === slide.id && isPlaying;
                  const isStaleVoice = Boolean(
                    rec && (rec.personaGender ?? 'female') !== selectedGender
                  );

                  return (
                    <a
                      key={slide.id}
                      href={`#slide-${slide.id}`}
                      onClick={() => {
                        if (filter !== 'all') setFilter('all');
                      }}
                      className="group py-3 flex items-baseline justify-between gap-3 hover:bg-[#EFECE5]/60 px-2 -mx-2 rounded transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="font-mono text-[#78350F] tabular-nums shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span
                            className={`truncate font-medium ${
                              isActivePlay ? 'text-[#78350F]' : 'text-[#1C1917]'
                            }`}
                          >
                            {slide.title}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 text-[11px] font-mono tabular-nums shrink-0">
                        {isGen ? (
                          <span className="text-[#78350F]">Đang tạo...</span>
                        ) : hasErr ? (
                          <span className="text-[#991B1B] inline-flex items-center gap-1">
                            <AlertCircle className="w-3 h-3" aria-hidden="true" />
                            Lỗi
                          </span>
                        ) : rec ? (
                          <span className={isStaleVoice ? 'text-[#9A3412]' : 'text-[#1F5A46]'}>
                            {isActivePlay
                              ? 'Đang phát'
                              : isStaleVoice
                                ? 'Đổi giọng'
                                : formatDuration(rec.durationSec)}
                          </span>
                        ) : (
                          <span className="text-[#8C8479]">Chờ tạo</span>
                        )}
                      </div>
                    </a>
                  );
                })}
              </nav>

              {isSlideListModified && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleRestoreDefaultSlides}
                    disabled={isBatchRunning}
                    className="inline-flex items-center gap-1.5 text-xs text-[#6B655D] hover:text-[#1C1917] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Khôi phục bộ slide mẫu</span>
                  </button>
                </div>
              )}
            </aside>

            {/* Right Main Slide Deck Column (70% / 8 cols) */}
            <div className="lg:col-span-8 space-y-6">
              {filteredSlides.length === 0 ? (
                <div className="bg-white border border-[#E2DCD0] rounded-lg p-10 text-center">
                  <p className="font-serif text-lg text-[#1C1917]">
                    {slides.length === 0
                      ? 'Danh sách hiện chưa có slide nào.'
                      : filter === 'ready'
                        ? 'Chưa có slide nào được tạo âm thanh.'
                        : `Tất cả ${slides.length} slide đều đã được tạo âm thanh đầy đủ.`}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                    {slides.length === 0 ? (
                      <button
                        type="button"
                        onClick={handleAddSlide}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#78350F] rounded-md hover:bg-[#5B270A] transition-colors whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Thêm slide mới</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setFilter('all')}
                        className="px-4 py-2 text-xs font-medium text-[#78350F] border border-[#D6CEBE] rounded-md hover:bg-[#F5F2EB] transition-colors whitespace-nowrap shrink-0"
                      >
                        Xem toàn bộ {slides.length} slide
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {filteredSlides.map(({ slide, orderNumber }) => (
                    <SlideAudioCard
                      key={slide.id}
                      slide={slide}
                      orderNumber={orderNumber}
                      scriptText={scripts[slide.id] ?? slide.defaultText}
                      selectedGender={selectedGender}
                      audioRecord={audioMap[slide.id]}
                      isGenerating={generatingSlideId === slide.id}
                      isBatchRunning={isBatchRunning}
                      errorMessage={errorMap[slide.id]}
                      isCurrentlyPlaying={playingSlideId === slide.id && isPlaying}
                      playbackTime={playingSlideId === slide.id ? playbackTime : 0}
                      playbackDuration={playingSlideId === slide.id ? playbackDuration : 0}
                      playbackRate={playbackRate}
                      canDelete={slides.length > 1}
                      autoFocusEdit={slide.id === newlyAddedSlideId}
                      onGenerate={generateSingleSlide}
                      onPlayToggle={handlePlayToggle}
                      onSeek={handleSeek}
                      onDownload={handleDownloadSlide}
                      onScriptChange={handleScriptChange}
                      onRename={handleRenameSlide}
                      onDelete={handleDeleteSlide}
                      onRateChange={handleRateChange}
                    />
                  ))}

                  {/* Bottom Add Slide Action */}
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={handleAddSlide}
                      disabled={isBatchRunning}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-[#78350F] bg-white border border-dashed border-[#C9BFA9] rounded-lg hover:bg-[#FAF8F4] hover:border-[#78350F] transition-colors whitespace-nowrap shrink-0 disabled:opacity-45"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>Thêm slide mới vào cuối bài thuyết trình</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </section>

        {/* Fixed Voice Persona Documentation + 2-Character Switcher */}
        <VoicePersonaSection
          selectedGender={selectedGender}
          onSelectGender={handleSelectGender}
          isBatchRunning={isBatchRunning}
          slideCount={slides.length}
        />

        {/* Continuous Player & Export Tools */}
        <ExportAndPlaybackSection
          slides={slides}
          audioMap={audioMap}
          playingSlideId={playingSlideId}
          isPlaying={isPlaying}
          isContinuousMode={isContinuousMode}
          playbackTime={playbackTime}
          playbackDuration={playbackDuration}
          isExportingZip={isExportingZip}
          isMergingWav={isMergingWav}
          onStartContinuous={handleStartContinuous}
          onTogglePlayCurrent={handleTogglePlayCurrent}
          onStepSlide={handleStepSlide}
          onExportZip={handleExportZip}
          onExportMergedWav={handleExportMergedWav}
          onClearAll={handleClearAll}
        />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#E2DCD0] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#6B655D]">
          <span>
            Phòng Thu Giọng Nghệ An · Dự án: {projectName.trim() || 'Chưa đặt tên'} ({slides.length} slide)
          </span>
          <div className="flex flex-wrap items-center gap-4">
            <span>Giọng đọc cố định: {activePersona.roleName}</span>
            {hasBackend && (
              <>
                <span aria-hidden="true">·</span>
                <a
                  href="/api/export/source-zip"
                  download="Phong_Thu_Giong_Nghe_An_Source.zip"
                  className="font-medium text-[#78350F] hover:underline underline-offset-2 whitespace-nowrap shrink-0"
                >
                  Tải mã nguồn app (.ZIP)
                </a>
              </>
            )}
          </div>
        </div>
      </footer>
      </div>

      <ApiKeyModal
        open={isApiKeyModalOpen}
        currentApiKey={userApiKey}
        hasServerApiKey={hasServerApiKey}
        onSave={handleSaveApiKey}
        onClear={handleClearApiKey}
        onClose={() => setIsApiKeyModalOpen(false)}
      />
    </>
  );
}
