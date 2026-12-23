import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBestMoveLine, parseUciInfo } from './stockfish-worker';

test('parseUciInfo parses centipawn, multipv, and mate evaluations accurately', () => {
  const cpLine =
    'info depth 14 seldepth 18 multipv 2 score cp 42 nodes 123456 nps 450000 pv e2e4 e7e5 g1f3';
  assert.deepEqual(parseUciInfo(cpLine), {
    depth: 14,
    multipv: 2,
    scoreType: 'cp',
    scoreValue: 42,
    pv: ['e2e4', 'e7e5', 'g1f3'],
    nodes: 123456,
    nps: 450000,
  });

  const mateLine = 'info depth 12 score mate -3 pv d1h5 g7g6';
  assert.deepEqual(parseUciInfo(mateLine), {
    depth: 12,
    multipv: 1,
    scoreType: 'mate',
    scoreValue: -3,
    pv: ['d1h5', 'g7g6'],
    nodes: undefined,
    nps: undefined,
  });

  assert.equal(parseUciInfo('info string NNUE evaluation using network'), null);
});

test('parseBestMoveLine extracts UCI move or (none)', () => {
  assert.equal(parseBestMoveLine('bestmove e2e4 ponder e7e5'), 'e2e4');
  assert.equal(parseBestMoveLine('bestmove (none)'), '(none)');
  assert.equal(parseBestMoveLine('readyok'), null);
});
