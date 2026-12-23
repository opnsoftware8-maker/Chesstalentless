'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  type Board,
  FILES,
  type ParsedMove,
  type PieceCode,
  RANKS,
  type SquareCoord,
  coordToSquare,
  isKingInCheck,
  pieceNameTh,
} from '@/lib/chess';
import { ChessPiece } from './ChessPiece';

export type BoardToolMode = 'move' | 'place' | 'erase';

interface PaperBoardProps {
  board: Board;
  flipped: boolean;
  mode: BoardToolMode;
  selectedPalettePiece: PieceCode;
  selectedSquare: SquareCoord | null;
  bestMove: ParsedMove | null;
  isBrilliantMove?: boolean;
  lastMove: { from: SquareCoord; to: SquareCoord } | null;
  onSquareClick: (coord: SquareCoord) => void;
  onMovePiece: (from: SquareCoord, to: SquareCoord) => void;
  onDropPalettePiece: (piece: PieceCode, to: SquareCoord) => void;
}

export function PaperBoard({
  board,
  flipped,
  mode,
  selectedPalettePiece,
  selectedSquare,
  bestMove,
  isBrilliantMove = false,
  lastMove,
  onSquareClick,
  onMovePiece,
  onDropPalettePiece,
}: PaperBoardProps) {
  const [dragHoverSquare, setDragHoverSquare] = useState<string | null>(null);

  const rowOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = flipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const whiteInCheck = isKingInCheck(board, 'w');
  const blackInCheck = isKingInCheck(board, 'b');

  // Convert a logical board coordinate to SVG percentage coordinates (0..800, 100 per square)
  const toSvgCenter = (coord: SquareCoord) => {
    const visualCol = flipped ? 7 - coord.col : coord.col;
    const visualRow = flipped ? 7 - coord.row : coord.row;
    return {
      x: visualCol * 100 + 50,
      y: visualRow * 100 + 50,
    };
  };

  const renderBestMoveArrow = () => {
    if (!bestMove) return null;
    const start = toSvgCenter(bestMove.fromCoord);
    const end = toSvgCenter(bestMove.toCoord);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) return null;

    const ux = dx / len;
    const uy = dy / len;

    // Shorten line cleanly so origin shows a compact anchor ring and arrowhead lands sharply at target center
    const isShortMove = len < 120;
    const startOffset = isShortMove ? 18 : 20;
    const tipPullback = isShortMove ? 16 : 14;
    const headLen = isShortMove ? 28 : 30;
    const headWidth = isShortMove ? 19 : 21;

    const x1 = start.x + ux * startOffset;
    const y1 = start.y + uy * startOffset;
    const tipX = end.x - ux * tipPullback;
    const tipY = end.y - uy * tipPullback;
    const shaftEndX = tipX - ux * (headLen - 6);
    const shaftEndY = tipY - uy * (headLen - 6);

    // Perpendicular vector for arrowhead wings
    const px = -uy;
    const py = ux;
    const wing1X = tipX - ux * headLen + px * headWidth;
    const wing1Y = tipY - uy * headLen + py * headWidth;
    const wing2X = tipX - ux * headLen - px * headWidth;
    const wing2Y = tipY - uy * headLen - py * headWidth;

    const arrowPoints = `${tipX},${tipY} ${wing1X},${wing1Y} ${wing2X},${wing2Y}`;
    const arrowColor = isBrilliantMove ? '#0d7377' : '#be261c';
    const destVisualCol = flipped ? 7 - bestMove.toCoord.col : bestMove.toCoord.col;
    const destVisualRow = flipped ? 7 - bestMove.toCoord.row : bestMove.toCoord.row;
    const badgeX = destVisualCol * 100 + 82;
    const badgeY = destVisualRow * 100 + 18;

    return (
      <svg
        viewBox="0 0 800 800"
        className="pointer-events-none absolute inset-0 h-full w-full z-20"
        aria-hidden="true"
        data-testid="best-move-arrow"
        data-brilliant={isBrilliantMove ? 'true' : 'false'}
      >
        <defs>
          <filter id="ink-arrow-shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="3" stdDeviation="3" floodColor="#221f1c" floodOpacity="0.28" />
          </filter>
        </defs>
        <motion.g
          key={`${bestMove.uci}-${isBrilliantMove ? 'b' : 'n'}`}
          initial={{ opacity: 0, scale: 0.94 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
          style={{ transformOrigin: `${start.x}px ${start.y}px` }}
          filter="url(#ink-arrow-shadow)"
        >
          {/* Ivory paper halo so the ink arrow stays legible over black pieces */}
          <circle
            cx={start.x}
            cy={start.y}
            r="12"
            fill="rgba(255, 253, 247, 0.88)"
            stroke="#fffdf7"
            strokeWidth="5"
          />
          <line
            x1={x1}
            y1={y1}
            x2={shaftEndX}
            y2={shaftEndY}
            stroke="#fffdf7"
            strokeWidth="17"
            strokeLinecap="round"
          />
          <polygon
            points={arrowPoints}
            fill="#fffdf7"
            stroke="#fffdf7"
            strokeWidth="6"
            strokeLinejoin="round"
          />

          {/* Editorial ink arrow (vermilion for best/attacking, deep teal for verified !! sacrifice) */}
          <circle
            cx={start.x}
            cy={start.y}
            r="11"
            fill="none"
            stroke={arrowColor}
            strokeWidth="5"
          />
          <line
            x1={x1}
            y1={y1}
            x2={shaftEndX}
            y2={shaftEndY}
            stroke={arrowColor}
            strokeWidth="11"
            strokeLinecap="round"
          />
          <polygon
            points={arrowPoints}
            fill={arrowColor}
            stroke={arrowColor}
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {isBrilliantMove && (
            <g>
              <circle
                cx={badgeX}
                cy={badgeY}
                r="20"
                fill="#0d7377"
                stroke="#fffdf7"
                strokeWidth="4"
              />
              <text
                x={badgeX}
                y={badgeY + 7}
                textAnchor="middle"
                fill="#fffdf7"
                fontSize="21"
                fontWeight="700"
                fontFamily="Georgia, serif"
              >
                !!
              </text>
            </g>
          )}
        </motion.g>
      </svg>
    );
  };

  return (
    <div
      className="paper-board-shadow relative w-full max-w-[660px] select-none bg-[#faf7f0] p-3 sm:p-5 border border-[#b9b09e]"
      data-testid="chess-board-container"
    >
      {/* Subtle drafting sheet corner marks */}
      <div className="pointer-events-none absolute top-1.5 left-1.5 h-2.5 w-2.5 border-t border-l border-[#8f8676]/60" />
      <div className="pointer-events-none absolute top-1.5 right-1.5 h-2.5 w-2.5 border-t border-r border-[#8f8676]/60" />
      <div className="pointer-events-none absolute bottom-1.5 left-1.5 h-2.5 w-2.5 border-b border-l border-[#8f8676]/60" />
      <div className="pointer-events-none absolute bottom-1.5 right-1.5 h-2.5 w-2.5 border-b border-r border-[#8f8676]/60" />

      <div className="grid grid-cols-[18px_1fr] sm:grid-cols-[24px_1fr] gap-y-1">
        {/* Rank labels column */}
        <div className="grid grid-rows-8 items-center text-center font-mono text-[11px] sm:text-xs font-medium text-[#5d574f]">
          {rowOrder.map((r) => (
            <span key={r} aria-hidden="true">
              {RANKS[r]}
            </span>
          ))}
        </div>

        {/* Main 8x8 inked square grid */}
        <div
          className="relative aspect-square w-full border-2 border-[#2a2622] overflow-hidden"
          role="grid"
          aria-label="กระดานหมากรุก"
          data-testid="chess-grid"
        >
          <div className="grid h-full w-full grid-cols-8 grid-rows-8">
            {rowOrder.map((row) =>
              colOrder.map((col) => {
                const isDark = (row + col) % 2 === 1;
                const squareName = coordToSquare(row, col);
                const piece = board[row][col];
                const isSelected =
                  selectedSquare?.row === row && selectedSquare?.col === col;
                const isBestFrom = bestMove?.from === squareName;
                const isBestTo = bestMove?.to === squareName;
                const isLastFrom =
                  lastMove?.from.row === row && lastMove?.from.col === col;
                const isLastTo =
                  lastMove?.to.row === row && lastMove?.to.col === col;
                const isCheckKing =
                  (piece === 'wK' && whiteInCheck) ||
                  (piece === 'bK' && blackInCheck);
                const isHoveredDrag = dragHoverSquare === squareName;

                const cursorClass =
                  mode === 'erase'
                    ? piece
                      ? 'cursor-not-allowed'
                      : 'cursor-default'
                    : mode === 'place'
                    ? 'cursor-copy'
                    : piece
                    ? 'cursor-grab active:cursor-grabbing'
                    : selectedSquare
                    ? 'cursor-pointer'
                    : 'cursor-default';

                const pieceDesc = piece ? pieceNameTh(piece) : 'ว่าง';
                const modeHint =
                  mode === 'place'
                    ? ` (วาง${pieceNameTh(selectedPalettePiece)})`
                    : mode === 'erase'
                    ? ' (ลบหมาก)'
                    : '';

                return (
                  <button
                    key={squareName}
                    type="button"
                    aria-label={`ช่อง ${squareName} ${pieceDesc}${modeHint}`}
                    data-square={squareName}
                    data-piece={piece ?? ''}
                    onClick={() => onSquareClick({ row, col })}
                    draggable={Boolean(piece) && mode !== 'erase'}
                    onDragStart={(e) => {
                      if (!piece) {
                        e.preventDefault();
                        return;
                      }
                      e.dataTransfer.setData(
                        'application/json',
                        JSON.stringify({ kind: 'board', from: { row, col } })
                      );
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragHoverSquare !== squareName) {
                        setDragHoverSquare(squareName);
                      }
                    }}
                    onDragLeave={() => {
                      if (dragHoverSquare === squareName) {
                        setDragHoverSquare(null);
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragHoverSquare(null);
                      const raw = e.dataTransfer.getData('application/json');
                      if (!raw) return;
                      try {
                        const data = JSON.parse(raw) as
                          | { kind: 'board'; from: SquareCoord }
                          | { kind: 'palette'; piece: PieceCode };
                        if (data.kind === 'board') {
                          if (data.from.row !== row || data.from.col !== col) {
                            onMovePiece(data.from, { row, col });
                          }
                        } else if (data.kind === 'palette') {
                          onDropPalettePiece(data.piece, { row, col });
                        }
                      } catch {
                        // ignore malformed drag payload
                      }
                    }}
                    className={`relative flex items-center justify-center p-[6%] sm:p-[8%] transition-colors duration-100 focus:outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#be261c] ${
                      isDark ? 'paper-square-dark' : 'paper-square-light'
                    } ${cursorClass}`}
                  >
                    {/* Subtle paper ink highlights */}
                    {(isLastFrom || isLastTo) && !isBestFrom && !isBestTo && (
                      <span
                        className="pointer-events-none absolute inset-0 bg-[#b8912a]/22"
                        aria-hidden="true"
                      />
                    )}

                    {(isBestFrom || isBestTo) && (
                      <span
                        className={`pointer-events-none absolute inset-0 ${
                          isBrilliantMove
                            ? isBestTo
                              ? 'bg-[#0d7377]/20 ring-2 ring-inset ring-[#0d7377]/75'
                              : 'bg-[#0d7377]/14'
                            : isBestTo
                            ? 'bg-[#be261c]/18 ring-2 ring-inset ring-[#be261c]/65'
                            : 'bg-[#be261c]/12'
                        }`}
                        aria-hidden="true"
                      />
                    )}

                    {isSelected && (
                      <span
                        className="pointer-events-none absolute inset-0 bg-[#221f1c]/12 ring-2 ring-inset ring-[#221f1c]"
                        aria-hidden="true"
                      />
                    )}

                    {isCheckKing && (
                      <span
                        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(190,38,28,0.52)_0%,rgba(190,38,28,0.16)_58%,transparent_80%)]"
                        aria-hidden="true"
                      />
                    )}

                    {isHoveredDrag && (
                      <span
                        className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-[#be261c] bg-[#be261c]/10"
                        aria-hidden="true"
                      />
                    )}

                    {piece && (
                      <span
                        className={`relative z-10 h-full w-full flex items-center justify-center transition-transform duration-150 ${
                          isSelected
                            ? 'scale-105 -translate-y-0.5 piece-paper-shadow-active'
                            : 'piece-paper-shadow hover:scale-[1.03]'
                        }`}
                      >
                        <ChessPiece piece={piece} />
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>

          {/* Best move directional SVG arrow drawn straight on the board */}
          {renderBestMoveArrow()}
        </div>

        {/* Empty bottom-left corner spacer */}
        <div aria-hidden="true" />

        {/* File labels row */}
        <div className="grid grid-cols-8 pt-1 text-center font-mono text-[11px] sm:text-xs font-medium text-[#5d574f]">
          {colOrder.map((c) => (
            <span key={c} aria-hidden="true">
              {FILES[c]}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
