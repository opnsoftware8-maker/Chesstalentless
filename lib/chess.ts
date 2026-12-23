export type Color = 'w' | 'b';
export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
export type PieceCode =
  | 'wK' | 'wQ' | 'wR' | 'wB' | 'wN' | 'wP'
  | 'bK' | 'bQ' | 'bR' | 'bB' | 'bN' | 'bP';

export type Board = (PieceCode | null)[][]; // [row][col], row 0 = rank 8, col 0 = file a

export interface SquareCoord {
  row: number;
  col: number;
}

export interface ParsedMove {
  from: string;
  to: string;
  fromCoord: SquareCoord;
  toCoord: SquareCoord;
  promotion?: PieceType;
  uci: string;
}

export interface FenValidationResult {
  valid: boolean;
  error?: string;
  fen?: string;
}

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export const WHITE_PIECES: PieceCode[] = ['wK', 'wQ', 'wR', 'wB', 'wN', 'wP'];
export const BLACK_PIECES: PieceCode[] = ['bK', 'bQ', 'bR', 'bB', 'bN', 'bP'];

export const PIECE_NAMES_TH: Record<PieceType, string> = {
  k: 'คิง',
  q: 'ควีน',
  r: 'เรือ',
  b: 'บิชอป',
  n: 'ม้า',
  p: 'เบี้ย',
};

export const COLOR_NAMES_TH: Record<Color, string> = {
  w: 'ขาว',
  b: 'ดำ',
};

const PIECE_TO_FEN: Record<PieceCode, string> = {
  wK: 'K', wQ: 'Q', wR: 'R', wB: 'B', wN: 'N', wP: 'P',
  bK: 'k', bQ: 'q', bR: 'r', bB: 'b', bN: 'n', bP: 'p',
};

const FEN_TO_PIECE: Record<string, PieceCode> = {
  K: 'wK', Q: 'wQ', R: 'wR', B: 'wB', N: 'wN', P: 'wP',
  k: 'bK', q: 'bQ', r: 'bR', b: 'bB', n: 'bN', p: 'bP',
};

export function pieceColor(piece: PieceCode): Color {
  return piece[0] as Color;
}

export function pieceType(piece: PieceCode): PieceType {
  return piece[1].toLowerCase() as PieceType;
}

export function pieceNameTh(piece: PieceCode): string {
  const c = pieceColor(piece);
  const t = pieceType(piece);
  return `${PIECE_NAMES_TH[t]}${COLOR_NAMES_TH[c]}`;
}

export function createEmptyBoard(): Board {
  return Array.from({ length: 8 }, () => Array<PieceCode | null>(8).fill(null));
}

export function cloneBoard(board: Board): Board {
  return board.map((row) => [...row]);
}

export function createStartingBoard(): Board {
  return parseBoardFromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
}

export function parseBoardFromFen(fen: string): Board {
  const board = createEmptyBoard();
  const placement = fen.trim().split(/\s+/)[0];
  const rows = placement.split('/');
  if (rows.length !== 8) {
    throw new Error('FEN board placement must have 8 ranks');
  }
  for (let r = 0; r < 8; r++) {
    let c = 0;
    for (const ch of rows[r]) {
      if (ch >= '1' && ch <= '8') {
        c += Number(ch);
      } else {
        const piece = FEN_TO_PIECE[ch];
        if (!piece || c >= 8) {
          throw new Error(`Invalid FEN character "${ch}" at rank ${8 - r}`);
        }
        board[r][c] = piece;
        c += 1;
      }
    }
    if (c !== 8) {
      throw new Error(`Rank ${8 - r} does not have 8 squares`);
    }
  }
  return board;
}

export function coordToSquare(row: number, col: number): string {
  return `${FILES[col]}${RANKS[row]}`;
}

export function squareToCoord(square: string): SquareCoord | null {
  if (!/^[a-h][1-8]$/.test(square)) return null;
  const col = square.charCodeAt(0) - 97;
  const rank = Number(square[1]);
  const row = 8 - rank;
  return { row, col };
}

export function parseUciMove(uci: string): ParsedMove | null {
  const cleaned = uci.trim().toLowerCase();
  if (!/^[a-h][1-8][a-h][1-8][qrbn]?$/.test(cleaned)) return null;
  const from = cleaned.slice(0, 2);
  const to = cleaned.slice(2, 4);
  const fromCoord = squareToCoord(from);
  const toCoord = squareToCoord(to);
  if (!fromCoord || !toCoord) return null;
  const promotion = cleaned.length === 5 ? (cleaned[4] as PieceType) : undefined;
  return { from, to, fromCoord, toCoord, promotion, uci: cleaned };
}

function isInBounds(row: number, col: number): boolean {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

export function findKing(board: Board, color: Color): SquareCoord | null {
  const target: PieceCode = color === 'w' ? 'wK' : 'bK';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === target) return { row: r, col: c };
    }
  }
  return null;
}

/**
 * Checks whether a square is attacked by any piece of `attackerColor`.
 */
export function isSquareAttacked(
  board: Board,
  targetRow: number,
  targetCol: number,
  attackerColor: Color
): boolean {
  // Pawn attacks
  const pawnDir = attackerColor === 'w' ? 1 : -1; // white pawns attack from row+1 to row
  const pawnCode: PieceCode = attackerColor === 'w' ? 'wP' : 'bP';
  for (const dc of [-1, 1]) {
    const r = targetRow + pawnDir;
    const c = targetCol + dc;
    if (isInBounds(r, c) && board[r][c] === pawnCode) return true;
  }

  // Knight attacks
  const knightCode: PieceCode = attackerColor === 'w' ? 'wN' : 'bN';
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const r = targetRow + dr;
    const c = targetCol + dc;
    if (isInBounds(r, c) && board[r][c] === knightCode) return true;
  }

  // King attacks
  const kingCode: PieceCode = attackerColor === 'w' ? 'wK' : 'bK';
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = targetRow + dr;
      const c = targetCol + dc;
      if (isInBounds(r, c) && board[r][c] === kingCode) return true;
    }
  }

  // Straight sliders (Rook / Queen)
  const rookCode: PieceCode = attackerColor === 'w' ? 'wR' : 'bR';
  const queenCode: PieceCode = attackerColor === 'w' ? 'wQ' : 'bQ';
  const straightDirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of straightDirs) {
    let r = targetRow + dr;
    let c = targetCol + dc;
    while (isInBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p === rookCode || p === queenCode) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Diagonal sliders (Bishop / Queen)
  const bishopCode: PieceCode = attackerColor === 'w' ? 'wB' : 'bB';
  const diagDirs = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
  for (const [dr, dc] of diagDirs) {
    let r = targetRow + dr;
    let c = targetCol + dc;
    while (isInBounds(r, c)) {
      const p = board[r][c];
      if (p) {
        if (p === bishopCode || p === queenCode) return true;
        break;
      }
      r += dr;
      c += dc;
    }
  }

  return false;
}

export function isKingInCheck(board: Board, color: Color): boolean {
  const king = findKing(board, color);
  if (!king) return false;
  const enemy: Color = color === 'w' ? 'b' : 'w';
  return isSquareAttacked(board, king.row, king.col, enemy);
}

/**
 * Infers safe castling rights from the current custom board layout.
 * Only enables a castling flag if the respective king and rook stand on their home squares.
 */
export function inferCastlingRights(board: Board): string {
  let rights = '';
  if (board[7][4] === 'wK') {
    if (board[7][7] === 'wR') rights += 'K';
    if (board[7][0] === 'wR') rights += 'Q';
  }
  if (board[0][4] === 'bK') {
    if (board[0][7] === 'bR') rights += 'k';
    if (board[0][0] === 'bR') rights += 'q';
  }
  return rights || '-';
}

export function boardToFen(
  board: Board,
  turn: Color,
  castlingOverride?: string
): string {
  const rankStrings: string[] = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let line = '';
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece) {
        empty += 1;
      } else {
        if (empty > 0) {
          line += String(empty);
          empty = 0;
        }
        line += PIECE_TO_FEN[piece];
      }
    }
    if (empty > 0) line += String(empty);
    rankStrings.push(line);
  }
  const castling = castlingOverride ?? inferCastlingRights(board);
  return `${rankStrings.join('/')} ${turn} ${castling} - 0 1`;
}

/**
 * Validates that a custom board is legal enough for Stockfish to analyze without crashing.
 */
export function validateBoardForEngine(
  board: Board,
  turn: Color,
  castlingOverride?: string
): FenValidationResult {
  let wKings = 0;
  let bKings = 0;
  let pawnOnBackRank = false;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p === 'wK') wKings++;
      if (p === 'bK') bKings++;
      if ((p === 'wP' || p === 'bP') && (r === 0 || r === 7)) {
        pawnOnBackRank = true;
      }
    }
  }

  if (wKings !== 1) {
    return {
      valid: false,
      error:
        wKings === 0
          ? 'ต้องมีคิงขาวบนกระดาน 1 ตัวก่อนคำนวณ'
          : 'มีคิงขาวเกิน 1 ตัว กรุณาลบให้เหลือ 1 ตัว',
    };
  }
  if (bKings !== 1) {
    return {
      valid: false,
      error:
        bKings === 0
          ? 'ต้องมีคิงดำบนกระดาน 1 ตัวก่อนคำนวณ'
          : 'มีคิงดำเกิน 1 ตัว กรุณาลบให้เหลือ 1 ตัว',
    };
  }
  if (pawnOnBackRank) {
    return {
      valid: false,
      error: 'ห้ามวางเบี้ยไว้บนแถวที่ 1 หรือแถวที่ 8',
    };
  }

  const opponent: Color = turn === 'w' ? 'b' : 'w';
  if (isKingInCheck(board, opponent)) {
    const oppName = COLOR_NAMES_TH[opponent];
    const turnName = COLOR_NAMES_TH[turn];
    return {
      valid: false,
      error: `คิงฝ่าย${oppName}กำลังถูกรุกอยู่ ทั้งที่ตอนนี้เป็นตาฝ่าย${turnName} กรุณาสลับตาหรือย้ายหมาก`,
    };
  }

  return {
    valid: true,
    fen: boardToFen(board, turn, castlingOverride),
  };
}

/**
 * Applies a move (either free custom move or engine UCI move) cleanly onto a cloned board.
 * Handles castling rook motion, promotion, and diagonal pawn en passant-like capture if destination is empty.
 */
export function applyMoveToBoard(
  board: Board,
  from: SquareCoord,
  to: SquareCoord,
  promotion?: PieceType
): Board {
  const next = cloneBoard(board);
  const piece = next[from.row][from.col];
  if (!piece) return next;

  const color = pieceColor(piece);
  const type = pieceType(piece);

  // Castling rook shift
  if (type === 'k' && from.row === to.row && Math.abs(to.col - from.col) === 2) {
    if (to.col === 6) {
      // Kingside
      const rook = next[from.row][7];
      if (rook && pieceType(rook) === 'r') {
        next[from.row][5] = rook;
        next[from.row][7] = null;
      }
    } else if (to.col === 2) {
      // Queenside
      const rook = next[from.row][0];
      if (rook && pieceType(rook) === 'r') {
        next[from.row][3] = rook;
        next[from.row][0] = null;
      }
    }
  }

  // En passant style cleanup if a pawn moves diagonally onto an empty square and enemy pawn sits behind
  if (
    type === 'p' &&
    from.col !== to.col &&
    next[to.row][to.col] === null &&
    next[from.row][to.col] !== null &&
    pieceType(next[from.row][to.col]!) === 'p' &&
    pieceColor(next[from.row][to.col]!) !== color
  ) {
    next[from.row][to.col] = null;
  }

  let movedPiece: PieceCode = piece;
  if (promotion && type === 'p') {
    const promoUpper = promotion.toUpperCase();
    movedPiece = `${color}${promoUpper}` as PieceCode;
  }

  next[to.row][to.col] = movedPiece;
  next[from.row][from.col] = null;
  return next;
}

export function formatEvalScore(
  scoreType: 'cp' | 'mate',
  value: number,
  sideToMove: Color
): { text: string; whitePerspectiveCp: number; advantageSide: 'w' | 'b' | 'even' } {
  // Stockfish scores are ALWAYS relative to sideToMove. Convert to White perspective for clarity.
  const mult = sideToMove === 'w' ? 1 : -1;
  const whiteVal = value * mult;

  if (scoreType === 'mate') {
    const absMoves = Math.abs(whiteVal);
    if (whiteVal === 0) {
      return { text: 'รุกจน', whitePerspectiveCp: 0, advantageSide: 'even' };
    }
    return {
      text: whiteVal > 0 ? `ขาวรุกจนใน ${absMoves} ตา` : `ดำรุกจนใน ${absMoves} ตา`,
      whitePerspectiveCp: whiteVal > 0 ? 1500 : -1500,
      advantageSide: whiteVal > 0 ? 'w' : 'b',
    };
  }

  const pawns = whiteVal / 100;
  const sign = pawns > 0 ? '+' : '';
  return {
    text: `${sign}${pawns.toFixed(2)}`,
    whitePerspectiveCp: whiteVal,
    advantageSide: Math.abs(whiteVal) < 25 ? 'even' : whiteVal > 0 ? 'w' : 'b',
  };
}

/**
 * Returns a human-readable progress bar fraction [0..1] for White advantage.
 */
export function evalToBarPercent(whitePerspectiveCp: number): number {
  // Smooth sigmoid curve clamped gracefully between 5% and 95%
  const clamped = Math.max(-1500, Math.min(1500, whitePerspectiveCp));
  const pct = 50 + 50 * Math.tanh(clamped / 450);
  return Math.max(4, Math.min(96, pct));
}
