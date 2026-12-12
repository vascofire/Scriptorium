import React, { useState } from 'react';
import { MoveUpRight, Type } from 'lucide-react';
import type { ChartCustomTextItem, CustomArrowItem } from '../../types/editor';
import { CustomArrowsControlsPanel } from './CustomArrowsControlsPanel';
import { CustomTextsControlsPanel } from './CustomTextsControlsPanel';
import { useUiLocale } from '../../contexts/UiLocaleContext';

interface TextsAndArrowsSectionProps {
  texts: ChartCustomTextItem[];
  onChangeTexts: (updater: (prev: ChartCustomTextItem[]) => ChartCustomTextItem[]) => void;
  selectedTextId: string | null;
  onSelectTextId: (id: string | null) => void;
  arrows: CustomArrowItem[];
  onChangeArrows: (updater: (prev: CustomArrowItem[]) => CustomArrowItem[]) => void;
  selectedArrowId: string | null;
  onSelectArrowId: (id: string | null) => void;
  activeSubMode?: 'texts' | 'arrows';
  onChangeSubMode?: (mode: 'texts' | 'arrows') => void;
  inputStyle: React.CSSProperties;
  surfaceInputStyle: React.CSSProperties;
}

export const TextsAndArrowsSection: React.FC<TextsAndArrowsSectionProps> = ({
  texts,
  onChangeTexts,
  selectedTextId,
  onSelectTextId,
  arrows,
  onChangeArrows,
  selectedArrowId,
  onSelectArrowId,
  activeSubMode,
  onChangeSubMode,
  inputStyle,
  surfaceInputStyle,
}) => {
  const { pick } = useUiLocale();
  const [internalMode, setInternalMode] = useState<'texts' | 'arrows'>('texts');

  const mode = activeSubMode ?? internalMode;
  const setMode = (next: 'texts' | 'arrows') => {
    setInternalMode(next);
    onChangeSubMode?.(next);
  };

  return (
    <div className="space-y-3" data-testid="texts-and-arrows-section">
      {/* Sub-mode switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label={pick('Alternar entre Textos e Setas', 'Switch between Texts and Arrows')}
          className="inline-flex rounded border p-0.5 gap-0.5"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            data-testid="subtab-texts"
            onClick={() => setMode('texts')}
            className="px-2.5 py-1 rounded text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            style={{
              backgroundColor: mode === 'texts' ? 'var(--accent-ink)' : 'transparent',
              color: mode === 'texts' ? '#FFFFFF' : 'var(--text-ink)',
            }}
          >
            <Type className="w-3.5 h-3.5" />
            <span>{pick('Textos', 'Texts')}{texts.length > 0 ? ` (${texts.length})` : ''}</span>
          </button>
          <button
            type="button"
            data-testid="subtab-arrows"
            onClick={() => setMode('arrows')}
            className="px-2.5 py-1 rounded text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
            style={{
              backgroundColor: mode === 'arrows' ? 'var(--accent-ink)' : 'transparent',
              color: mode === 'arrows' ? '#FFFFFF' : 'var(--text-ink)',
            }}
          >
            <MoveUpRight className="w-3.5 h-3.5" />
            <span>{pick('Setas', 'Arrows')}{arrows.length > 0 ? ` (${arrows.length})` : ''}</span>
          </button>
        </div>
      </div>

      {mode === 'texts' ? (
        <CustomTextsControlsPanel
          texts={texts}
          onChangeTexts={onChangeTexts}
          selectedId={selectedTextId}
          onSelectId={onSelectTextId}
          inputStyle={inputStyle}
          surfaceInputStyle={surfaceInputStyle}
        />
      ) : (
        <CustomArrowsControlsPanel
          arrows={arrows}
          onChangeArrows={onChangeArrows}
          selectedId={selectedArrowId}
          onSelectId={onSelectArrowId}
          inputStyle={inputStyle}
          surfaceInputStyle={surfaceInputStyle}
        />
      )}
    </div>
  );
};
