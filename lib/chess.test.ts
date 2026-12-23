import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyMoveToBoard,
  boardToFen,
  coordToSquare,
  createEmptyBoard,
  createStartingBoard,
  evalToBarPercent,
  formatEvalScore,
  isKingInCheck,
  parseBoardFromFen,
  parseUciMove,
  squareToCoord,
  validateBoardForEngine,
} from './chess';

test('square and coordinate conversions round-trip accurately', () => {
  assert.equal(coordToSquare(7, 4), 'e1');
  assert.equal(coordToSquare(0, 0), 'a8');
  assert.deepEqual(squareToCoord('e1'), { row: 7, col: 4 });
  assert.deepEqual(squareToCoord('h8'), { row: 0, col: 7 });
  assert.equal(squareToCoord('z9'), null);
});

test('starting board produces standard initial FEN', () => {
  const board = createStartingBoard();
  assert.equal(
    boardToFen(board, 'w'),
    'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'
  );
  assert.equal(validateBoardForEngine(board, 'w').valid, true);
  assert.equal(validateBoardForEngine(board, 'b').valid, true);
});

test('validateBoardForEngine catches missing kings, duplicate kings, back-rank pawns, and illegal check', () => {
  const empty = createEmptyBoard();
  assert.equal(validateBoardForEngine(empty, 'w').valid, false);

  const twoWhiteKings = createEmptyBoard();
  twoWhiteKings[7][4] = 'wK';
  twoWhiteKings[6][4] = 'wK';
  twoWhiteKings[0][4] = 'bK';
  assert.equal(validateBoardForEngine(twoWhiteKings, 'w').valid, false);

  const backRankPawn = createEmptyBoard();
  backRankPawn[7][4] = 'wK';
  backRankPawn[0][4] = 'bK';
  backRankPawn[0][0] = 'wP';
  assert.equal(validateBoardForEngine(backRankPawn, 'w').valid, false);

  // Black king is attacked by white rook, yet it is White's turn -> illegal!
  const oppInCheck = createEmptyBoard();
  oppInCheck[7][4] = 'wK';
  oppInCheck[0][4] = 'bK';
  oppInCheck[4][4] = 'wR';
  assert.equal(isKingInCheck(oppInCheck, 'b'), true);
  assert.equal(validateBoardForEngine(oppInCheck, 'w').valid, false);
  // If it is Black's turn, it IS valid because Black must escape check
  assert.equal(validateBoardForEngine(oppInCheck, 'b').valid, true);
});

test('parseUciMove handles regular moves and promotions', () => {
  assert.deepEqual(parseUciMove('e2e4'), {
    from: 'e2',
    to: 'e4',
    fromCoord: { row: 6, col: 4 },
    toCoord: { row: 4, col: 4 },
    promotion: undefined,
    uci: 'e2e4',
  });
  assert.equal(parseUciMove('a7a8q')?.promotion, 'q');
  assert.equal(parseUciMove('bad'), null);
});

test('applyMoveToBoard handles castling and pawn promotion', () => {
  const board = parseBoardFromFen('r3k2r/P7/8/8/8/8/8/R3K2R w KQkq - 0 1');
  const castled = applyMoveToBoard(
    board,
    squareToCoord('e1')!,
    squareToCoord('g1')!
  );
  assert.equal(castled[7][6], 'wK');
  assert.equal(castled[7][5], 'wR');
  assert.equal(castled[7][4], null);
  assert.equal(castled[7][7], null);

  const promoted = applyMoveToBoard(
    board,
    squareToCoord('a7')!,
    squareToCoord('a8')!,
    'q'
  );
  assert.equal(promoted[0][0], 'wQ');
  assert.equal(promoted[1][0], null);
});

test('formatEvalScore converts Black perspective to White perspective accurately', () => {
  const wPlus = formatEvalScore('cp', 120, 'w');
  assert.equal(wPlus.text, '+1.20');
  assert.equal(wPlus.advantageSide, 'w');

  const bAheadFromBlackPov = formatEvalScore('cp', 250, 'b');
  assert.equal(bAheadFromBlackPov.text, '-2.50');
  assert.equal(bAheadFromBlackPov.advantageSide, 'b');

  const bMate = formatEvalScore('mate', 3, 'b');
  assert.equal(bMate.text, 'ดำรุกจนใน 3 ตา');
  assert.ok(evalToBarPercent(wPlus.whitePerspectiveCp) > 50);
  assert.ok(evalToBarPercent(bAheadFromBlackPov.whitePerspectiveCp) < 50);
});
