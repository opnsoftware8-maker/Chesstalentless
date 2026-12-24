import { type ParsedMove, parseUciMove } from './chess';
import {
  DEFAULT_TIER_ID,
  type EngineTier,
  buildTierUciOptions,
  getEngineTier,
} from './engine-tiers';
import { type EngineCandidate } from './tactics';

export interface EngineInfo {
  depth: number;
  multipv: number;
  scoreType: 'cp' | 'mate';
  scoreValue: number; // relative to side to move
  pv: string[];
  nodes?: number;
  nps?: number;
}

export interface EngineResult {
  bestMove: ParsedMove | null;
  info: EngineInfo | null;
  candidates: EngineCandidate[];
  rawBestMove: string;
}

export function parseUciInfo(line: string): EngineInfo | null {
  if (!line.startsWith('info ')) return null;
  const depthMatch = line.match(/\bdepth\s+(\d+)/);
  const scoreMatch = line.match(/\bscore\s+(cp|mate)\s+(-?\d+)/);
  if (!depthMatch || !scoreMatch) return null;

  const multipvMatch = line.match(/\bmultipv\s+(\d+)/);
  const pvMatch = line.match(/\bpv\s+(.+)$/);
  const nodesMatch = line.match(/\bnodes\s+(\d+)/);
  const npsMatch = line.match(/\bnps\s+(\d+)/);

  return {
    depth: Number(depthMatch[1]),
    multipv: multipvMatch ? Number(multipvMatch[1]) : 1,
    scoreType: scoreMatch[1] as 'cp' | 'mate',
    scoreValue: Number(scoreMatch[2]),
    pv: pvMatch ? pvMatch[1].trim().split(/\s+/).slice(0, 8) : [],
    nodes: nodesMatch ? Number(nodesMatch[1]) : undefined,
    nps: npsMatch ? Number(npsMatch[1]) : undefined,
  };
}

export function parseBestMoveLine(line: string): string | null {
  const match = line.match(/^bestmove\s+(\S+)/);
  if (!match) return null;
  return match[1];
}

export class StockfishClient {
  private worker: Worker | null = null;
  private workerPath: string | null = null;
  private readyPromise: Promise<void> | null = null;
  private currentReject: ((reason: Error) => void) | null = null;
  private currentResolve: ((result: EngineResult) => void) | null = null;
  private currentInfo: EngineInfo | null = null;
  private candidateMap = new Map<number, EngineCandidate>();
  private onProgress: ((info: EngineInfo, candidates: EngineCandidate[]) => void) | null = null;
  private activeSearchId = 0;

  async init(
    targetPath = getEngineTier(DEFAULT_TIER_ID).workerPath,
    onStatus?: (status: string) => void
  ): Promise<void> {
    if (this.worker && this.readyPromise && this.workerPath === targetPath) {
      return this.readyPromise;
    }

    // Switching engine binary (e.g. Lite <-> Full 95MB) cleanly replaces the worker
    if (this.worker && this.workerPath !== targetPath) {
      this.terminate();
    }

    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      throw new Error('เบราว์เซอร์ไม่รองรับการทำงานของ Web Worker');
    }

    const isFull = targetPath.includes('stockfish-19-single.js');
    onStatus?.(
      isFull
        ? 'กำลังโหลด Stockfish 19 Full (95 MB)...'
        : 'กำลังโหลด Stockfish 19 Lite...'
    );

    this.workerPath = targetPath;
    this.worker = new Worker(targetPath);

    this.readyPromise = new Promise<void>((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('ไม่สามารถสร้างเอนจีน Stockfish ได้'));
        return;
      }

      let uciOk = false;
      const timeout = window.setTimeout(() => {
        reject(
          new Error(
            isFull
              ? 'โหลด Stockfish 19 Full (95 MB) นานเกินไป กรุณาลองเลือก "มาสเตอร์ · Lite เต็มกำลัง"'
              : 'โหลดเอนจีน Stockfish ใช้เวลานานเกินไป'
          )
        );
      }, isFull ? 60000 : 20000);

      const handleInitMessage = (event: MessageEvent) => {
        const line =
          typeof event.data === 'string'
            ? event.data.trim()
            : String(event.data ?? '').trim();
        if (!line) return;

        if (line === 'uciok') {
          uciOk = true;
          this.worker?.postMessage('isready');
        } else if (line === 'readyok' && uciOk) {
          window.clearTimeout(timeout);
          this.worker?.removeEventListener('message', handleInitMessage);
          this.worker?.addEventListener('message', this.handleSearchMessage);
          resolve();
        }
      };

      this.worker.addEventListener('message', handleInitMessage);
      this.worker.addEventListener('error', (err) => {
        window.clearTimeout(timeout);
        const msg =
          err.message ||
          (isFull
            ? 'โหลด Stockfish 19 Full ไม่สำเร็จ กรุณาลองเลือก "มาสเตอร์ · Lite เต็มกำลัง"'
            : 'เกิดข้อผิดพลาดในการโหลดเอนจีน Stockfish 19');
        this.workerPath = null;
        this.readyPromise = null;
        reject(new Error(msg));
        if (this.currentReject) {
          this.currentReject(new Error(msg));
          this.clearPending();
        }
      });

      this.worker.postMessage('uci');
    });

    return this.readyPromise;
  }

  private handleSearchMessage = (event: MessageEvent) => {
    const line =
      typeof event.data === 'string'
        ? event.data.trim()
        : String(event.data ?? '').trim();
    if (!line) return;

    const info = parseUciInfo(line);
    if (info) {
      if (info.pv.length > 0) {
        const existing = this.candidateMap.get(info.multipv);
        if (!existing || info.depth >= existing.depth) {
          this.candidateMap.set(info.multipv, {
            multipv: info.multipv,
            depth: info.depth,
            scoreType: info.scoreType,
            scoreValue: info.scoreValue,
            pv: info.pv,
            nodes: info.nodes,
            nps: info.nps,
          });
        }
      }

      if (info.multipv === 1) {
        this.currentInfo = info;
      }

      if (this.onProgress) {
        const sorted = Array.from(this.candidateMap.values()).sort(
          (a, b) => a.multipv - b.multipv
        );
        this.onProgress(this.currentInfo ?? info, sorted);
      }
      return;
    }

    const rawBest = parseBestMoveLine(line);
    if (rawBest && this.currentResolve) {
      const resolve = this.currentResolve;
      const latestInfo = this.currentInfo;
      const candidates = Array.from(this.candidateMap.values()).sort(
        (a, b) => a.multipv - b.multipv
      );
      const bestMove = rawBest === '(none)' ? null : parseUciMove(rawBest);
      this.clearPending();
      resolve({
        bestMove,
        info: latestInfo,
        candidates,
        rawBestMove: rawBest,
      });
    }
  };

  private clearPending() {
    this.currentResolve = null;
    this.currentReject = null;
    this.onProgress = null;
  }

  private waitForReady(timeoutMs = 10000): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.worker) {
        reject(new Error('เอนจีน Stockfish ยังไม่พร้อมใช้งาน'));
        return;
      }
      const timer = window.setTimeout(() => {
        this.worker?.removeEventListener('message', onMsg);
        reject(new Error('เอนจีนไม่ตอบสนอง'));
      }, timeoutMs);

      const onMsg = (event: MessageEvent) => {
        const line =
          typeof event.data === 'string'
            ? event.data.trim()
            : String(event.data ?? '').trim();
        if (line === 'readyok') {
          window.clearTimeout(timer);
          this.worker?.removeEventListener('message', onMsg);
          resolve();
        }
      };
      this.worker.addEventListener('message', onMsg);
      this.worker.postMessage('isready');
    });
  }

  stop(): void {
    this.activeSearchId += 1;
    if (this.worker) {
      this.worker.postMessage('stop');
    }
    if (this.currentReject) {
      this.currentReject(new Error('SEARCH_CANCELLED'));
      this.clearPending();
    }
  }

  async analyze(
    fen: string,
    depth: number,
    options?: {
      tier?: EngineTier;
      multiPv?: number;
      onStatus?: (status: string) => void;
      onProgress?: (info: EngineInfo, candidates: EngineCandidate[]) => void;
    }
  ): Promise<EngineResult> {
    const tier = options?.tier ?? getEngineTier(DEFAULT_TIER_ID);
    await this.init(tier.workerPath, options?.onStatus);
    if (!this.worker) {
      throw new Error('เอนจีน Stockfish ยังไม่พร้อมใช้งาน');
    }

    if (this.currentReject) {
      this.stop();
    }

    const multiPv = Math.max(1, Math.min(8, options?.multiPv ?? 1));
    const searchId = ++this.activeSearchId;
    this.currentInfo = null;
    this.candidateMap.clear();
    this.onProgress = options?.onProgress ?? null;

    // Apply tier options cleanly before searching
    for (const cmd of buildTierUciOptions(tier)) {
      this.worker.postMessage(cmd);
    }
    this.worker.postMessage(`setoption name MultiPV value ${multiPv}`);
    this.worker.postMessage('ucinewgame');
    await this.waitForReady();

    if (searchId !== this.activeSearchId) {
      throw new Error('SEARCH_CANCELLED');
    }

    options?.onStatus?.(`กำลังคำนวณ (${tier.flavor === 'full' ? 'Full' : 'Lite'})...`);

    return new Promise<EngineResult>((resolve, reject) => {
      if (searchId !== this.activeSearchId) {
        reject(new Error('SEARCH_CANCELLED'));
        return;
      }

      this.currentResolve = resolve;
      this.currentReject = reject;

      this.worker?.postMessage(`position fen ${fen}`);
      this.worker?.postMessage(`go depth ${depth}`);
    });
  }

  terminate(): void {
    this.stop();
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.workerPath = null;
    this.readyPromise = null;
  }
}
