import * as THREE from 'three';
import { BALL_COLORS } from '../physics/TableConstants';

export type VenueTheme = 'lounge' | 'tournament';

export class MaterialLibrary {
  private disposables: Array<{ dispose: () => void }> = [];
  private venueDisposables: Array<{ dispose: () => void }> = [];
  private maxAnisotropy = 4;

  constructor(maxAnisotropy: number) {
    this.maxAnisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  }

  private track<T extends { dispose: () => void }>(item: T, isVenue = false): T {
    if (isVenue) this.venueDisposables.push(item);
    else this.disposables.push(item);
    return item;
  }

  disposeVenueMaterials(): void {
    this.venueDisposables.forEach((d) => d.dispose());
    this.venueDisposables = [];
  }

  createFeltMaterial(theme: VenueTheme = 'lounge'): THREE.MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    const grad = ctx.createRadialGradient(512, 256, 40, 512, 256, 620);
    if (theme === 'tournament') {
      // Championship Simonis-style Sapphire Tournament Blue
      grad.addColorStop(0, '#1e6eb3');
      grad.addColorStop(0.65, '#15548d');
      grad.addColorStop(1, '#0d3b66');
    } else {
      // Classic Billiard Parlor Emerald Green
      grad.addColorStop(0, '#167443');
      grad.addColorStop(0.65, '#105e35');
      grad.addColorStop(1, '#0c4828');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1024, 512);

    // Subtle worsted cloth weave micro-grain
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let i = 0; i < 14000; i++) {
      const x = (i * 73) % 1024;
      const y = (i * 197) % 512;
      ctx.fillRect(x, y, 1, 1);
    }
    ctx.fillStyle = 'rgba(0,0,0,0.035)';
    for (let i = 0; i < 10000; i++) {
      const x = (i * 131 + 17) % 1024;
      const y = (i * 251 + 9) % 512;
      ctx.fillRect(x, y, 2, 1);
    }

    // Center championship medallion watermark for tournament table
    if (theme === 'tournament') {
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 214, 118, 0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(512, 256, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(512, 256, 62, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(244, 214, 118, 0.16)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('CHAMPIONSHIP', 512, 256);
      ctx.restore();
    }

    // Baulk / head string line (at x = -0.635 => u = 0.25)
    ctx.strokeStyle = theme === 'tournament' ? 'rgba(248, 240, 215, 0.30)' : 'rgba(235, 245, 238, 0.24)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(256, 12);
    ctx.lineTo(256, 500);
    ctx.stroke();

    // Foot spot & center spot
    ctx.fillStyle = 'rgba(245, 245, 235, 0.42)';
    ctx.beginPath();
    ctx.arc(768, 256, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(512, 256, 3.5, 0, Math.PI * 2);
    ctx.fill();

    const tex = this.track(new THREE.CanvasTexture(canvas), true);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;

    return this.track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.86,
        metalness: 0.0,
      }),
      true,
    );
  }

  createCushionClothMaterial(theme: VenueTheme = 'lounge'): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color: theme === 'tournament' ? 0x134c80 : 0x0f5831,
        roughness: 0.82,
        metalness: 0.0,
      }),
      true,
    );
  }

  createWoodMaterial(tone: 'mahogany' | 'ebony' | 'floor' | 'oak' = 'mahogany'): THREE.MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle =
      tone === 'mahogany'
        ? '#4c2215'
        : tone === 'ebony'
        ? '#17191f'
        : tone === 'oak'
        ? '#5b3922'
        : '#382519';
    ctx.fillRect(0, 0, 512, 512);

    // Wood grain streaks
    for (let i = 0; i < 180; i++) {
      const y = (i / 180) * 512;
      ctx.strokeStyle =
        tone === 'ebony'
          ? i % 3 === 0
            ? 'rgba(8, 9, 12, 0.5)'
            : 'rgba(56, 62, 74, 0.22)'
          : tone === 'mahogany'
          ? i % 3 === 0
            ? 'rgba(24, 9, 5, 0.36)'
            : 'rgba(116, 54, 30, 0.24)'
          : i % 2 === 0
          ? 'rgba(20, 12, 7, 0.35)'
          : 'rgba(105, 68, 42, 0.22)';
      ctx.lineWidth = 1 + (i % 4);
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let x = 0; x <= 512; x += 64) {
        ctx.lineTo(x, y + Math.sin(x * 0.02 + i) * 3.5);
      }
      ctx.stroke();
    }

    if (tone === 'floor') {
      ctx.strokeStyle = 'rgba(0,0,0,0.42)';
      ctx.lineWidth = 2;
      for (let y = 0; y < 512; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
    }

    const tex = this.track(new THREE.CanvasTexture(canvas), true);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    if (tone === 'floor') tex.repeat.set(6, 6);
    tex.anisotropy = this.maxAnisotropy;

    if (tone === 'ebony') {
      return this.track(
        new THREE.MeshPhysicalMaterial({
          map: tex,
          roughness: 0.16,
          metalness: 0.08,
          clearcoat: 0.92,
          clearcoatRoughness: 0.08,
        }),
        true,
      );
    }

    return this.track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: tone === 'mahogany' ? 0.34 : 0.56,
        metalness: 0.04,
      }),
      true,
    );
  }

  createArenaCarpetMaterial(): THREE.MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#121d33';
    ctx.fillRect(0, 0, 512, 512);

    ctx.strokeStyle = 'rgba(212, 175, 55, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    const tex = this.track(new THREE.CanvasTexture(canvas), true);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(8, 8);
    tex.anisotropy = this.maxAnisotropy;

    return this.track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.9,
        metalness: 0.02,
      }),
      true,
    );
  }

  createSpectatorCrowdMaterial(): THREE.MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 2048;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 2048, 512);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const ink = '#191c24';
    const seatColors = ['#c94456', '#8b4ba3', '#3d6fb0', '#de9235', '#c94456', '#724699'];
    const jackets = ['#2e7cc4', '#e07638', '#e6b43c', '#3c4352', '#49a358', '#d64747', '#5a52a8', '#e28848'];
    const skins = ['#f0be9b', '#dca37e', '#b97b56', '#8d573c', '#f5ccb0'];
    const hairs = ['#262126', '#5c3622', '#8a522d', '#c9823c', '#181a22', '#442a1e'];

    const drawCartoonFan = (
      cx: number,
      baseY: number,
      scale: number,
      idx: number,
      isFront: boolean,
    ) => {
      const seed = (idx * 53 + (isFront ? 19 : 7)) % 100;
      const jacket = jackets[(idx + (isFront ? 0 : 3)) % jackets.length];
      const skin = skins[(idx + (isFront ? 1 : 4)) % skins.length];
      const hair = hairs[(idx + (isFront ? 2 : 0)) % hairs.length];
      const seatCol = seatColors[idx % seatColors.length];

      ctx.save();
      ctx.translate(cx, baseY);
      ctx.scale(scale, scale);

      // 1. Stadium seat backrest behind fan (matching reference rounded colored seats)
      if (isFront) {
        ctx.fillStyle = seatCol;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.roundRect(-52, -165, 104, 155, [22, 22, 6, 6]);
        ctx.fill();
        ctx.stroke();
        // Inner seat highlight curve
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-42, -148);
        ctx.lineTo(36, -148);
        ctx.stroke();
      }

      // 2. Waving flag or held overhead scarf for back-row excitement
      if (!isFront && idx % 4 === 1) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(42, -120);
        ctx.lineTo(54, -275);
        ctx.stroke();

        ctx.fillStyle = idx % 8 === 1 ? '#e04848' : '#2d7cd6';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(54, -272);
        ctx.lineTo(108, -264);
        ctx.lineTo(102, -230);
        ctx.lineTo(50, -238);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(53, -256, 48, 9);
      }

      // 3. Raised cheering arms (left & right varied poses)
      const pose = seed % 3;
      const drawArm = (sx: number, shoulderY: number, handX: number, handY: number) => {
        // Sleeve
        ctx.strokeStyle = ink;
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.moveTo(sx, shoulderY);
        ctx.quadraticCurveTo(sx + (handX - sx) * 0.45, shoulderY + 12, handX, handY);
        ctx.stroke();

        ctx.strokeStyle = jacket;
        ctx.lineWidth = 19;
        ctx.beginPath();
        ctx.moveTo(sx, shoulderY);
        ctx.quadraticCurveTo(sx + (handX - sx) * 0.45, shoulderY + 12, handX, handY);
        ctx.stroke();

        // Outlined fist / hand
        ctx.fillStyle = skin;
        ctx.strokeStyle = ink;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(handX, handY, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      };

      const armLeftY = pose === 0 ? -220 : pose === 1 ? -195 : -158;
      const armRightY = pose === 0 ? -225 : pose === 2 ? -215 : -165;
      drawArm(-32, -122, -62, armLeftY);
      drawArm(32, -122, 62, armRightY);

      // Overhead cheering scarf on every 5th back-row fan
      if (!isFront && idx % 5 === 3) {
        ctx.fillStyle = '#e54848';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-64, armLeftY - 4);
        ctx.quadraticCurveTo(0, armLeftY - 34, 64, armRightY - 4);
        ctx.lineTo(60, armRightY + 14);
        ctx.quadraticCurveTo(0, armLeftY - 14, -60, armLeftY + 14);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-16, armLeftY - 22, 14, 15);
        ctx.fillRect(14, armLeftY - 20, 14, 15);
      }

      // 4. Torso & clean cartoon jacket + undershirt
      ctx.fillStyle = jacket;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-42, 0);
      ctx.lineTo(-36, -125);
      ctx.quadraticCurveTo(0, -142, 36, -125);
      ctx.lineTo(42, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // White inner tee V-panel
      ctx.fillStyle = '#f3f5f8';
      ctx.beginPath();
      ctx.moveTo(-14, -128);
      ctx.lineTo(0, -82);
      ctx.lineTo(14, -128);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Striped fan scarf around neck on selected fans
      if (isFront && idx % 3 === 1) {
        ctx.fillStyle = idx % 2 === 1 ? '#e04f4f' : '#eb9f34';
        ctx.beginPath();
        ctx.roundRect(-22, -138, 44, 18, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillRect(-14, -122, 13, 55);
        ctx.strokeRect(-14, -122, 13, 55);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-13, -106, 11, 10);
        ctx.fillRect(-13, -84, 11, 10);
      }

      // 5. Neck
      ctx.fillStyle = skin;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.8;
      ctx.fillRect(-9, -152, 18, 22);
      ctx.strokeRect(-9, -152, 18, 22);

      // 6. Head & Expressive Cartoon Face
      const headY = -182;
      ctx.fillStyle = skin;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, headY, 27, 31, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Hair style (short spiky, bob cut, or full crown)
      ctx.fillStyle = hair;
      ctx.beginPath();
      if (idx % 3 === 0) {
        // Bob hair framing cheeks
        ctx.arc(0, headY - 4, 30, Math.PI * 0.85, Math.PI * 2.15);
        ctx.lineTo(30, headY + 26);
        ctx.lineTo(22, headY + 18);
        ctx.lineTo(18, headY - 8);
        ctx.lineTo(-18, headY - 8);
        ctx.lineTo(-22, headY + 18);
        ctx.lineTo(-30, headY + 26);
        ctx.closePath();
      } else {
        // Spiky / layered cartoon hair
        ctx.arc(0, headY - 6, 29, Math.PI * 0.95, Math.PI * 2.05);
        ctx.lineTo(18, headY - 22);
        ctx.lineTo(8, headY - 34);
        ctx.lineTo(-4, headY - 24);
        ctx.lineTo(-18, headY - 32);
        ctx.closePath();
      }
      ctx.fill();
      ctx.stroke();

      // Cartoon eyes
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.arc(-9, headY - 2, 3.3, 0, Math.PI * 2);
      ctx.arc(9, headY - 2, 3.3, 0, Math.PI * 2);
      ctx.fill();

      // Eyebrows
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-14, headY - 10);
      ctx.lineTo(-5, headY - 12);
      ctx.moveTo(5, headY - 12);
      ctx.lineTo(14, headY - 10);
      ctx.stroke();

      // Cheerful open smiling mouth
      ctx.fillStyle = '#8b1e2b';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, headY + 9, 10, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // White teeth bar
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-7, headY + 9, 14, 3.5);

      // Megaphone held by enthusiastic front-row fan
      if (isFront && idx % 5 === 1) {
        ctx.fillStyle = '#e5ebf2';
        ctx.strokeStyle = ink;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-16, headY + 10);
        ctx.lineTo(-52, headY - 6);
        ctx.lineTo(-52, headY + 28);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#d94444';
        ctx.fillRect(-55, headY - 7, 7, 36);
        ctx.strokeRect(-55, headY - 7, 7, 36);
      }

      ctx.restore();
    };

    // Draw staggered Back Row first, then Front Row in stadium seats
    const cols = 12;
    const slotW = 2048 / cols;
    for (let i = 0; i < cols; i++) {
      const jitter = ((i * 29) % 17) - 8;
      drawCartoonFan(i * slotW + slotW * 0.28 + jitter, 370, 0.88, i, false);
    }
    for (let i = 0; i < cols; i++) {
      const jitter = ((i * 41) % 15) - 7;
      drawCartoonFan(i * slotW + slotW * 0.72 + jitter, 505, 1.0, i + 4, true);
    }

    const tex = this.track(new THREE.CanvasTexture(canvas), true);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = this.maxAnisotropy;

    return this.track(
      new THREE.MeshStandardMaterial({
        map: tex,
        alphaTest: 0.35,
        side: THREE.DoubleSide,
        roughness: 0.85,
        metalness: 0.0,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.42,
      }),
      true,
    );
  }

  createBrickWallMaterial(): THREE.MeshStandardMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#33221d';
    ctx.fillRect(0, 0, 512, 512);

    const rows = 12;
    const cols = 6;
    const bh = 512 / rows;
    const bw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      const offset = (r % 2) * (bw / 2);
      for (let c = -1; c <= cols; c++) {
        const shade = ((r * 7 + c * 13) % 16) - 8;
        ctx.fillStyle = `rgb(${84 + shade}, ${44 + Math.floor(shade / 2)}, ${34 + Math.floor(shade / 2)})`;
        ctx.fillRect(c * bw + offset + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }

    const tex = this.track(new THREE.CanvasTexture(canvas), true);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 2);
    tex.anisotropy = this.maxAnisotropy;

    return this.track(
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.88,
        metalness: 0.02,
      }),
      true,
    );
  }

  createSignMaterial(title: string, subtitle: string, bgHex: string, borderHex: string): THREE.MeshBasicMaterial {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, 496, 112);

    ctx.fillStyle = borderHex;
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(title, 256, 48);

    ctx.fillStyle = '#e7edf5';
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(subtitle, 256, 88);

    const tex = this.track(new THREE.CanvasTexture(canvas), true);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    return this.track(new THREE.MeshBasicMaterial({ map: tex }), true);
  }

  createBrassMaterial(luxury = false): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color: luxury ? 0xf2cf66 : 0xd4af37,
        metalness: luxury ? 0.96 : 0.88,
        roughness: luxury ? 0.14 : 0.25,
      }),
      true,
    );
  }

  createChromeMaterial(): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color: 0xdbe3ec,
        metalness: 0.94,
        roughness: 0.14,
      }),
      true,
    );
  }

  createPocketLinerMaterial(): THREE.MeshStandardMaterial {
    return this.track(
      new THREE.MeshStandardMaterial({
        color: 0x0b0b0c,
        roughness: 0.92,
        metalness: 0.05,
      }),
      true,
    );
  }

  createBallMaterial(ballId: number): THREE.MeshPhysicalMaterial {
    const info = BALL_COLORS[ballId] ?? BALL_COLORS[0];
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    if (ballId === 0) {
      ctx.fillStyle = '#efe9db';
      ctx.fillRect(0, 0, 1024, 512);
      ctx.fillStyle = '#c8232c';
      const dots: Array<[number, number]> = [
        [256, 256],
        [768, 256],
        [512, 128],
        [512, 384],
        [0, 256],
        [512, 256],
      ];
      dots.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, 22, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (info.isStripe) {
      ctx.fillStyle = '#efe9db';
      ctx.fillRect(0, 0, 1024, 512);
      ctx.fillStyle = info.css;
      ctx.fillRect(0, 132, 1024, 248);
      this.drawNumberCircle(ctx, 256, 256, ballId);
      this.drawNumberCircle(ctx, 768, 256, ballId);
    } else {
      ctx.fillStyle = info.css;
      ctx.fillRect(0, 0, 1024, 512);
      this.drawNumberCircle(ctx, 256, 256, ballId);
      this.drawNumberCircle(ctx, 768, 256, ballId);
    }

    const tex = this.track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;

    return this.track(
      new THREE.MeshPhysicalMaterial({
        map: tex,
        roughness: 0.28,
        metalness: 0.01,
        clearcoat: 0.36,
        clearcoatRoughness: 0.24,
        envMapIntensity: 0.48,
      }),
    );
  }

  private drawNumberCircle(ctx: CanvasRenderingContext2D, cx: number, cy: number, num: number): void {
    // Warm non-glare ivory medallion with crisp perimeter contrast ring
    ctx.fillStyle = '#eee8d7';
    ctx.beginPath();
    ctx.arc(cx, cy, 82, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(12, 14, 18, 0.52)';
    ctx.lineWidth = 4;
    ctx.stroke();

    const label = String(num);
    ctx.font = '900 84px "Arial Black", "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Thickened high-contrast bold numeral
    ctx.strokeStyle = '#08090c';
    ctx.lineWidth = 4.5;
    ctx.lineJoin = 'round';
    ctx.strokeText(label, cx, cy + 3);
    ctx.fillStyle = '#08090c';
    ctx.fillText(label, cx, cy + 3);

    // Classic pro underline beneath 6 and 9 for instant orientation readability
    if (num === 6 || num === 9) {
      ctx.fillRect(cx - 18, cy + 43, 36, 6);
    }
  }

  disposeAll(): void {
    this.disposeVenueMaterials();
    this.disposables.forEach((d) => d.dispose());
    this.disposables = [];
  }
}
