import React from 'react';
import {
  NARY_SYMBOLS,
  pathsEqual,
  type AccentKind,
  type AstCursor,
  type AstSelection,
  type MathNode,
  type MathRow,
  type SlotPathSegment,
} from '../../utils/mathAst';

interface MathAstRendererProps {
  root: MathRow;
  cursor: AstCursor;
  selection: AstSelection | null;
  focused: boolean;
  onSelectCursor: (cursor: AstCursor) => void;
  onStartDragSelection?: (cursor: AstCursor) => void;
  onExtendDragSelection?: (cursor: AstCursor) => void;
}

const BINARY_OR_RELATION_LATEX = new Set([
  '\\pm',
  '\\mp',
  '\\times',
  '\\div',
  '\\cdot',
  '\\neq',
  '\\leq',
  '\\geq',
  '\\approx',
  '\\equiv',
  '\\propto',
  '\\to',
  '\\leftarrow',
  '\\leftrightarrow',
  '\\Rightarrow',
  '\\Leftrightarrow',
  '\\mapsto',
  '\\in',
  '\\notin',
  '\\subset',
  '\\subseteq',
  '\\cup',
  '\\cap',
  '\\land',
  '\\lor',
  '\\sim',
  '\\simeq',
  '\\cong',
  '\\otimes',
  '\\oplus',
]);

const BINARY_OR_RELATION_CHARS = new Set(['+', '-', '=', '<', '>']);

function Caret({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <span
      aria-hidden="true"
      className="inline-block w-[2px] h-[1.22em] -mx-[1px] align-middle bg-[#2563EB] rounded-full math-editor-caret select-none pointer-events-none"
    />
  );
}

function StretchyDelimiter({
  delim,
  side,
}: {
  delim: string;
  side: 'left' | 'right';
}) {
  if (!delim || delim === '.' || delim === 'none') {
    return <span className="w-[3px] inline-block" aria-hidden="true" />;
  }

  if (delim === '|') {
    return (
      <span
        aria-hidden="true"
        className="self-stretch w-[2px] bg-[#0F172A] mx-[3px] my-[1px] shrink-0"
      />
    );
  }
  if (delim === '||') {
    return (
      <span aria-hidden="true" className="self-stretch flex gap-[2px] mx-[3px] my-[1px] shrink-0">
        <span className="w-[1.6px] bg-[#0F172A]" />
        <span className="w-[1.6px] bg-[#0F172A]" />
      </span>
    );
  }
  if (delim === '[' || delim === ']') {
    const isLeft = delim === '[';
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 10 40"
        preserveAspectRatio="none"
        className="self-stretch w-[0.42em] min-h-[1.25em] shrink-0 text-[#0F172A]"
      >
        <path
          d={isLeft ? 'M 8 1.5 L 2.5 1.5 L 2.5 38.5 L 8 38.5' : 'M 2 1.5 L 7.5 1.5 L 7.5 38.5 L 2 38.5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (delim === '{' || delim === '}') {
    const isLeft = delim === '{';
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 14 60"
        preserveAspectRatio="none"
        className="self-stretch w-[0.55em] min-h-[1.3em] shrink-0 text-[#0F172A]"
      >
        <path
          d={
            isLeft
              ? 'M 11 1.5 C 6.5 1.5 6.5 7 6.5 15 L 6.5 23 C 6.5 27.5 4 29.5 1.5 30 C 4 30.5 6.5 32.5 6.5 37 L 6.5 45 C 6.5 53 6.5 58.5 11 58.5'
              : 'M 3 1.5 C 7.5 1.5 7.5 7 7.5 15 L 7.5 23 C 7.5 27.5 10 29.5 12.5 30 C 10 30.5 7.5 32.5 7.5 37 L 7.5 45 C 7.5 53 7.5 58.5 3 58.5'
          }
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  if (delim === 'langle' || delim === 'rangle') {
    const isLeft = delim === 'langle';
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 12 40"
        preserveAspectRatio="none"
        className="self-stretch w-[0.45em] min-h-[1.25em] shrink-0 text-[#0F172A]"
      >
        <path
          d={isLeft ? 'M 10 1.5 L 2 20 L 10 38.5' : 'M 2 1.5 L 10 20 L 2 38.5'}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  // Default parentheses '(' or ')'
  const isLeft = delim === '(' || (delim !== ')' && side === 'left');
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 12 48"
      preserveAspectRatio="none"
      className="self-stretch w-[0.45em] min-h-[1.25em] shrink-0 text-[#0F172A]"
    >
      <path
        d={isLeft ? 'M 10 1.5 Q 1.5 24 10 46.5' : 'M 2 1.5 Q 10.5 24 2 46.5'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function AccentOverlay({ kind }: { kind: AccentKind }) {
  switch (kind) {
    case 'bar':
    case 'overline':
      return <span className="block w-full h-[1.6px] bg-[#0F172A] mb-[1px]" />;
    case 'underline':
      return <span className="block w-full h-[1.6px] bg-[#0F172A] mt-[1px]" />;
    case 'hat':
      return (
        <svg viewBox="0 0 24 8" className="w-[0.95em] h-[0.28em] text-[#0F172A] mx-auto overflow-visible">
          <path d="M 3 7 L 12 1.5 L 21 7" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'vec':
      return (
        <svg viewBox="0 0 28 10" className="w-full max-w-[1.25em] h-[0.34em] text-[#0F172A] mx-auto overflow-visible">
          <path d="M 2 5 L 24 5 M 19 1.5 L 25 5 L 19 8.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'tilde':
      return (
        <svg viewBox="0 0 26 8" className="w-[0.95em] h-[0.28em] text-[#0F172A] mx-auto overflow-visible">
          <path d="M 2 5.5 C 6 1 10 1 13 4 C 16 7 20 7 24 2.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'dot':
      return <span className="block w-[4px] h-[4px] rounded-full bg-[#0F172A] mx-auto mb-[1px]" />;
    case 'ddot':
      return (
        <span className="flex items-center justify-center gap-[3px] mb-[1px]">
          <span className="w-[3.5px] h-[3.5px] rounded-full bg-[#0F172A]" />
          <span className="w-[3.5px] h-[3.5px] rounded-full bg-[#0F172A]" />
        </span>
      );
  }
}

function getMatrixBracketTokens(env: string): { left: string; right: string } {
  switch (env) {
    case 'pmatrix':
      return { left: '(', right: ')' };
    case 'bmatrix':
      return { left: '[', right: ']' };
    case 'vmatrix':
      return { left: '|', right: '|' };
    case 'Bmatrix':
      return { left: '{', right: '}' };
    case 'cases':
      return { left: '{', right: '' };
    default:
      return { left: '', right: '' };
  }
}

interface RowRenderContext {
  cursor: AstCursor;
  selection: AstSelection | null;
  focused: boolean;
  onSelectCursor: (cursor: AstCursor) => void;
  onStartDragSelection?: (cursor: AstCursor) => void;
  onExtendDragSelection?: (cursor: AstCursor) => void;
}

const MathRowView: React.FC<{
  row: MathRow;
  path: SlotPathSegment[];
  ctx: RowRenderContext;
  placeholderLabel?: string;
  compact?: boolean;
  plainText?: boolean;
}> = ({ row, path, ctx, placeholderLabel, compact = false, plainText = false }) => {
  const isActiveSlot = pathsEqual(ctx.cursor.path, path);
  const activeSel =
    ctx.selection && pathsEqual(ctx.selection.path, path)
      ? {
          min: Math.min(ctx.selection.start, ctx.selection.end),
          max: Math.max(ctx.selection.start, ctx.selection.end),
        }
      : null;

  const handleEmptySlotMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    const target: AstCursor = { path, offset: 0 };
    if (ctx.onStartDragSelection) ctx.onStartDragSelection(target);
    else ctx.onSelectCursor(target);
  };

  if (row.length === 0) {
    return (
      <span
        data-math-slot={path.map((s) => `${s.nodeId}:${s.slot}`).join('/') || 'root'}
        onMouseDown={handleEmptySlotMouseDown}
        className={`inline-flex items-center justify-center rounded-[4px] border border-dashed transition-colors cursor-text align-middle select-none ${
          compact ? 'min-w-[0.95em] min-h-[1.05em] px-[3px]' : 'min-w-[1.15em] min-h-[1.3em] px-[4px]'
        } ${
          isActiveSlot
            ? 'border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]'
            : 'border-slate-300 bg-slate-50/70 text-slate-400 hover:border-[#60A5FA]'
        }`}
        title={placeholderLabel || 'Clique para editar este espaço'}
      >
        {isActiveSlot && ctx.focused ? (
          <Caret visible />
        ) : (
          <span className="text-[0.65em] leading-none opacity-65">⬚</span>
        )}
      </span>
    );
  }

  return (
    <span
      data-math-slot={path.map((s) => `${s.nodeId}:${s.slot}`).join('/') || 'root'}
      className="inline-flex items-center flex-wrap sm:flex-nowrap leading-[1.2] cursor-text"
      onMouseDown={(e) => {
        // Click inside slot padding defaults to end of this slot
        e.stopPropagation();
        e.preventDefault();
        const target: AstCursor = { path, offset: row.length };
        if (ctx.onStartDragSelection) ctx.onStartDragSelection(target);
        else ctx.onSelectCursor(target);
      }}
    >
      {isActiveSlot && ctx.cursor.offset === 0 && <Caret visible={ctx.focused} />}
      {row.map((node, idx) => {
        const isSelected = activeSel !== null && idx >= activeSel.min && idx < activeSel.max;
        const showCaretAfter = isActiveSlot && ctx.cursor.offset === idx + 1;

        const handleNodeMouseDown = (e: React.MouseEvent<HTMLSpanElement>) => {
          e.stopPropagation();
          e.preventDefault();
          const rect = e.currentTarget.getBoundingClientRect();
          const placeBefore = e.clientX < rect.left + rect.width / 2;
          const target: AstCursor = { path, offset: placeBefore ? idx : idx + 1 };
          if (ctx.onStartDragSelection) ctx.onStartDragSelection(target);
          else ctx.onSelectCursor(target);
        };

        const handleNodeMouseEnter = (e: React.MouseEvent<HTMLSpanElement>) => {
          if (e.buttons !== 1 || !ctx.onExtendDragSelection) return;
          const rect = e.currentTarget.getBoundingClientRect();
          const placeBefore = e.clientX < rect.left + rect.width / 2;
          ctx.onExtendDragSelection({ path, offset: placeBefore ? idx : idx + 1 });
        };

        return (
          <React.Fragment key={node.id}>
            <span
              onMouseDown={handleNodeMouseDown}
              onMouseEnter={handleNodeMouseEnter}
              className={`inline-flex items-center ${
                isSelected ? 'bg-[#DBEAFE] text-[#1E3A8A] rounded-[2px]' : ''
              }`}
            >
              <MathNodeView
                node={node}
                path={path}
                ctx={ctx}
                plainText={plainText}
              />
            </span>
            {showCaretAfter && <Caret visible={ctx.focused} />}
          </React.Fragment>
        );
      })}
    </span>
  );
};

const MathNodeView: React.FC<{
  node: MathNode;
  path: SlotPathSegment[];
  ctx: RowRenderContext;
  plainText?: boolean;
}> = ({ node, path, ctx, plainText }) => {
  switch (node.type) {
    case 'char': {
      const ch = node.value === '-' ? '−' : node.value;
      const isAlpha = !plainText && /^[A-Za-z]$/.test(node.value);
      const isOp = !plainText && BINARY_OR_RELATION_CHARS.has(node.value);
      return (
        <span
          className={`${isAlpha ? 'italic' : 'not-italic'} ${isOp ? 'mx-[0.2em]' : ''}`}
        >
          {ch}
        </span>
      );
    }

    case 'symbol': {
      const isOp = BINARY_OR_RELATION_LATEX.has(node.latex);
      return <span className={`not-italic ${isOp ? 'mx-[0.2em]' : ''}`}>{node.display}</span>;
    }

    case 'func':
      return <span className="not-italic mr-[0.16em] text-[#0F172A]">{node.name}</span>;

    case 'raw':
      return (
        <span className="px-1 py-0.5 rounded bg-amber-50 border border-amber-200 font-mono text-[0.65em] text-amber-900 not-italic">
          {node.latex}
        </span>
      );

    case 'text':
      return (
        <span
          className="not-italic font-sans text-[0.86em] text-slate-800 px-1 rounded bg-slate-100/80 border border-slate-200/80 mx-0.5"
          onMouseDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            ctx.onSelectCursor({
              path: [...path, { nodeId: node.id, slot: 'body' }],
              offset: node.body.length,
            });
          }}
        >
          <MathRowView
            row={node.body}
            path={[...path, { nodeId: node.id, slot: 'body' }]}
            ctx={ctx}
            plainText
            compact
            placeholderLabel="Texto normal"
          />
        </span>
      );

    case 'frac': {
      const numEl = (
        <span className="inline-flex flex-col items-center align-middle mx-[0.15em]">
          <span className="px-1 pb-[2px] text-[0.82em]">
            <MathRowView
              row={node.num}
              path={[...path, { nodeId: node.id, slot: 'num' }]}
              ctx={ctx}
              compact
              placeholderLabel="Numerador"
            />
          </span>
          {!node.binom && (
            <span className="w-full min-w-[1.2em] h-[1.6px] bg-[#0F172A]" aria-hidden="true" />
          )}
          <span className={`px-1 ${node.binom ? 'pt-[4px]' : 'pt-[3px]'} text-[0.82em]`}>
            <MathRowView
              row={node.den}
              path={[...path, { nodeId: node.id, slot: 'den' }]}
              ctx={ctx}
              compact
              placeholderLabel="Denominador"
            />
          </span>
        </span>
      );
      if (node.binom) {
        return (
          <span className="inline-flex items-stretch align-middle mx-[0.12em]">
            <StretchyDelimiter delim="(" side="left" />
            {numEl}
            <StretchyDelimiter delim=")" side="right" />
          </span>
        );
      }
      return numEl;
    }

    case 'sqrt': {
      return (
        <span className="inline-flex items-stretch align-middle mx-[0.15em]">
          {node.hasIndex && (
            <span className="self-start text-[0.62em] -mr-[0.15em] mt-[0.05em] z-10">
              <MathRowView
                row={node.index}
                path={[...path, { nodeId: node.id, slot: 'index' }]}
                ctx={ctx}
                compact
                placeholderLabel="Índice"
              />
            </span>
          )}
          <svg
            aria-hidden="true"
            viewBox="0 0 18 40"
            preserveAspectRatio="none"
            className="self-stretch w-[0.62em] min-h-[1.35em] shrink-0 text-[#0F172A]"
          >
            <path
              d="M 1 24 L 5 22 L 9 38 L 16.5 1.5 L 18 1.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          <span className="border-t-[1.6px] border-[#0F172A] pt-[3px] px-[3px] inline-flex items-baseline">
            <MathRowView
              row={node.body}
              path={[...path, { nodeId: node.id, slot: 'body' }]}
              ctx={ctx}
              placeholderLabel="Radicando"
            />
          </span>
        </span>
      );
    }

    case 'script': {
      const hasSub = node.sub !== undefined;
      const hasSup = node.sup !== undefined;
      return (
        <span className="inline-flex items-baseline">
          <span className="inline-flex items-baseline">
            <MathRowView
              row={node.base}
              path={[...path, { nodeId: node.id, slot: 'base' }]}
              ctx={ctx}
              placeholderLabel="Base"
            />
          </span>
          {hasSub && hasSup ? (
            <span className="inline-flex flex-col justify-between text-[0.68em] leading-none ml-[1px] align-middle self-center gap-[2px]">
              <span className="-mt-[0.35em]">
                <MathRowView
                  row={node.sup!}
                  path={[...path, { nodeId: node.id, slot: 'sup' }]}
                  ctx={ctx}
                  compact
                  placeholderLabel="Expoente"
                />
              </span>
              <span className="-mb-[0.3em]">
                <MathRowView
                  row={node.sub!}
                  path={[...path, { nodeId: node.id, slot: 'sub' }]}
                  ctx={ctx}
                  compact
                  placeholderLabel="Subscrito"
                />
              </span>
            </span>
          ) : hasSup ? (
            <span className="relative -top-[0.45em] text-[0.68em] ml-[1px]">
              <MathRowView
                row={node.sup!}
                path={[...path, { nodeId: node.id, slot: 'sup' }]}
                ctx={ctx}
                compact
                placeholderLabel="Expoente"
              />
            </span>
          ) : hasSub ? (
            <span className="relative top-[0.3em] text-[0.68em] ml-[1px]">
              <MathRowView
                row={node.sub!}
                path={[...path, { nodeId: node.id, slot: 'sub' }]}
                ctx={ctx}
                compact
                placeholderLabel="Subscrito"
              />
            </span>
          ) : null}
        </span>
      );
    }

    case 'nary': {
      const glyph = NARY_SYMBOLS[node.op];
      const isIntegral = node.op === 'int' || node.op === 'iint' || node.op === 'oint';
      if (isIntegral) {
        return (
          <span className="inline-flex items-center align-middle mx-[0.14em]">
            <span className="not-italic text-[1.55em] leading-none font-serif select-none">
              {glyph}
            </span>
            {(node.upper !== undefined || node.lower !== undefined) && (
              <span className="inline-flex flex-col justify-between gap-1 text-[0.65em] ml-[2px] self-stretch py-[1px]">
                <span>
                  {node.upper !== undefined && (
                    <MathRowView
                      row={node.upper}
                      path={[...path, { nodeId: node.id, slot: 'upper' }]}
                      ctx={ctx}
                      compact
                      placeholderLabel="Limite superior"
                    />
                  )}
                </span>
                <span>
                  {node.lower !== undefined && (
                    <MathRowView
                      row={node.lower}
                      path={[...path, { nodeId: node.id, slot: 'lower' }]}
                      ctx={ctx}
                      compact
                      placeholderLabel="Limite inferior"
                    />
                  )}
                </span>
              </span>
            )}
          </span>
        );
      }

      return (
        <span className="inline-flex flex-col items-center align-middle mx-[0.16em]">
          {node.upper !== undefined && (
            <span className="text-[0.64em] leading-tight mb-[1px]">
              <MathRowView
                row={node.upper}
                path={[...path, { nodeId: node.id, slot: 'upper' }]}
                ctx={ctx}
                compact
                placeholderLabel="Limite superior"
              />
            </span>
          )}
          <span className="not-italic text-[1.42em] leading-none font-serif select-none">
            {glyph}
          </span>
          {node.lower !== undefined && (
            <span className="text-[0.64em] leading-tight mt-[1px]">
              <MathRowView
                row={node.lower}
                path={[...path, { nodeId: node.id, slot: 'lower' }]}
                ctx={ctx}
                compact
                placeholderLabel="Limite inferior"
              />
            </span>
          )}
        </span>
      );
    }

    case 'limit':
      return (
        <span className="inline-flex flex-col items-center align-middle mx-[0.16em]">
          <span className="not-italic font-serif leading-none">lim</span>
          <span className="text-[0.64em] leading-tight mt-[2px]">
            <MathRowView
              row={node.sub}
              path={[...path, { nodeId: node.id, slot: 'sub' }]}
              ctx={ctx}
              compact
              placeholderLabel="Tendência do limite"
            />
          </span>
        </span>
      );

    case 'accent': {
      const isUnderline = node.kind === 'underline';
      return (
        <span
          className={`relative inline-flex items-center mx-[0.06em] ${
            isUnderline ? 'pb-[0.16em]' : 'pt-[0.22em]'
          }`}
        >
          {!isUnderline && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 top-[0.02em] flex justify-center"
            >
              <AccentOverlay kind={node.kind} />
            </span>
          )}
          <span className="leading-none inline-flex items-center">
            <MathRowView
              row={node.body}
              path={[...path, { nodeId: node.id, slot: 'body' }]}
              ctx={ctx}
              placeholderLabel="Símbolo"
            />
          </span>
          {isUnderline && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute left-0 right-0 bottom-0 flex justify-center"
            >
              <AccentOverlay kind={node.kind} />
            </span>
          )}
        </span>
      );
    }

    case 'delim':
      return (
        <span className="inline-flex items-stretch align-middle mx-[0.08em]">
          <StretchyDelimiter delim={node.left} side="left" />
          <span className="inline-flex items-baseline px-[3px] py-[1px]">
            <MathRowView
              row={node.body}
              path={[...path, { nodeId: node.id, slot: 'body' }]}
              ctx={ctx}
              placeholderLabel="Expressão"
            />
          </span>
          <StretchyDelimiter delim={node.right} side="right" />
        </span>
      );

    case 'matrix': {
      const { left, right } = getMatrixBracketTokens(node.env);
      const cols = node.rows[0]?.length || 1;
      const isCases = node.env === 'cases';
      return (
        <span className="inline-flex items-stretch align-middle mx-[0.16em]">
          <StretchyDelimiter delim={left} side="left" />
          <span
            className="grid gap-x-3 gap-y-1.5 px-2 py-1 items-center"
            style={{
              gridTemplateColumns: `repeat(${cols}, minmax(1.3em, auto))`,
            }}
          >
            {node.rows.map((rowArr, ri) =>
              rowArr.map((cell, ci) => {
                const cellPath = [...path, { nodeId: node.id, slot: `cell:${ri}:${ci}` }];
                const cellActive = pathsEqual(ctx.cursor.path, cellPath);
                return (
                  <span
                    key={`${ri}-${ci}`}
                    onMouseDown={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      ctx.onSelectCursor({ path: cellPath, offset: cell.length });
                    }}
                    className={`inline-flex items-center ${
                      isCases && ci === 0 ? 'justify-start' : isCases ? 'justify-start text-[0.86em]' : 'justify-center'
                    } min-w-[1.3em] min-h-[1.35em] px-1 py-0.5 rounded border transition-colors ${
                      cellActive
                        ? 'border-[#93C5FD] bg-[#EFF6FF]/60'
                        : 'border-slate-200/70 hover:border-slate-300'
                    }`}
                  >
                    <MathRowView
                      row={cell}
                      path={cellPath}
                      ctx={ctx}
                      compact
                      placeholderLabel={isCases ? (ci === 0 ? 'Caso' : 'Condição') : `L${ri + 1}C${ci + 1}`}
                    />
                  </span>
                );
              })
            )}
          </span>
          <StretchyDelimiter delim={right} side="right" />
        </span>
      );
    }
  }
};

export const MathAstRenderer: React.FC<MathAstRendererProps> = ({
  root,
  cursor,
  selection,
  focused,
  onSelectCursor,
  onStartDragSelection,
  onExtendDragSelection,
}) => {
  const ctx: RowRenderContext = {
    cursor,
    selection,
    focused,
    onSelectCursor,
    onStartDragSelection,
    onExtendDragSelection,
  };

  if (root.length === 0) {
    const isRootActive = cursor.path.length === 0;
    return (
      <span
        onMouseDown={(e) => {
          e.stopPropagation();
          e.preventDefault();
          onSelectCursor({ path: [], offset: 0 });
        }}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50/70 text-slate-400 cursor-text select-none"
      >
        {isRootActive && focused && <Caret visible />}
        <span className="font-sans text-xs">
          Escreva aqui (ex.: <code className="font-mono">x^2 + 1/2</code> ou{' '}
          <code className="font-mono">\alpha</code>) ou escolha uma estrutura acima…
        </span>
      </span>
    );
  }

  return (
    <span
      className="text-[#0F172A] tracking-[0.01em] select-none"
      style={{
        fontFamily: "'Source Serif 4', 'Cambria Math', 'Times New Roman', Georgia, serif",
      }}
    >
      <MathRowView row={root} path={[]} ctx={ctx} />
    </span>
  );
};
