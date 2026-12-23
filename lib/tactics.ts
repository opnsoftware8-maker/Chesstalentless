import {
  type Board,
  type Color,
  type ParsedMove,
  type PieceCode,
  type PieceType,
  applyMoveToBoard,
  coordToSquare,
  findKing,
  isKingInCheck,
  isSquareAttacked,
  parseUciMove,
  pieceColor,
  pieceType,
} from './chess';

export type EnginePlayStyle = 'normal' | 'aggressive';

export interface EngineCandidate {
  multipv: number;
  depth: number;
  scoreType: 'cp' | 'mate';
  scoreValue: number; // relative to side to move
  pv: string[];
  nodes?: number;
  nps?: number;
}

export interface TacticalEvaluation {
  candidate: EngineCandidate;
  move: ParsedMove;
  piece: PieceCode;
  sideCp: number; // normalized centipawn score from side-to-move perspective (mate -> ±15000..±10000)
  evalDropCp: number; // >= 0, how much weaker than top MultiPV 1 line
  isBrilliant: boolean;
  isGambit: boolean;
  givesCheck: boolean;
  isMate: boolean;
  mateIn: number | null;
  isCapture: boolean;
  kingZoneHits: number;
  attackScore: number;
  tagTh: string;
}

const PIECE_VALUES: Record<PieceType, number> = {
  p: 1,
  n: 3,
  b: 3,
  r: 5,
  q: 9,
  k: 0,
};

export function totalMaterial(board: Board, color: Color): number {
  let sum = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p && pieceColor(p) === color) {
        sum += PIECE_VALUES[pieceType(p)];
      }
    }
  }
  return sum;
}

export function normalizeSideCp(scoreType: 'cp' | 'mate', scoreValue: number): number {
  if (scoreType === 'mate') {
    if (scoreValue === 0) return -15000;
    // Closer mate scores strictly higher: mate in 1 = 14900, mate in 2 = 14800, etc.
    if (scoreValue > 0) return 15000 - Math.min(scoreValue, 50) * 100;
    return -15000 + Math.min(Math.abs(scoreValue), 50) * 100;
  }
  return scoreValue;
}

function getCheapestAttackerValue(
  board: Board,
  targetRow: number,
  targetCol: number,
  attackerColor: Color
): number | null {
  let minVal = Infinity;

  // Pawn
  const pawnDir = attackerColor === 'w' ? 1 : -1;
  const pawnCode: PieceCode = attackerColor === 'w' ? 'wP' : 'bP';
  for (const dc of [-1, 1]) {
    const r = targetRow + pawnDir;
    const c = targetCol + dc;
    if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r][c] === pawnCode) {
      return PIECE_VALUES.p;
    }
  }

  // Knight
  const knightCode: PieceCode = attackerColor === 'w' ? 'wN' : 'bN';
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  for (const [dr, dc] of knightOffsets) {
    const r = targetRow + dr;
    const c = targetCol + dc;
    if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r][c] === knightCode) {
      minVal = Math.min(minVal, PIECE_VALUES.n);
    }
  }

  // Diagonal sliders (B/Q)
  const bishopCode: PieceCode = attackerColor === 'w' ? 'wB' : 'bB';
  const queenCode: PieceCode = attackerColor === 'w' ? 'wQ' : 'bQ';
  for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    let r = targetRow + dr;
    let c = targetCol + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r][c];
      if (p) {
        if (p === bishopCode) minVal = Math.min(minVal, PIECE_VALUES.b);
        else if (p === queenCode) minVal = Math.min(minVal, PIECE_VALUES.q);
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // Straight sliders (R/Q)
  const rookCode: PieceCode = attackerColor === 'w' ? 'wR' : 'bR';
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let r = targetRow + dr;
    let c = targetCol + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      const p = board[r][c];
      if (p) {
        if (p === rookCode) minVal = Math.min(minVal, PIECE_VALUES.r);
        else if (p === queenCode) minVal = Math.min(minVal, PIECE_VALUES.q);
        break;
      }
      r += dr;
      c += dc;
    }
  }

  // King
  const kingCode: PieceCode = attackerColor === 'w' ? 'wK' : 'bK';
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = targetRow + dr;
      const c = targetCol + dc;
      if (r >= 0 && r < 8 && c >= 0 && c < 8 && board[r][c] === kingCode) {
        if (minVal === Infinity) minVal = 99;
      }
    }
  }

  return minVal === Infinity ? null : minVal;
}

function countKingZoneAttacks(board: Board, attacker: Color, defender: Color): number {
  const king = findKing(board, defender);
  if (!king) return 0;
  let hits = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const r = king.row + dr;
      const c = king.col + dc;
      if (r >= 0 && r < 8 && c >= 0 && c < 8 && isSquareAttacked(board, r, c, attacker)) {
        hits += 1;
      }
    }
  }
  return hits;
}

function countAttackedHighValuePieces(board: Board, attacker: Color, enemy: Color): number {
  let count = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p || pieceColor(p) !== enemy) continue;
      const t = pieceType(p);
      if (t === 'q' || t === 'r') {
        if (isSquareAttacked(board, r, c, attacker)) count += 1;
      }
    }
  }
  return count;
}

/**
 * Analyzes a single Stockfish candidate move for genuine sacrifices, checks,
 * king-zone breakthroughs, and aggressive tactical pressure.
 */
export function evaluateCandidateTactics(
  board: Board,
  turn: Color,
  candidate: EngineCandidate,
  topSideCp: number
): TacticalEvaluation | null {
  const firstUci = candidate.pv[0];
  if (!firstUci) return null;
  const move = parseUciMove(firstUci);
  if (!move) return null;

  const movingPiece = board[move.fromCoord.row][move.fromCoord.col];
  if (!movingPiece) return null;

  const enemy: Color = turn === 'w' ? 'b' : 'w';
  const movedType = pieceType(movingPiece);
  const movedValue = PIECE_VALUES[movedType];
  const capturedPiece = board[move.toCoord.row][move.toCoord.col];
  const capturedValue = capturedPiece ? PIECE_VALUES[pieceType(capturedPiece)] : 0;
  const isCapture = Boolean(capturedPiece);

  const afterMove = applyMoveToBoard(board, move.fromCoord, move.toCoord, move.promotion);
  const givesCheck = isKingInCheck(afterMove, enemy);
  const isMate = candidate.scoreType === 'mate' && candidate.scoreValue > 0;
  const mateIn = isMate ? candidate.scoreValue : null;

  const sideCp = normalizeSideCp(candidate.scoreType, candidate.scoreValue);
  const evalDropCp = Math.max(0, topSideCp - sideCp);

  // Determine whether the move genuinely sacrifices material (piece sac, exchange sac, or queen sac)
  const cheapestEnemyAttacker = getCheapestAttackerValue(
    afterMove,
    move.toCoord.row,
    move.toCoord.col,
    enemy
  );
  const isSquareDefendedByAlly = isSquareAttacked(
    afterMove,
    move.toCoord.row,
    move.toCoord.col,
    turn
  );

  // Immediate net material offer on the destination square
  const immediateLossIfTaken =
    cheapestEnemyAttacker !== null
      ? !isSquareDefendedByAlly
        ? movedValue - capturedValue
        : cheapestEnemyAttacker < movedValue
        ? movedValue - capturedValue
        : 0
      : 0;

  // Confirm via Stockfish's own PV through our recapture (ply 3) so simple equal trades (Qxd1 Rxd1) are NEVER falsely tagged Brilliant!
  let pvMaterialDrop = 0;
  const beforeBalance = totalMaterial(board, turn) - totalMaterial(board, enemy);
  if (candidate.pv.length >= 3) {
    const reply = parseUciMove(candidate.pv[1]);
    const recapture = parseUciMove(candidate.pv[2]);
    if (reply && recapture) {
      const afterReply = applyMoveToBoard(afterMove, reply.fromCoord, reply.toCoord, reply.promotion);
      const afterRecapture = applyMoveToBoard(
        afterReply,
        recapture.fromCoord,
        recapture.toCoord,
        recapture.promotion
      );
      const afterRecaptureBalance =
        totalMaterial(afterRecapture, turn) - totalMaterial(afterRecapture, enemy);
      pvMaterialDrop = Math.max(0, beforeBalance - afterRecaptureBalance);
    }
  } else if (candidate.pv.length === 2) {
    const reply = parseUciMove(candidate.pv[1]);
    if (reply) {
      const afterReply = applyMoveToBoard(afterMove, reply.fromCoord, reply.toCoord, reply.promotion);
      // Only count 2-ply drop if the opponent did NOT merely capture a piece that we can immediately recapture
      const replySquareDefended = isSquareAttacked(afterReply, reply.toCoord.row, reply.toCoord.col, turn);
      if (!replySquareDefended) {
        const afterReplyBalance = totalMaterial(afterReply, turn) - totalMaterial(afterReply, enemy);
        pvMaterialDrop = Math.max(0, beforeBalance - afterReplyBalance);
      }
    }
  }

  // Genuine sacrifice MUST be sound according to Stockfish (never a blunder!)
  const isSoundMove =
    isMate ||
    (evalDropCp <= 75 && sideCp >= -45) ||
    (evalDropCp <= 120 && sideCp >= 220);

  // Avoid tagging trivial +15 material garbage-time moves as "Brilliant"
  const notTriviallyAlreadyCrushing = topSideCp < 900 || isMate;

  const isPieceSacrificeOffer =
    movedType !== 'p' &&
    movedType !== 'k' &&
    ((immediateLossIfTaken >= 2) ||
      (pvMaterialDrop >= 2 && movedValue >= 3 && !isMate));

  const isBrilliant =
    isSoundMove &&
    notTriviallyAlreadyCrushing &&
    isPieceSacrificeOffer;

  const isGambit =
    isSoundMove &&
    !isBrilliant &&
    movedType === 'p' &&
    cheapestEnemyAttacker !== null &&
    !isSquareDefendedByAlly &&
    capturedValue === 0 &&
    topSideCp < 300;

  // King-zone pressure delta
  const kingBefore = countKingZoneAttacks(board, turn, enemy);
  const kingAfter = countKingZoneAttacks(afterMove, turn, enemy);
  const kingZoneHits = Math.max(0, kingAfter - kingBefore);

  // Distance closer to enemy king
  const enemyKing = findKing(board, enemy);
  let approachBonus = 0;
  if (enemyKing && movedType !== 'k') {
    const distBefore = Math.hypot(
      move.fromCoord.row - enemyKing.row,
      move.fromCoord.col - enemyKing.col
    );
    const distAfter = Math.hypot(
      move.toCoord.row - enemyKing.row,
      move.toCoord.col - enemyKing.col
    );
    if (distAfter < distBefore) {
      approachBonus = Math.min(28, (distBefore - distAfter) * 8);
    }
  }

  // Deep pawn breakthrough
  const advancedRank = turn === 'w' ? 7 - move.toCoord.row : move.toCoord.row;
  const pawnBreakBonus =
    movedType === 'p' && advancedRank >= 3
      ? Math.min(44, (advancedRank - 2) * 14)
      : 0;

  // Newly threatened high-value enemy pieces (Queen / Rook)
  const threatBefore = countAttackedHighValuePieces(board, turn, enemy);
  const threatAfter = countAttackedHighValuePieces(afterMove, turn, enemy);
  const threatBonus = threatAfter > threatBefore ? (threatAfter - threatBefore) * 20 : 0;

  // Weighted aggressive score — eligible pool already strictly caps evalDropCp so blunders are impossible
  let attackScore = sideCp * 0.35 - evalDropCp * 0.85;
  if (isMate && mateIn !== null) {
    attackScore += 10000 - mateIn * 100;
  }
  if (isBrilliant) attackScore += 280;
  if (isGambit) attackScore += 85;
  if (givesCheck) attackScore += 90;
  attackScore += Math.min(100, kingZoneHits * 22);
  attackScore += approachBonus + pawnBreakBonus + threatBonus;
  if (isCapture) attackScore += 20 + Math.min(24, capturedValue * 3);

  // Choose clean editorial Thai label matching what actually happened on the board
  let tagTh = 'ตาเดินดีที่สุด';
  if (isMate && mateIn !== null) {
    tagTh = isBrilliant
      ? `!! เสียสละรุกจนใน ${mateIn} ตา`
      : `รุกจนใน ${mateIn} ตา`;
  } else if (isBrilliant && givesCheck) {
    tagTh = '!! เสียสละ · รุก';
  } else if (isBrilliant) {
    tagTh = '!! เสียสละหมาก';
  } else if (isGambit) {
    tagTh = 'กัมบิท · เสียสละเบี้ย';
  } else if (givesCheck && kingZoneHits > 0) {
    tagTh = 'รุกบุกทะลวง';
  } else if (givesCheck) {
    tagTh = 'รุกบีบเกม';
  } else if (kingZoneHits >= 2) {
    tagTh = 'บุกเข้าเขตคิง';
  } else if (pawnBreakBonus >= 28 || (isCapture && kingZoneHits >= 1)) {
    tagTh = 'ทะลวงแนว';
  }

  return {
    candidate,
    move,
    piece: movingPiece,
    sideCp,
    evalDropCp,
    isBrilliant,
    isGambit,
    givesCheck,
    isMate,
    mateIn,
    isCapture,
    kingZoneHits,
    attackScore,
    tagTh,
  };
}

/**
 * Selects the best move from Stockfish MultiPV candidates according to play style:
 * - `normal`: Always returns the top MultiPV 1 engine line, while still annotating if it's a Brilliant sacrifice!
 * - `aggressive`: Picks the sharpest sound sacrifice/breakthrough within a strict eval-loss budget so the bot plays ruthlessly without blundering.
 */
export function selectBestCandidate(
  board: Board,
  turn: Color,
  candidates: EngineCandidate[],
  style: EnginePlayStyle
): TacticalEvaluation | null {
  if (candidates.length === 0) return null;

  // Sort by Stockfish's pure objective evaluation descending
  const sortedByEval = [...candidates].sort((a, b) => {
    return normalizeSideCp(b.scoreType, b.scoreValue) - normalizeSideCp(a.scoreType, a.scoreValue);
  });
  const topCandidate = sortedByEval[0];
  const topSideCp = normalizeSideCp(topCandidate.scoreType, topCandidate.scoreValue);

  const evaluations = sortedByEval
    .map((c) => evaluateCandidateTactics(board, turn, c, topSideCp))
    .filter((e): e is TacticalEvaluation => e !== null);

  if (evaluations.length === 0) return null;

  if (style === 'normal') {
    return evaluations[0];
  }

  // Aggressive breakthrough mode: filter strictly to non-blundering candidates
  const isTopMate = topCandidate.scoreType === 'mate' && topCandidate.scoreValue > 0;
  const eligible = evaluations.filter((ev) => {
    if (isTopMate) {
      // If there's a forced mate, only consider mates (prefer sacrifice mate if same speed or faster!)
      return ev.isMate;
    }
    const maxDrop = topSideCp >= 250 ? 115 : 70;
    return ev.evalDropCp <= maxDrop;
  });

  const pool = eligible.length > 0 ? eligible : [evaluations[0]];
  pool.sort((a, b) => b.attackScore - a.attackScore);
  return pool[0];
}

/**
 * Formats a short UCI PV sequence into readable space-separated moves (e.g., "h7g6 → g5f7").
 */
export function formatPvPreview(pv: string[], maxPlies = 5): string {
  return pv
    .slice(0, maxPlies)
    .map((uci) => {
      const m = parseUciMove(uci);
      if (!m) return uci;
      const from = coordToSquare(m.fromCoord.row, m.fromCoord.col);
      const to = coordToSquare(m.toCoord.row, m.toCoord.col);
      return `${from}-${to}${m.promotion ? `=${m.promotion.toUpperCase()}` : ''}`;
    })
    .join('  ');
}
