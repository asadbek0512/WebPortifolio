'use client';

import { useSyncExternalStore } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import {
  getPerfPreference,
  setPerfPreference,
  subscribePerfTier,
} from '@/lib/perfTier';
import type { PerfPreference } from '@/lib/perfTier';
import { haptic, HAPTIC_SELECT_MS } from '@/lib/haptics';

interface PerfOption {
  value: PerfPreference;
  labelKey: string;
}

const OPTIONS: readonly PerfOption[] = [
  { value: 'auto', labelKey: 'perf.auto' },
  { value: 'full', labelKey: 'perf.full' },
  { value: 'lite', labelKey: 'perf.lite' },
  { value: 'minimal', labelKey: 'perf.off' },
];

const getServerPreference = (): PerfPreference => 'auto';

interface PerfToggleProps {
  className?: string;
  /** Extra classes for the focus ring (the full-screen menu uses a different offset colour). */
  focusClassName?: string;
}

/** "Animations: Auto / Full / Light / Off" — persisted user override of the adaptive quality tier. */
export default function PerfToggle({ className = '', focusClassName = '' }: PerfToggleProps) {
  const { t } = useLanguage();
  const preference = useSyncExternalStore(subscribePerfTier, getPerfPreference, getServerPreference);

  return (
    <div className={`flex flex-col items-center gap-2 ${className}`}>
      <p id="perf-toggle-label" className="text-[11px] font-medium uppercase tracking-[0.22em] text-ink/55">
        {t('perf.label')}
      </p>
      <div
        role="group"
        aria-labelledby="perf-toggle-label"
        className="glass inline-flex items-center gap-0.5 rounded-full p-1"
      >
        {OPTIONS.map((option) => {
          const selected = preference === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                haptic(HAPTIC_SELECT_MS);
                setPerfPreference(option.value);
              }}
              className={`inline-flex min-h-9 min-w-[3.4rem] items-center justify-center rounded-full px-3 text-[12px] font-medium transition-colors duration-200 ${focusClassName} ${
                selected ? 'bg-accent text-bg' : 'text-ink/70 hover:text-ink'
              }`}
            >
              {t(option.labelKey)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
