import React from 'react';
import { Check } from 'lucide-react';
import {
  SHARED_VOICE_TRAITS,
  VOICE_PERSONAS,
  VoicePersonaGender,
} from '../data/slides';

interface VoicePersonaSectionProps {
  selectedGender: VoicePersonaGender;
  onSelectGender: (gender: VoicePersonaGender) => void;
  isBatchRunning: boolean;
  slideCount: number;
}

export const VoicePersonaSection: React.FC<VoicePersonaSectionProps> = ({
  selectedGender,
  onSelectGender,
  isBatchRunning,
  slideCount,
}) => {
  const activePersona = VOICE_PERSONAS[selectedGender];

  const rows = [
    {
      label: 'Nhân vật & Độ tuổi',
      value: activePersona.ageGender,
    },
    {
      label: 'Vùng miền & Thanh điệu',
      value: SHARED_VOICE_TRAITS.region,
    },
    {
      label: 'Tính cách & Cảm xúc',
      value: SHARED_VOICE_TRAITS.emotion,
    },
    {
      label: 'Nhịp điệu & Tốc độ đọc',
      value: SHARED_VOICE_TRAITS.pacing,
    },
    {
      label: 'Quy tắc đồng nhất',
      value: SHARED_VOICE_TRAITS.consistencyRule,
    },
  ];

  const options: VoicePersonaGender[] = ['female', 'male'];

  return (
    <section
      id="ho-so-giong-doc"
      className="scroll-mt-24 py-14 border-t border-[#E2DCD0]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
        <div className="lg:col-span-5">
          <p className="text-xs uppercase tracking-[0.14em] text-[#6B655D]">
            Chọn nhân vật thuyết minh chính
          </p>
          <h2 className="mt-2 font-serif text-2xl sm:text-3xl font-semibold text-[#1C1917] leading-tight text-balance">
            {activePersona.roleName}
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#57534E]">
            Chọn 1 trong 2 nhân vật học sinh lớp 6 người Nghệ An làm giọng đọc chính xuyên suốt cả{' '}
            <span className="font-mono tabular-nums text-[#1C1917]">{slideCount}</span> slide. Tất cả thông số về vùng miền, thanh điệu xứ Nghệ, tính cách, tốc độ đọc và quy tắc đồng nhất đều được giữ nguyên hoàn toàn.
          </p>

          {/* 2-Character Selector */}
          <div
            role="radiogroup"
            aria-label="Chọn nhân vật giọng đọc chính"
            className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-3"
          >
            {options.map((genderKey) => {
              const persona = VOICE_PERSONAS[genderKey];
              const isSelected = selectedGender === genderKey;
              return (
                <button
                  key={genderKey}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  disabled={isBatchRunning}
                  onClick={() => onSelectGender(genderKey)}
                  className={`text-left p-4 rounded-lg border transition-colors duration-150 disabled:opacity-50 ${
                    isSelected
                      ? 'bg-white border-[#78350F]'
                      : 'bg-[#FAF8F4] border-[#E2DCD0] hover:bg-white hover:border-[#C9BFA9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1C1917] whitespace-nowrap">
                      {genderKey === 'female' ? 'Nữ học sinh lớp 6' : 'Nam học sinh lớp 6'}
                    </span>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[#78350F] shrink-0" aria-hidden="true" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#6B655D]">
                    Người Nghệ An · Thanh mẫu{' '}
                    <span className="font-mono text-[#44403C]">{persona.baseVoiceId}</span>
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7">
          <dl className="divide-y divide-[#E2DCD0] border-y border-[#E2DCD0]">
            {rows.map((row) => (
              <div
                key={row.label}
                className="py-4 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-6 items-baseline"
              >
                <dt className="sm:col-span-4 text-xs font-semibold text-[#57534E]">
                  {row.label}
                </dt>
                <dd className="sm:col-span-8 text-sm leading-relaxed text-[#1C1917]">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
};
