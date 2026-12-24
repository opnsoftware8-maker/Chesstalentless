export type EngineFlavor = 'full' | 'lite';

export interface EngineTier {
  id: string;
  labelTh: string;
  shortDescTh: string;
  flavor: EngineFlavor;
  workerPath: string;
  hashMb: number;
  limitStrength: boolean;
  elo?: number; // Stockfish UCI_Elo valid range: 1320..3190
  depths: {
    fast: number;
    medium: number;
    deep: number;
  };
  estimatedSizeMb: number;
}

export const ENGINE_TIERS: EngineTier[] = [
  {
    id: 'god',
    labelTh: 'โหดสุด · Stockfish 19 Full (3500+)',
    shortDescTh: 'NNUE ตัวเต็ม 95 MB · แรงที่สุดเท่าที่รันบนเว็บได้ (โหลดครั้งแรกสักครู่)',
    flavor: 'full',
    workerPath: '/stockfish/stockfish-19-single.js',
    hashMb: 64,
    limitStrength: false,
    depths: { fast: 12, medium: 15, deep: 18 },
    estimatedSizeMb: 95,
  },
  {
    id: 'super_gm',
    labelTh: 'ซูเปอร์แกรนด์มาสเตอร์ · Full (~3150)',
    shortDescTh: 'NNUE ตัวเต็ม 95 MB · จำกัดระดับไว้ที่ 3150 Elo',
    flavor: 'full',
    workerPath: '/stockfish/stockfish-19-single.js',
    hashMb: 64,
    limitStrength: true,
    elo: 3150,
    depths: { fast: 11, medium: 14, deep: 16 },
    estimatedSizeMb: 95,
  },
  {
    id: 'gm',
    labelTh: 'แกรนด์มาสเตอร์ · Full (~2850)',
    shortDescTh: 'NNUE ตัวเต็ม 95 MB · จำกัดระดับไว้ที่ 2850 Elo',
    flavor: 'full',
    workerPath: '/stockfish/stockfish-19-single.js',
    hashMb: 48,
    limitStrength: true,
    elo: 2850,
    depths: { fast: 10, medium: 13, deep: 15 },
    estimatedSizeMb: 95,
  },
  {
    id: 'master_lite',
    labelTh: 'มาสเตอร์ · Lite เต็มกำลัง',
    shortDescTh: 'รุ่นเบา 1.8 MB · โหลดทันที ไม่จำกัดฝีมือ',
    flavor: 'lite',
    workerPath: '/stockfish/stockfish-19-lite-single.js',
    hashMb: 32,
    limitStrength: false,
    depths: { fast: 11, medium: 14, deep: 17 },
    estimatedSizeMb: 1.8,
  },
  {
    id: 'expert',
    labelTh: 'ระดับอาชีพ · Lite (~2500)',
    shortDescTh: 'รุ่นเบา 1.8 MB · จำกัดระดับไว้ที่ 2500 Elo',
    flavor: 'lite',
    workerPath: '/stockfish/stockfish-19-lite-single.js',
    hashMb: 32,
    limitStrength: true,
    elo: 2500,
    depths: { fast: 10, medium: 13, deep: 15 },
    estimatedSizeMb: 1.8,
  },
  {
    id: 'advanced',
    labelTh: 'ระดับสูง · Lite (~2100)',
    shortDescTh: 'รุ่นเบา 1.8 MB · จำกัดระดับไว้ที่ 2100 Elo',
    flavor: 'lite',
    workerPath: '/stockfish/stockfish-19-lite-single.js',
    hashMb: 16,
    limitStrength: true,
    elo: 2100,
    depths: { fast: 9, medium: 12, deep: 14 },
    estimatedSizeMb: 1.8,
  },
  {
    id: 'club',
    labelTh: 'ระดับกลาง · Lite (~1700)',
    shortDescTh: 'รุ่นเบา 1.8 MB · จำกัดระดับไว้ที่ 1700 Elo',
    flavor: 'lite',
    workerPath: '/stockfish/stockfish-19-lite-single.js',
    hashMb: 16,
    limitStrength: true,
    elo: 1700,
    depths: { fast: 8, medium: 10, deep: 12 },
    estimatedSizeMb: 1.8,
  },
];

export const DEFAULT_TIER_ID = 'god';

export function getEngineTier(id: string): EngineTier {
  return ENGINE_TIERS.find((t) => t.id === id) ?? ENGINE_TIERS[0];
}

export function buildTierUciOptions(tier: EngineTier): string[] {
  const cmds = [
    `setoption name Hash value ${tier.hashMb}`,
    'setoption name Skill Level value 20',
  ];
  if (tier.limitStrength && tier.elo !== undefined) {
    const clampedElo = Math.max(1320, Math.min(3190, Math.round(tier.elo)));
    cmds.push('setoption name UCI_LimitStrength value true');
    cmds.push(`setoption name UCI_Elo value ${clampedElo}`);
  } else {
    cmds.push('setoption name UCI_LimitStrength value false');
  }
  return cmds;
}
