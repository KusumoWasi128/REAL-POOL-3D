export const TABLE_LENGTH = 2.54; // 9ft pool playing length (X axis)
export const TABLE_WIDTH = 1.27;  // 9ft pool playing width (Z axis)
export const TABLE_HALF_L = TABLE_LENGTH / 2; // 1.27
export const TABLE_HALF_W = TABLE_WIDTH / 2;  // 0.635

export const BALL_RADIUS = 0.0285;
export const BALL_DIAMETER = BALL_RADIUS * 2;
export const BALL_MASS = 0.17; // 170g phenolic resin ball

export const HEAD_STRING_X = -0.635;
export const FOOT_SPOT_X = 0.635;

export interface PocketDef {
  id: number;
  name: string;
  x: number;
  z: number;
  radius: number;
  isCorner: boolean;
}

export const POCKETS: PocketDef[] = [
  { id: 0, name: 'Top-Left', x: -TABLE_HALF_L - 0.014, z: -TABLE_HALF_W - 0.014, radius: 0.064, isCorner: true },
  { id: 1, name: 'Top-Center', x: 0, z: -TABLE_HALF_W - 0.028, radius: 0.058, isCorner: false },
  { id: 2, name: 'Top-Right', x: TABLE_HALF_L + 0.014, z: -TABLE_HALF_W - 0.014, radius: 0.064, isCorner: true },
  { id: 3, name: 'Bottom-Left', x: -TABLE_HALF_L - 0.014, z: TABLE_HALF_W + 0.014, radius: 0.064, isCorner: true },
  { id: 4, name: 'Bottom-Center', x: 0, z: TABLE_HALF_W + 0.028, radius: 0.058, isCorner: false },
  { id: 5, name: 'Bottom-Right', x: TABLE_HALF_L + 0.014, z: TABLE_HALF_W + 0.014, radius: 0.064, isCorner: true },
];

export const BALL_COLORS: Record<number, { hex: number; css: string; isStripe: boolean; name: string }> = {
  0: { hex: 0xf6f3ea, css: '#f6f3ea', isStripe: false, name: 'Cue Ball' },
  1: { hex: 0xf4c41c, css: '#f4c41c', isStripe: false, name: '1 Yellow' },
  2: { hex: 0x1654c0, css: '#1654c0', isStripe: false, name: '2 Blue' },
  3: { hex: 0xd92525, css: '#d92525', isStripe: false, name: '3 Red' },
  4: { hex: 0x5c2196, css: '#5c2196', isStripe: false, name: '4 Purple' },
  5: { hex: 0xe86716, css: '#e86716', isStripe: false, name: '5 Orange' },
  6: { hex: 0x147a3d, css: '#147a3d', isStripe: false, name: '6 Green' },
  7: { hex: 0x7c1722, css: '#7c1722', isStripe: false, name: '7 Maroon' },
  8: { hex: 0x15171b, css: '#15171b', isStripe: false, name: '8 Black' },
  9: { hex: 0xf4c41c, css: '#f4c41c', isStripe: true, name: '9 Yellow Stripe' },
  10: { hex: 0x1654c0, css: '#1654c0', isStripe: true, name: '10 Blue Stripe' },
  11: { hex: 0xd92525, css: '#d92525', isStripe: true, name: '11 Red Stripe' },
  12: { hex: 0x5c2196, css: '#5c2196', isStripe: true, name: '12 Purple Stripe' },
  13: { hex: 0xe86716, css: '#e86716', isStripe: true, name: '13 Orange Stripe' },
  14: { hex: 0x147a3d, css: '#147a3d', isStripe: true, name: '14 Green Stripe' },
  15: { hex: 0x7c1722, css: '#7c1722', isStripe: true, name: '15 Maroon Stripe' },
};

export function createEightBallRack(): Array<{ id: number; x: number; z: number }> {
  const r = BALL_RADIUS + 0.0004; // tiny 0.4mm rack tolerance so balls settle cleanly without jitter
  const dx = r * Math.sqrt(3);
  const dz = r * 2;
  // Standard 8-ball triangle: 8 in center (row 2 col 1), corners must be one solid & one stripe
  const order = [
    1,
    10, 2,
    3, 8, 11,
    12, 4, 13, 5,
    6, 14, 7, 15, 9,
  ];
  const rack: Array<{ id: number; x: number; z: number }> = [];
  let idx = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col <= row; col++) {
      const id = order[idx++];
      const x = FOOT_SPOT_X + row * dx;
      const z = (col - row / 2) * dz;
      rack.push({ id, x, z });
    }
  }
  return rack;
}

export function createNineBallRack(): Array<{ id: number; x: number; z: number }> {
  const r = BALL_RADIUS + 0.0004;
  const dx = r * Math.sqrt(3);
  const dz = r * 2;
  // Diamond 1-9: 1 at apex, 9 in center
  const coords: Array<[number, number, number]> = [
    [1, 0, 0],
    [2, 1, -0.5],
    [3, 1, 0.5],
    [4, 2, -1],
    [9, 2, 0],
    [5, 2, 1],
    [6, 3, -0.5],
    [7, 3, 0.5],
    [8, 4, 0],
  ];
  return coords.map(([id, row, colOffset]) => ({
    id,
    x: FOOT_SPOT_X + row * dx,
    z: colOffset * dz,
  }));
}
