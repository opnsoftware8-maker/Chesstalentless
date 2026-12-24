'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Eraser,
  Flame,
  FlipVertical2,
  Hand,
  Loader2,
  Play,
  PlusSquare,
  RotateCcw,
  Trash2,
  Undo2,
  AlertCircle,
} from 'lucide-react';
import {
  BLACK_PIECES,
  type Board,
  type Color,
  PIECE_NAMES_TH,
  type ParsedMove,
  type PieceCode,
  type SquareCoord,
  WHITE_PIECES,
  applyMoveToBoard,
  cloneBoard,
  coordToSquare,
  createEmptyBoard,
  createStartingBoard,
  evalToBarPercent,
  formatEvalScore,
  pieceColor,
  pieceNameTh,
  validateBoardForEngine,
} from '@/lib/chess';
import {
  DEFAULT_TIER_ID,
  ENGINE_TIERS,
  getEngineTier,
} from '@/lib/engine-tiers';
import { type EngineInfo, StockfishClient } from '@/lib/stockfish-worker';
import {
  type EnginePlayStyle,
  type TacticalEvaluation,
  formatPvPreview,
  selectBestCandidate,
} from '@/lib/tactics';
import { type BoardToolMode, PaperBoard } from './PaperBoard';
import { ChessPiece } from './ChessPiece';

interface HistorySnapshot {
  board: Board;
  turn: Color;
  lastMove: { from: SquareCoord; to: SquareCoord } | null;
}

type DepthLevel = 'fast' | 'medium' | 'deep';

const DEPTH_LABELS: { key: DepthLevel; label: string }[] = [
  { key: 'fast', label: 'เร็ว' },
  { key: 'medium', label: 'แรง' },
  { key: 'deep', label: 'ลึก' },
];

export function ChessWorkspace() {
  const [board, setBoard] = useState<Board>(() => createStartingBoard());
  const [turn, setTurn] = useState<Color>('w');
  const [mode, setMode] = useState<BoardToolMode>('move');
  const [selectedPalettePiece, setSelectedPalettePiece] = useState<PieceCode>('wQ');
  const [selectedSquare, setSelectedSquare] = useState<SquareCoord | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [lastMove, setLastMove] = useState<{ from: SquareCoord; to: SquareCoord } | null>(null);
  const [history, setHistory] = useState<HistorySnapshot[]>([]);

  // Stockfish 19 state
  const [tierId, setTierId] = useState<string>(DEFAULT_TIER_ID);
  const [depthLevel, setDepthLevel] = useState<DepthLevel>('medium');
  const [playStyle, setPlayStyle] = useState<EnginePlayStyle>('aggressive');
  const [isCalculating, setIsCalculating] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState<string | null>(null);
  const [engineInfo, setEngineInfo] = useState<EngineInfo | null>(null);
  const [bestMove, setBestMove] = useState<ParsedMove | null>(null);
  const [bestMoveEval, setBestMoveEval] = useState<TacticalEvaluation | null>(null);
  const [bestMoveTurn, setBestMoveTurn] = useState<Color>('w');
  const [bestMovePiece, setBestMovePiece] = useState<PieceCode | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const selectedTier = getEngineTier(tierId);
  const activeTargetDepth = selectedTier.depths[depthLevel];

  const engineRef = useRef<StockfishClient | null>(null);

  useEffect(() => {
    engineRef.current = new StockfishClient();
    return () => {
      engineRef.current?.terminate();
      engineRef.current = null;
    };
  }, []);

  const clearAnalysis = useCallback(() => {
    if (isCalculating) {
      engineRef.current?.stop();
      setIsCalculating(false);
    }
    setBestMove(null);
    setBestMoveEval(null);
    setBestMovePiece(null);
    setEngineInfo(null);
    setErrorMsg(null);
    setStatusNote(null);
  }, [isCalculating]);

  const pushHistory = useCallback(() => {
    setHistory((prev) => [
      ...prev.slice(-29),
      { board: cloneBoard(board), turn, lastMove },
    ]);
  }, [board, turn, lastMove]);

  const handleMovePiece = useCallback(
    (from: SquareCoord, to: SquareCoord) => {
      const moving = board[from.row][from.col];
      if (!moving) return;
      if (from.row === to.row && from.col === to.col) return;

      pushHistory();
      const nextBoard = applyMoveToBoard(board, from, to);
      setBoard(nextBoard);
      setLastMove({ from, to });
      setSelectedSquare(null);
      clearAnalysis();
    },
    [board, pushHistory, clearAnalysis]
  );

  const handlePlacePiece = useCallback(
    (piece: PieceCode, to: SquareCoord) => {
      pushHistory();
      const nextBoard = cloneBoard(board);
      nextBoard[to.row][to.col] = piece;
      setBoard(nextBoard);
      setSelectedSquare(null);
      clearAnalysis();
    },
    [board, pushHistory, clearAnalysis]
  );

  const handleSquareClick = useCallback(
    (coord: SquareCoord) => {
      const clickedPiece = board[coord.row][coord.col];

      if (mode === 'erase') {
        if (!clickedPiece) return;
        pushHistory();
        const nextBoard = cloneBoard(board);
        nextBoard[coord.row][coord.col] = null;
        setBoard(nextBoard);
        setSelectedSquare(null);
        clearAnalysis();
        return;
      }

      if (mode === 'place') {
        handlePlacePiece(selectedPalettePiece, coord);
        return;
      }

      // Move mode: freely select any piece and move it to any square (or switch selection)
      if (!selectedSquare) {
        if (clickedPiece) {
          setSelectedSquare(coord);
        }
        return;
      }

      if (selectedSquare.row === coord.row && selectedSquare.col === coord.col) {
        setSelectedSquare(null);
        return;
      }

      // If clicking another piece of same color while not dragging? Allow capturing own piece if wanted?
      // Better UX: in custom board sandbox, clicking another square moves the selected piece there
      // (capturing whatever enemy piece is there), while clicking another piece of the SAME color switches selection.
      const sourcePiece = board[selectedSquare.row][selectedSquare.col];
      if (
        sourcePiece &&
        clickedPiece &&
        pieceColor(sourcePiece) === pieceColor(clickedPiece)
      ) {
        setSelectedSquare(coord);
        return;
      }

      handleMovePiece(selectedSquare, coord);
    },
    [board, mode, selectedPalettePiece, selectedSquare, pushHistory, handlePlacePiece, handleMovePiece, clearAnalysis]
  );

  const handleTurnChange = (nextTurn: Color) => {
    if (nextTurn === turn) return;
    setTurn(nextTurn);
    clearAnalysis();
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setBoard(prev.board);
    setTurn(prev.turn);
    setLastMove(prev.lastMove);
    setSelectedSquare(null);
    clearAnalysis();
  };

  const handleReset = () => {
    pushHistory();
    setBoard(createStartingBoard());
    setTurn('w');
    setLastMove(null);
    setSelectedSquare(null);
    clearAnalysis();
  };

  const handleClearBoard = () => {
    pushHistory();
    setBoard(createEmptyBoard());
    setLastMove(null);
    setSelectedSquare(null);
    clearAnalysis();
  };

  const handleCalculate = async () => {
    if (isCalculating) {
      engineRef.current?.stop();
      setIsCalculating(false);
      return;
    }

    const validation = validateBoardForEngine(board, turn);
    if (!validation.valid || !validation.fen) {
      setErrorMsg(validation.error ?? 'ไม่สามารถคำนวณตำแหน่งหมากนี้ได้');
      setBestMove(null);
      setBestMovePiece(null);
      setEngineInfo(null);
      return;
    }

    setErrorMsg(null);
    setStatusNote(null);
    setBestMove(null);
    setBestMoveEval(null);
    setBestMovePiece(null);
    setEngineInfo(null);
    setIsCalculating(true);
    setLoadingStatus(null);

    const searchTurn = turn;
    const searchStyle = playStyle;
    const searchTier = selectedTier;
    const targetDepth = searchTier.depths[depthLevel];
    const multiPv = searchStyle === 'aggressive' ? 5 : 1;
    const boardSnapshot = cloneBoard(board);

    try {
      const client = engineRef.current ?? new StockfishClient();
      engineRef.current = client;

      const result = await client.analyze(validation.fen, targetDepth, {
        tier: searchTier,
        multiPv,
        onStatus: (msg) => {
          setLoadingStatus(msg);
        },
        onProgress: (info, candidates) => {
          setEngineInfo(info);
          if (candidates.length > 0 && info.depth >= 6) {
            const picked = selectBestCandidate(boardSnapshot, searchTurn, candidates, searchStyle);
            if (picked) {
              setBestMoveEval(picked);
            }
          }
        },
      });

      if (result.info) {
        setEngineInfo(result.info);
      }

      if (!result.bestMove && result.candidates.length === 0) {
        setStatusNote('ไม่มีตาเดินที่ถูกกติกาเหลืออยู่ (รุกจนหรืออับ)');
      } else {
        const picked = selectBestCandidate(
          boardSnapshot,
          searchTurn,
          result.candidates,
          searchStyle
        );
        const chosenMove = picked?.move ?? result.bestMove;
        if (!chosenMove) {
          setStatusNote('ไม่มีตาเดินที่ถูกกติกาเหลืออยู่ (รุกจนหรืออับ)');
        } else {
          setBestMove(chosenMove);
          setBestMoveEval(picked);
          setBestMoveTurn(searchTurn);
          setBestMovePiece(
            boardSnapshot[chosenMove.fromCoord.row][chosenMove.fromCoord.col]
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'SEARCH_CANCELLED') {
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดระหว่างประมวลผล Stockfish'
      );
    } finally {
      setIsCalculating(false);
      setLoadingStatus(null);
    }
  };

  const handleApplyBestMove = () => {
    if (!bestMove) return;
    pushHistory();
    const nextBoard = applyMoveToBoard(
      board,
      bestMove.fromCoord,
      bestMove.toCoord,
      bestMove.promotion
    );
    setBoard(nextBoard);
    setLastMove({ from: bestMove.fromCoord, to: bestMove.toCoord });
    setTurn(bestMoveTurn === 'w' ? 'b' : 'w');
    setSelectedSquare(null);
    setBestMove(null);
    setBestMoveEval(null);
    setBestMovePiece(null);
    setEngineInfo(null);
    setStatusNote(null);
  };

  const activeScoreType = bestMoveEval?.candidate.scoreType ?? engineInfo?.scoreType;
  const activeScoreValue = bestMoveEval?.candidate.scoreValue ?? engineInfo?.scoreValue;
  const activeDepth = bestMoveEval?.candidate.depth ?? engineInfo?.depth;

  const formattedEval =
    activeScoreType !== undefined && activeScoreValue !== undefined
      ? formatEvalScore(activeScoreType, activeScoreValue, bestMove ? bestMoveTurn : turn)
      : null;
  const barPercent = formattedEval ? evalToBarPercent(formattedEval.whitePerspectiveCp) : 50;
  const pvPreview = bestMoveEval?.candidate.pv?.length
    ? formatPvPreview(bestMoveEval.candidate.pv, 5)
    : '';

  return (
    <div className="min-h-screen w-full text-[#221f1c]">
      {/* Quiet single-row paper header */}
      <header className="border-b border-[#cdc5b5] bg-[#f3efe6]/90 px-4 sm:px-8 py-3.5">
        <div className="mx-auto flex max-w-[1220px] items-center justify-between gap-4">
          <div className="flex items-baseline gap-3 min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#221f1c] whitespace-nowrap">
              หมากรุกกระดาษ
            </h1>
            <span className="hidden sm:inline text-xs text-[#5d574f] whitespace-nowrap">
              กระดานคัสตอม · Stockfish 19
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#221f1c] hover:bg-[#e5decb] disabled:opacity-35 disabled:hover:bg-transparent transition-colors whitespace-nowrap rounded-sm border border-[#c8bfad] cursor-pointer disabled:cursor-not-allowed"
              aria-label="ย้อนกลับตาที่แล้ว"
            >
              <Undo2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">ย้อนกลับ</span>
            </button>
            <button
              type="button"
              onClick={() => setFlipped((f) => !f)}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#221f1c] hover:bg-[#e5decb] transition-colors whitespace-nowrap rounded-sm border border-[#c8bfad] cursor-pointer"
              aria-label="พลิกกระดาน"
            >
              <FlipVertical2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">พลิกกระดาน</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main drafting desk layout */}
      <main className="mx-auto grid max-w-[1220px] grid-cols-1 lg:grid-cols-[minmax(0,1fr)_390px] items-start gap-6 lg:gap-10 px-4 sm:px-8 py-5 sm:py-8">
        {/* Dominant focal anchor: Paper chess board */}
        <section
          className="flex flex-col items-center w-full"
          aria-label="พื้นที่กระดานหมากรุก"
        >
          <PaperBoard
            board={board}
            flipped={flipped}
            mode={mode}
            selectedPalettePiece={selectedPalettePiece}
            selectedSquare={selectedSquare}
            bestMove={bestMove}
            isBrilliantMove={Boolean(bestMoveEval?.isBrilliant)}
            lastMove={lastMove}
            onSquareClick={handleSquareClick}
            onMovePiece={handleMovePiece}
            onDropPalettePiece={handlePlacePiece}
          />
          <p className="mt-3 text-xs text-[#5d574f] text-center">
            {mode === 'move' &&
              (selectedSquare
                ? `เลือก ${board[selectedSquare.row][selectedSquare.col] ? pieceNameTh(board[selectedSquare.row][selectedSquare.col]!) : ''} ช่อง ${coordToSquare(selectedSquare.row, selectedSquare.col)} — คลิกช่องปลายทางเพื่อเดิน`
                : 'คลิกหรือลากหมากไปวางช่องไหนก็ได้ หรือลากตัวหมากจากกล่องด้านข้างลงกระดาน')}
            {mode === 'place' &&
              `กำลังเสก ${pieceNameTh(selectedPalettePiece)} — คลิกหรือแตะช่องบนกระดานเพื่อวาง`}
            {mode === 'erase' && 'โหมดลบหมาก — คลิกที่ตัวหมากบนกระดานเพื่อเอาออก'}
          </p>
        </section>

        {/* Flat paper drafting control panel */}
        <aside
          className="w-full border border-[#c8bfad] bg-[#ede7da] divide-y divide-[#cfc7b6]"
          aria-label="แผงควบคุมกระดานและคำนวณ"
        >
          {/* 1. Primary Action: Calculate Best Move */}
          <div className="p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#221f1c]">
                คำนวณตาเดินที่ดีที่สุด
              </h2>
              <div
                className="flex items-center gap-0.5 bg-[#e2dbc9] p-0.5 rounded-sm border border-[#ccc3b2]"
                role="group"
                aria-label="ความลึกการคำนวณ"
              >
                {DEPTH_LABELS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setDepthLevel(preset.key)}
                    aria-pressed={depthLevel === preset.key}
                    className={`px-2 py-1 text-[11px] font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                      depthLevel === preset.key
                        ? 'bg-[#faf7f0] text-[#221f1c] shadow-xs'
                        : 'text-[#5d574f] hover:text-[#221f1c]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Engine Tier Selector (ranked strongest -> weaker) */}
            <div className="space-y-1.5">
              <label
                htmlFor="engine-tier-select"
                className="block text-[11px] font-medium text-[#5d574f]"
              >
                ระดับความแรงบอท (ไล่จากโหดสุด)
              </label>
              <select
                id="engine-tier-select"
                value={tierId}
                onChange={(e) => {
                  setTierId(e.target.value);
                  clearAnalysis();
                }}
                data-testid="engine-tier-select"
                className="w-full bg-[#faf7f0] border border-[#b9b09e] text-[#221f1c] text-xs font-medium px-3 py-2.5 rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-[#be261c] cursor-pointer"
              >
                {ENGINE_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.id}>
                    {tier.labelTh}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#5d574f]">
                {selectedTier.shortDescTh} · เป้าหมายความลึก {activeTargetDepth}
              </p>
            </div>

            {/* Style toggle: Normal vs Aggressive Breakthrough */}
            <div
              className="grid grid-cols-2 gap-1 p-1 bg-[#e2dbc9] border border-[#ccc3b2] rounded-sm"
              role="group"
              aria-label="สไตล์การคำนวณ"
            >
              <button
                type="button"
                onClick={() => {
                  setPlayStyle('normal');
                  clearAnalysis();
                }}
                aria-pressed={playStyle === 'normal'}
                data-testid="style-normal"
                className={`py-1.5 px-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  playStyle === 'normal'
                    ? 'bg-[#faf7f0] text-[#221f1c] shadow-xs'
                    : 'text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                ปกติ (แม่นสุด)
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlayStyle('aggressive');
                  clearAnalysis();
                }}
                aria-pressed={playStyle === 'aggressive'}
                data-testid="style-aggressive"
                className={`inline-flex items-center justify-center gap-1 py-1.5 px-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  playStyle === 'aggressive'
                    ? 'bg-[#faf7f0] text-[#be261c] shadow-xs'
                    : 'text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                <span>บุกดุ · เสียสละ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCalculate}
              data-testid="calculate-button"
              className={`w-full inline-flex items-center justify-center gap-2 py-3 px-4 text-sm font-semibold tracking-wide rounded-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#be261c] ${
                isCalculating
                  ? 'bg-[#2a2622] text-[#faf7f0] hover:bg-[#3c3731]'
                  : 'bg-[#be261c] text-[#fffdf7] hover:bg-[#9f1e15]'
              }`}
            >
              {isCalculating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>
                    {engineInfo
                      ? `หยุดคำนวณ (ลึก ${engineInfo.depth}/${activeTargetDepth})`
                      : loadingStatus ?? 'กำลังโหลด Stockfish...'}
                  </span>
                </>
              ) : (
                <>
                  <Calculator className="h-4 w-4" />
                  <span>คำนวณ</span>
                </>
              )}
            </button>

            {/* Validation / Error banner */}
            {errorMsg && (
              <div
                role="alert"
                className="flex items-start gap-2.5 bg-[#f7e7e5] border border-[#d6a39e] px-3 py-2.5 text-xs text-[#7d1812] leading-relaxed"
                data-testid="engine-error"
              >
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* Status / mate / stalemate notice */}
            {statusNote && (
              <div className="bg-[#faf7f0] border border-[#cfc7b6] px-3 py-2.5 text-xs font-medium text-[#221f1c]">
                {statusNote}
              </div>
            )}

            {/* Live or Final Best Move Result */}
            {(bestMove || (isCalculating && engineInfo)) && (
              <div className="space-y-3 pt-1" data-testid="best-move-result">
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p
                      className={`text-[11px] font-medium ${
                        bestMoveEval?.isBrilliant
                          ? 'text-[#0d7377]'
                          : 'text-[#5d574f]'
                      }`}
                      data-testid="tactical-tag"
                    >
                      {isCalculating
                        ? bestMoveEval
                          ? `กำลังค้นหา... · ${bestMoveEval.tagTh}`
                          : 'กำลังประมวลผล...'
                        : bestMoveEval?.tagTh ?? 'ตาแนะนำ (ชี้ลูกศรบนกระดาน)'}
                    </p>
                    {bestMove ? (
                      <div className="mt-0.5 flex items-center gap-2 text-[#221f1c]">
                        <span
                          className={`font-mono text-2xl font-semibold tabular-nums tracking-tight ${
                            bestMoveEval?.isBrilliant
                              ? 'text-[#0d7377]'
                              : 'text-[#be261c]'
                          }`}
                        >
                          {bestMove.from}
                        </span>
                        <ArrowRight
                          className={`h-5 w-5 ${
                            bestMoveEval?.isBrilliant
                              ? 'text-[#0d7377]'
                              : 'text-[#be261c]'
                          }`}
                        />
                        <span
                          className={`font-mono text-2xl font-semibold tabular-nums tracking-tight ${
                            bestMoveEval?.isBrilliant
                              ? 'text-[#0d7377]'
                              : 'text-[#be261c]'
                          }`}
                        >
                          {bestMove.to}
                        </span>
                        {bestMoveEval?.isBrilliant && (
                          <span className="font-display text-lg font-bold text-[#0d7377]">
                            !!
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="mt-0.5 font-mono text-lg font-medium text-[#5d574f] tabular-nums">
                        {bestMoveEval
                          ? `${bestMoveEval.move.from} → ${bestMoveEval.move.to}`
                          : engineInfo?.pv[0]
                          ? `${engineInfo.pv[0].slice(0, 2)} → ${engineInfo.pv[0].slice(2, 4)}`
                          : '...'}
                      </p>
                    )}
                    {bestMove && bestMovePiece && (
                      <p className="text-xs text-[#4a453e] mt-0.5">
                        เดิน{pieceNameTh(bestMovePiece)} จาก {bestMove.from} ไป {bestMove.to}
                        {bestMove.promotion
                          ? ` (เลื่อนเป็น${PIECE_NAMES_TH[bestMove.promotion]})`
                          : ''}
                      </p>
                    )}
                  </div>

                  {formattedEval && (
                    <div className="text-right shrink-0">
                      <p className="text-[11px] text-[#5d574f]">
                        คะแนน · ลึก {activeDepth}
                      </p>
                      <p
                        className={`text-base font-semibold text-[#221f1c] ${
                          activeScoreType === 'mate'
                            ? 'font-sans'
                            : 'font-mono tabular-nums'
                        }`}
                      >
                        {formattedEval.text}
                      </p>
                    </div>
                  )}
                </div>

                {/* Simple paper eval balance bar (White vs Black) */}
                {formattedEval && (
                  <div
                    className="h-2 w-full overflow-hidden border border-[#2a2622] bg-[#2a2622]"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full bg-[#fffdf7] transition-all duration-300"
                      style={{ width: `${barPercent}%` }}
                    />
                  </div>
                )}

                {pvPreview && !isCalculating && (
                  <p className="text-[11px] text-[#5d574f] leading-relaxed">
                    <span>แนวบุกต่อ: </span>
                    <span className="font-mono text-[#221f1c]">{pvPreview}</span>
                  </p>
                )}

                {bestMove && !isCalculating && (
                  <button
                    type="button"
                    onClick={handleApplyBestMove}
                    data-testid="apply-best-move"
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold text-[#221f1c] bg-[#faf7f0] border border-[#2a2622] hover:bg-[#221f1c] hover:text-[#faf7f0] transition-colors cursor-pointer rounded-sm"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>เดินตามคำแนะนำ</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* 2. Side to Move Selector ("ติ๊กว่านี่ตาของฝ่ายไหน") */}
          <div className="p-5 space-y-2.5">
            <h2 className="text-sm font-semibold text-[#221f1c]">
              ตาเดินของฝ่ายไหน
            </h2>
            <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="เลือกฝ่ายที่ต้องเดิน">
              <button
                type="button"
                role="radio"
                aria-checked={turn === 'w'}
                onClick={() => handleTurnChange('w')}
                data-testid="turn-white"
                className={`flex items-center justify-center gap-2.5 py-2.5 px-3 text-sm font-medium rounded-sm border transition-colors cursor-pointer ${
                  turn === 'w'
                    ? 'bg-[#faf7f0] border-[#be261c] text-[#221f1c] ring-1 ring-[#be261c]'
                    : 'bg-[#e6dfd0] border-[#c8bfad] text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                <span
                  className="h-4 w-4 rounded-full bg-[#fffdf7] border-2 border-[#221f1c] shrink-0"
                  aria-hidden="true"
                />
                <span>ฝ่ายขาว</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={turn === 'b'}
                onClick={() => handleTurnChange('b')}
                data-testid="turn-black"
                className={`flex items-center justify-center gap-2.5 py-2.5 px-3 text-sm font-medium rounded-sm border transition-colors cursor-pointer ${
                  turn === 'b'
                    ? 'bg-[#faf7f0] border-[#be261c] text-[#221f1c] ring-1 ring-[#be261c]'
                    : 'bg-[#e6dfd0] border-[#c8bfad] text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                <span
                  className="h-4 w-4 rounded-full bg-[#221f1c] border-2 border-[#221f1c] shrink-0"
                  aria-hidden="true"
                />
                <span>ฝ่ายดำ</span>
              </button>
            </div>
          </div>

          {/* 3. Tool Mode & Piece Spawner Palette */}
          <div className="p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-[#221f1c]">
                เครื่องมือจัดหมาก
              </h2>
            </div>

            <div
              className="grid grid-cols-3 gap-1 p-1 bg-[#e2dbc9] border border-[#ccc3b2] rounded-sm"
              role="group"
              aria-label="โหมดการแก้ไขกระดาน"
            >
              <button
                type="button"
                onClick={() => setMode('move')}
                aria-pressed={mode === 'move'}
                data-testid="mode-move"
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'move'
                    ? 'bg-[#faf7f0] text-[#221f1c] shadow-xs'
                    : 'text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                <Hand className="h-3.5 w-3.5" />
                <span>เดินหมาก</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('place')}
                aria-pressed={mode === 'place'}
                data-testid="mode-place"
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'place'
                    ? 'bg-[#faf7f0] text-[#221f1c] shadow-xs'
                    : 'text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                <PlusSquare className="h-3.5 w-3.5" />
                <span>เสกหมาก</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('erase');
                  setSelectedSquare(null);
                }}
                aria-pressed={mode === 'erase'}
                data-testid="mode-erase"
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2 text-xs font-medium rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'erase'
                    ? 'bg-[#faf7f0] text-[#be261c] shadow-xs'
                    : 'text-[#5d574f] hover:text-[#221f1c]'
                }`}
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>ลบหมาก</span>
              </button>
            </div>

            {/* Piece Palette (click to pick & switch to place mode, or drag straight to board) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#5d574f]">
                <span>เสกหมากขาว</span>
                <span>คลิกเลือก หรือลากลงกระดาน</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {WHITE_PIECES.map((piece) => {
                  const active = mode === 'place' && selectedPalettePiece === piece;
                  return (
                    <button
                      key={piece}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/json',
                          JSON.stringify({ kind: 'palette', piece })
                        );
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        setSelectedPalettePiece(piece);
                        setMode('place');
                        setSelectedSquare(null);
                      }}
                      aria-label={`เลือกเสก${pieceNameTh(piece)}`}
                      aria-pressed={active}
                      data-palette={piece}
                      className={`aspect-square p-1 rounded-sm border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#faf7f0] border-[#be261c] ring-1 ring-[#be261c]'
                          : 'bg-[#e6dfd0] border-[#c8bfad] hover:bg-[#faf7f0]'
                      }`}
                    >
                      <ChessPiece piece={piece} />
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] text-[#5d574f] pt-1">เสกหมากดำ</p>
              <div className="grid grid-cols-6 gap-1.5">
                {BLACK_PIECES.map((piece) => {
                  const active = mode === 'place' && selectedPalettePiece === piece;
                  return (
                    <button
                      key={piece}
                      type="button"
                      draggable
                      onDragStart={(e) => {
                        e.dataTransfer.setData(
                          'application/json',
                          JSON.stringify({ kind: 'palette', piece })
                        );
                        e.dataTransfer.effectAllowed = 'copy';
                      }}
                      onClick={() => {
                        setSelectedPalettePiece(piece);
                        setMode('place');
                        setSelectedSquare(null);
                      }}
                      aria-label={`เลือกเสก${pieceNameTh(piece)}`}
                      aria-pressed={active}
                      data-palette={piece}
                      className={`aspect-square p-1 rounded-sm border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#faf7f0] border-[#be261c] ring-1 ring-[#be261c]'
                          : 'bg-[#e6dfd0] border-[#c8bfad] hover:bg-[#faf7f0]'
                      }`}
                    >
                      <ChessPiece piece={piece} />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 4. Board Preset Actions */}
          <div className="p-5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#221f1c] bg-[#f4efe4] border border-[#c8bfad] hover:bg-[#faf7f0] transition-colors rounded-sm cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>ตั้งกระดานเริ่ม</span>
            </button>
            <button
              type="button"
              onClick={handleClearBoard}
              data-testid="clear-board"
              className="inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-medium text-[#7d1812] bg-[#f4efe4] border border-[#c8bfad] hover:bg-[#f7e7e5] hover:border-[#d6a39e] transition-colors rounded-sm cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>ล้างกระดาน</span>
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}
