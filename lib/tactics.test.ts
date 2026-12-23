import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBoardFromFen } from './chess';
import {
  type EngineCandidate,
  evaluateCandidateTactics,
  selectBestCandidate,
} from './tactics';

test('detects genuine Greek Gift bishop sacrifice (Bxh7+) as Brilliant and picks it in aggressive mode', () => {
  // Classic Greek Gift setup: White Bd3, Nf3, Qd1 attacking castled Black king on g8 with undefended h7 pawn
  const board = parseBoardFromFen(
    'r1bq1rk1/ppp2ppp/2n1pn2/3p4/3P4/3BPN2/PPP2PPP/RNBQ1RK1 w - - 0 1'
  );

  const quietMove: EngineCandidate = {
    multipv: 1,
    depth: 14,
    scoreType: 'cp',
    scoreValue: 180,
    pv: ['c2c3', 'e6e5'],
  };

  const greekGift: EngineCandidate = {
    multipv: 2,
    depth: 14,
    scoreType: 'cp',
    scoreValue: 165,
    pv: ['d3h7', 'g8h7', 'f3g5'],
  };

  const sacEval = evaluateCandidateTactics(board, 'w', greekGift, 180);
  assert.ok(sacEval);
  assert.equal(sacEval.isBrilliant, true);
  assert.equal(sacEval.givesCheck, true);
  assert.match(sacEval.tagTh, /เสียสละ/);

  const normalPick = selectBestCandidate(board, 'w', [quietMove, greekGift], 'normal');
  assert.equal(normalPick?.move.uci, 'c2c3');

  const aggressivePick = selectBestCandidate(board, 'w', [quietMove, greekGift], 'aggressive');
  assert.equal(aggressivePick?.move.uci, 'd3h7');
  assert.equal(aggressivePick?.isBrilliant, true);
});

test('never labels a blunder sacrifice as Brilliant or selects it in aggressive mode', () => {
  const board = parseBoardFromFen(
    'r1bq1rk1/ppp2ppp/2n1pn2/3p2N1/3P4/3BP3/PPP2PPP/RNBQ1RK1 w - - 0 1'
  );

  const safeMove: EngineCandidate = {
    multipv: 1,
    depth: 14,
    scoreType: 'cp',
    scoreValue: 80,
    pv: ['b1c3', 'e6e5'],
  };

  const blunderQueenSac: EngineCandidate = {
    multipv: 2,
    depth: 14,
    scoreType: 'cp',
    scoreValue: -650,
    pv: ['d1h5', 'f6h5'],
  };

  const blunderEval = evaluateCandidateTactics(board, 'w', blunderQueenSac, 80);
  assert.ok(blunderEval);
  assert.equal(blunderEval.isBrilliant, false);

  const aggressivePick = selectBestCandidate(board, 'w', [safeMove, blunderQueenSac], 'aggressive');
  assert.equal(aggressivePick?.move.uci, 'b1c3');
});

test('aggressive mode prioritizes faster forced mate when available', () => {
  const board = parseBoardFromFen('6k1/5ppp/8/8/8/8/5PPP/R5K1 w - - 0 1');
  const slowMate: EngineCandidate = {
    multipv: 1,
    depth: 14,
    scoreType: 'mate',
    scoreValue: 2,
    pv: ['a1a7', 'g8f8', 'a7a8'],
  };
  const fastMate: EngineCandidate = {
    multipv: 2,
    depth: 14,
    scoreType: 'mate',
    scoreValue: 1,
    pv: ['a1a8'],
  };

  const pick = selectBestCandidate(board, 'w', [slowMate, fastMate], 'aggressive');
  assert.equal(pick?.move.uci, 'a1a8');
  assert.equal(pick?.mateIn, 1);
});

test('detects sharp opening gambit pawn sacrifice when eval stays balanced', () => {
  const board = parseBoardFromFen('rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1');
  const quiet: EngineCandidate = {
    multipv: 1,
    depth: 14,
    scoreType: 'cp',
    scoreValue: 30,
    pv: ['g1f3', 'b8c6'],
  };
  const kingsGambit: EngineCandidate = {
    multipv: 2,
    depth: 14,
    scoreType: 'cp',
    scoreValue: -10,
    pv: ['f2f4', 'e5f4'],
  };

  const gambitEval = evaluateCandidateTactics(board, 'w', kingsGambit, 30);
  assert.ok(gambitEval);
  assert.equal(gambitEval.isGambit, true);
  assert.equal(gambitEval.tagTh, 'กัมบิท · เสียสละเบี้ย');

  const pick = selectBestCandidate(board, 'w', [quiet, kingsGambit], 'aggressive');
  assert.equal(pick?.move.uci, 'f2f4');
});

test('never falsely tags an equal Queen trade (d3-e2 Qxd1 Rxd1) as Brilliant', () => {
  const board = parseBoardFromFen('r2q2k1/5ppp/8/4P3/8/3B1N2/8/R2Q2K1 w - - 0 1');
  const queenTrade: EngineCandidate = {
    multipv: 1,
    depth: 10,
    scoreType: 'cp',
    scoreValue: 591,
    pv: ['d3e2', 'd8d1', 'a1d1'],
  };

  const tradeEval = evaluateCandidateTactics(board, 'w', queenTrade, 591);
  assert.ok(tradeEval);
  assert.equal(tradeEval.isBrilliant, false);
});
