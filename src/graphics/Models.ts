import * as THREE from 'three';
import { BALL_RADIUS, POCKETS, TABLE_HALF_L, TABLE_HALF_W, TABLE_LENGTH, TABLE_WIDTH } from '../physics/TableConstants';
import { MaterialLibrary, VenueTheme } from './Materials';

export function createPoolTableGroup(mats: MaterialLibrary, theme: VenueTheme = 'lounge'): THREE.Group {
  const group = new THREE.Group();
  group.name = theme === 'tournament' ? 'LuxuryTournamentTable' : 'ClassicLoungeTable';

  const isTourney = theme === 'tournament';
  const feltMat = mats.createFeltMaterial(theme);
  const cushionMat = mats.createCushionClothMaterial(theme);
  const woodMat = mats.createWoodMaterial(isTourney ? 'ebony' : 'mahogany');
  const metalMat = mats.createBrassMaterial(isTourney);
  const chromeMat = mats.createChromeMaterial();
  const pocketMat = mats.createPocketLinerMaterial();

  // 1. Slate playing surface (top at y = 0)
  const slateGeo = new THREE.BoxGeometry(TABLE_LENGTH + 0.08, 0.04, TABLE_WIDTH + 0.08);
  const slateMesh = new THREE.Mesh(slateGeo, feltMat);
  slateMesh.position.set(0, -0.02, 0);
  slateMesh.receiveShadow = true;
  group.add(slateMesh);

  // 2. Cloth Cushion Noses (6 segments)
  const cornerGap = 0.072;
  const sideGap = 0.066;
  const longSegLen = TABLE_HALF_L - cornerGap - sideGap;
  const longCenterLeft = -sideGap - longSegLen / 2;
  const longCenterRight = sideGap + longSegLen / 2;
  const cushH = 0.036;
  const cushD = 0.046;

  const addCushion = (x: number, z: number, lenX: number, lenZ: number) => {
    const geo = new THREE.BoxGeometry(lenX, cushH, lenZ);
    const mesh = new THREE.Mesh(geo, cushionMat);
    mesh.position.set(x, cushH / 2, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  addCushion(longCenterLeft, -TABLE_HALF_W - cushD / 2, longSegLen, cushD);
  addCushion(longCenterRight, -TABLE_HALF_W - cushD / 2, longSegLen, cushD);
  addCushion(longCenterLeft, TABLE_HALF_W + cushD / 2, longSegLen, cushD);
  addCushion(longCenterRight, TABLE_HALF_W + cushD / 2, longSegLen, cushD);

  const shortLen = TABLE_WIDTH - cornerGap * 2;
  addCushion(-TABLE_HALF_L - cushD / 2, 0, cushD, shortLen);
  addCushion(TABLE_HALF_L + cushD / 2, 0, cushD, shortLen);

  // 3. Perimeter Rails & Cabinet Apron
  const railW = isTourney ? 0.13 : 0.115;
  const railH = isTourney ? 0.052 : 0.048;
  const railY = railH / 2 - 0.002;
  const outerL = TABLE_LENGTH + railW * 2 + 0.08;
  const outerW = TABLE_WIDTH + railW * 2 + 0.08;

  const addRail = (x: number, z: number, w: number, d: number, h = railH, y = railY, mat: THREE.Material = woodMat) => {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  };

  const woodLongSeg = TABLE_HALF_L - 0.068 - 0.058;
  const zRailOff = TABLE_HALF_W + cushD + railW / 2 - 0.02;
  const xRailOff = TABLE_HALF_L + cushD + railW / 2 - 0.02;

  addRail(-0.058 - woodLongSeg / 2, -zRailOff, woodLongSeg, railW);
  addRail(0.058 + woodLongSeg / 2, -zRailOff, woodLongSeg, railW);
  addRail(-0.058 - woodLongSeg / 2, zRailOff, woodLongSeg, railW);
  addRail(0.058 + woodLongSeg / 2, zRailOff, woodLongSeg, railW);
  addRail(-xRailOff, 0, railW, TABLE_WIDTH - 0.13);
  addRail(xRailOff, 0, railW, TABLE_WIDTH - 0.13);

  // Cabinet apron
  const apronH = isTourney ? 0.21 : 0.18;
  addRail(0, 0, outerL - 0.05, outerW - 0.05, apronH, -0.02 - apronH / 2);

  // TOURNAMENT LUXURY UPGRADES: Double gold trim strips, corner metal armor plates, championship plaques & sculpted twin pedestals
  if (isTourney) {
    // Upper & lower gold trim molding wrapping the luxury cabinet
    addRail(0, 0, outerL - 0.032, outerW - 0.032, 0.014, -0.028, metalMat);
    addRail(0, 0, outerL - 0.032, outerW - 0.032, 0.016, -apronH - 0.012, metalMat);

    // Brushed gold championship nameplates centered on both long aprons
    const plaqueMat = mats.createSignMaterial('MASTERS SERIES', 'PRO 9FT TOURNAMENT EDITION', '#12151c', '#f2cf66');
    const plaqueGeo = new THREE.BoxGeometry(0.46, 0.095, 0.014);
    [-outerW / 2 + 0.022, outerW / 2 - 0.022].forEach((pz) => {
      const plaque = new THREE.Mesh(plaqueGeo, plaqueMat);
      plaque.position.set(0, -0.12, pz);
      group.add(plaque);
    });

    // Sculpted Twin Arch Pedestals with Gold Fluted Plinths (luxury pro look)
    const pedGeo = new THREE.BoxGeometry(0.28, 0.48, 0.88);
    const plinthGeo = new THREE.BoxGeometry(0.34, 0.06, 0.96);
    const trimGeo = new THREE.BoxGeometry(0.31, 0.025, 0.91);
    [-0.76, 0.76].forEach((px) => {
      const ped = new THREE.Mesh(pedGeo, woodMat);
      ped.position.set(px, -0.47, 0);
      ped.castShadow = true;
      ped.receiveShadow = true;
      group.add(ped);

      const trimTop = new THREE.Mesh(trimGeo, metalMat);
      trimTop.position.set(px, -0.25, 0);
      group.add(trimTop);

      const plinth = new THREE.Mesh(plinthGeo, chromeMat);
      plinth.position.set(px, -0.75, 0);
      plinth.receiveShadow = true;
      group.add(plinth);
    });

    // Heavy central gold-trimmed stretcher beam connecting the two pedestals
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.09, 0.16), woodMat);
    beam.position.set(0, -0.62, 0);
    beam.castShadow = true;
    group.add(beam);
  } else {
    // Classic Pool Hall 4 Turned Legs + Brass Feet
    const legGeo = new THREE.CylinderGeometry(0.068, 0.048, 0.56, 16);
    const footGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.04, 16);
    const legX = TABLE_HALF_L - 0.18;
    const legZ = TABLE_HALF_W - 0.05;
    [
      [-legX, -legZ],
      [legX, -legZ],
      [-legX, legZ],
      [legX, legZ],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, woodMat);
      leg.position.set(lx, -0.48, lz);
      leg.castShadow = true;
      leg.receiveShadow = true;
      group.add(leg);

      const foot = new THREE.Mesh(footGeo, metalMat);
      foot.position.set(lx, -0.76, lz);
      group.add(foot);
    });
  }

  // 4. Diamond Inlaid Sights (Gold/Pearl for Tournament, Ivory for Lounge)
  const sightMat = isTourney
    ? metalMat
    : new THREE.MeshStandardMaterial({ color: 0xefe3be, roughness: 0.3, metalness: 0.35 });
  const sightGeo = new THREE.BoxGeometry(isTourney ? 0.02 : 0.016, 0.005, isTourney ? 0.011 : 0.009);
  const sightOffZ = TABLE_HALF_W + (isTourney ? 0.096 : 0.088);
  const sightOffX = TABLE_HALF_L + (isTourney ? 0.096 : 0.088);

  [-0.9525, -0.635, -0.3175, 0.3175, 0.635, 0.9525].forEach((sx) => {
    [-sightOffZ, sightOffZ].forEach((sz) => {
      const sight = new THREE.Mesh(sightGeo, sightMat);
      sight.position.set(sx, railH - 0.001, sz);
      sight.rotation.y = Math.PI / 4;
      group.add(sight);
    });
  });
  [-0.3175, 0, 0.3175].forEach((sz) => {
    [-sightOffX, sightOffX].forEach((sx) => {
      const sight = new THREE.Mesh(sightGeo, sightMat);
      sight.position.set(sx, railH - 0.001, sz);
      sight.rotation.y = Math.PI / 4;
      group.add(sight);
    });
  });

  // 5. 6 Pocket Wells & Metallic Collars (Polished Gold/Chrome on Tournament Table)
  POCKETS.forEach((p) => {
    const wellGeo = new THREE.CylinderGeometry(p.radius, p.radius * 0.85, 0.12, 24);
    const well = new THREE.Mesh(wellGeo, pocketMat);
    well.position.set(p.x, -0.059, p.z);
    group.add(well);

    const rimGeo = new THREE.TorusGeometry(
      p.radius + 0.009,
      isTourney ? 0.017 : 0.014,
      12,
      26,
      p.isCorner ? Math.PI * 1.38 : Math.PI * 1.15,
    );
    const rim = new THREE.Mesh(rimGeo, isTourney ? metalMat : metalMat);
    rim.rotation.x = Math.PI / 2;
    if (p.isCorner) {
      const angle = Math.atan2(p.z, p.x);
      rim.rotation.z = angle - Math.PI * 0.69;
    } else {
      rim.rotation.z = p.z < 0 ? Math.PI * 0.92 : -Math.PI * 0.08;
    }
    rim.position.set(p.x, railH - 0.01, p.z);
    rim.castShadow = true;
    group.add(rim);

    // Extra corner metal cap plate on Tournament tables
    if (isTourney && p.isCorner) {
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.09, 0.09, 0.012, 16),
        chromeMat,
      );
      cap.position.set(p.x * 1.03, railH - 0.006, p.z * 1.03);
      group.add(cap);
    }
  });

  return group;
}

export function createCueStickGroup(): {
  group: THREE.Group;
  applyTheme: (accentHex: string, theme: string) => void;
} {
  const group = new THREE.Group();
  group.name = 'CueStick';

  const tipMat = new THREE.MeshStandardMaterial({ color: 0x26658c, roughness: 0.85, metalness: 0.05 });
  const ferruleMat = new THREE.MeshStandardMaterial({ color: 0xf4efe3, roughness: 0.25, metalness: 0.05 });
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0xe6cda6, roughness: 0.3, metalness: 0.02 });
  const collarMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.9 });
  const wrapMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.72, metalness: 0.05 });
  const buttMat = new THREE.MeshPhysicalMaterial({
    color: 0x3f1d14,
    roughness: 0.24,
    metalness: 0.12,
    clearcoat: 0.85,
  });
  const bumperMat = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.9 });

  const makeSeg = (rFront: number, rBack: number, len: number, xStart: number, mat: THREE.Material) => {
    const geo = new THREE.CylinderGeometry(rFront, rBack, len, 18);
    geo.rotateZ(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.x = xStart - len / 2;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  makeSeg(0.006, 0.0064, 0.012, 0, tipMat);
  makeSeg(0.0064, 0.0068, 0.024, -0.012, ferruleMat);
  makeSeg(0.0068, 0.0102, 0.70, -0.036, shaftMat);
  makeSeg(0.0104, 0.0106, 0.022, -0.736, collarMat);
  makeSeg(0.0106, 0.0128, 0.34, -0.758, wrapMat);
  makeSeg(0.0128, 0.0148, 0.31, -1.098, buttMat);
  makeSeg(0.0145, 0.0135, 0.024, -1.408, bumperMat);

  const applyTheme = (accentHex: string, theme: string) => {
    const accent = new THREE.Color(accentHex);
    collarMat.color.copy(accent);
    if (theme === 'carbon') {
      shaftMat.color.setHex(0x1f2228);
      shaftMat.roughness = 0.25;
      shaftMat.metalness = 0.35;
      buttMat.color.setHex(0x14171c);
    } else if (theme === 'maple') {
      shaftMat.color.setHex(0xf1dcc0);
      shaftMat.roughness = 0.28;
      shaftMat.metalness = 0.02;
      buttMat.color.setHex(0x5c2b1a);
    } else if (theme === 'pro') {
      shaftMat.color.setHex(0xe8d5b8);
      buttMat.color.copy(accent).multiplyScalar(0.45);
    } else if (theme === 'legendary') {
      shaftMat.color.setHex(0x1d232a);
      shaftMat.metalness = 0.4;
      buttMat.color.copy(accent);
    } else {
      shaftMat.color.setHex(0xdfb888);
      shaftMat.roughness = 0.34;
      shaftMat.metalness = 0.02;
      buttMat.color.setHex(0x432016);
    }
  };

  return { group, applyTheme };
}

export function createRoomEnvironmentGroup(mats: MaterialLibrary, theme: VenueTheme = 'lounge'): THREE.Group {
  const group = new THREE.Group();
  group.name = theme === 'tournament' ? 'TournamentArenaRoom' : 'BilliardParlorRoom';

  const brassMat = mats.createBrassMaterial(theme === 'tournament');
  const chromeMat = mats.createChromeMaterial();

  if (theme === 'tournament') {
    // =========================================================================
    // CHAMPIONSHIP TOURNAMENT ARENA (Stage, Blue/Gold Carpet, Tiered Stands, Truss, Banners)
    // =========================================================================
    const carpetMat = mats.createArenaCarpetMaterial();
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 18), carpetMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.84;
    floor.receiveShadow = true;
    group.add(floor);

    // Elevated stage platform beneath the luxury table
    const stageMat = new THREE.MeshStandardMaterial({ color: 0x162238, roughness: 0.45, metalness: 0.15 });
    const stage = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.06, 2.65), stageMat);
    stage.position.set(0, -0.81, 0);
    stage.receiveShadow = true;
    group.add(stage);

    // Illuminated gold trim around the stage perimeter
    const stageTrim = new THREE.Mesh(
      new THREE.BoxGeometry(4.05, 0.022, 2.7),
      new THREE.MeshBasicMaterial({ color: 0xeec44d }),
    );
    stageTrim.position.set(0, -0.825, 0);
    group.add(stageTrim);

    // Subtle LED barrier strip separating stage from courtside spectators
    const railGlowMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
    [
      [0, -2.25, 6.0, 0.04],
      [0, 2.25, 6.0, 0.04],
      [-2.95, 0, 0.04, 4.54],
      [2.95, 0, 0.04, 4.54],
    ].forEach(([bx, bz, bw, bd]) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.055, bd), railGlowMat);
      strip.position.set(bx, -0.78, bz);
      group.add(strip);
    });

    // Tiered Arena Spectator Stands + 2D Spectator Crowd Rows around all 4 sides
    const standMat = new THREE.MeshStandardMaterial({ color: 0x17243d, roughness: 0.72, metalness: 0.1 });
    const crowdMat = mats.createSpectatorCrowdMaterial();
    const tierConfigs: Array<[number, number, number, number, number]> = [
      // x, z, w, d, rotY
      [0, -2.86, 7.8, 0.62, 0],
      [0, 2.86, 7.8, 0.62, Math.PI],
      [-3.48, 0, 0.62, 6.0, Math.PI / 2],
      [3.48, 0, 0.62, 6.0, -Math.PI / 2],
    ];
    tierConfigs.forEach(([tx, tz, tw, td, faceRotY], sideIdx) => {
      const crowdW = tz !== 0 ? tw - 0.25 : td - 0.25;
      const crowdH = 0.88;
      // 2048x512 texture is 4:1; keep 1:1 aspect ratio so cartoon faces never stretch
      const repeatU = crowdW / (crowdH * 4);

      for (let t = 0; t < 3; t++) {
        const tierH = 0.22 + t * 0.34;
        const tier = new THREE.Mesh(new THREE.BoxGeometry(tw, tierH, td), standMat);
        const shiftX = tx === 0 ? 0 : Math.sign(tx) * t * 0.62;
        const shiftZ = tz === 0 ? 0 : Math.sign(tz) * t * 0.62;
        const tierCenterY = -0.84 + tierH / 2;
        const tierTopY = -0.84 + tierH;
        tier.position.set(tx + shiftX, tierCenterY, tz + shiftZ);
        group.add(tier);

        // 2D clean-line cartoon spectator strip seated on this stadium riser
        const crowdGeo = new THREE.PlaneGeometry(crowdW, crowdH);
        const uv = crowdGeo.getAttribute('uv') as THREE.BufferAttribute;
        const phase = t * 0.37 + sideIdx * 0.23;
        for (let k = 0; k < uv.count; k++) {
          uv.setX(k, uv.getX(k) * repeatU + phase);
        }
        uv.needsUpdate = true;

        const crowdMesh = new THREE.Mesh(crowdGeo, crowdMat);
        const crowdY = tierTopY + crowdH / 2 - 0.03;
        const offsetX = tx === 0 ? 0 : -Math.sign(tx) * 0.1;
        const offsetZ = tz === 0 ? 0 : -Math.sign(tz) * 0.1;
        crowdMesh.position.set(tx + shiftX + offsetX, crowdY, tz + shiftZ + offsetZ);
        crowdMesh.rotation.y = faceRotY;
        group.add(crowdMesh);
      }
    });

    // Championship Arena Backdrop Walls + Glowing Event Banners behind stands
    const arenaWallMat = new THREE.MeshStandardMaterial({ color: 0x10192b, roughness: 0.82, metalness: 0.08 });
    [
      [0, -5.05, 13.0, 4.8, 0],
      [0, 5.05, 13.0, 4.8, 0],
      [-5.65, 0, 0.25, 4.8, 0],
      [5.65, 0, 0.25, 4.8, 0],
    ].forEach(([wx, wz, ww, wh], idx) => {
      const w = new THREE.Mesh(
        new THREE.BoxGeometry(idx < 2 ? ww : 0.25, wh, idx < 2 ? 0.25 : 10.4),
        arenaWallMat,
      );
      w.position.set(wx, 1.5, wz);
      group.add(w);
    });

    // Glowing Championship Arena Banners on walls
    const bannerMat = mats.createSignMaterial('REAL POOL 3D', 'WORLD CHAMPIONSHIP ARENA', '#0c1a36', '#f2cf66');
    const backBanner = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.82), bannerMat);
    backBanner.position.set(0, 1.25, -4.88);
    group.add(backBanner);

    const sideBannerL = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.72), bannerMat);
    sideBannerL.position.set(-5.48, 1.25, 0);
    sideBannerL.rotation.y = Math.PI / 2;
    group.add(sideBannerL);

    const sideBannerR = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 0.72), bannerMat);
    sideBannerR.position.set(5.48, 1.25, 0);
    sideBannerR.rotation.y = -Math.PI / 2;
    group.add(sideBannerR);

    // Modern Overhead Arena Truss Rig + Bright LED Light Canopy
    const trussGroup = new THREE.Group();
    trussGroup.position.set(0, 1.82, 0);
    const frameBars: Array<[number, number, number, number]> = [
      [0, -0.42, 2.35, 0.06],
      [0, 0.42, 2.35, 0.06],
      [-1.15, 0, 0.06, 0.88],
      [1.15, 0, 0.06, 0.88],
    ];
    frameBars.forEach(([fx, fz, fw, fd]) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(fw, 0.06, fd), chromeMat);
      b.position.set(fx, 0, fz);
      trussGroup.add(b);
    });

    const ledPanel = new THREE.Mesh(
      new THREE.PlaneGeometry(2.15, 0.65),
      new THREE.MeshBasicMaterial({ color: 0xf8fbff }),
    );
    ledPanel.rotation.x = Math.PI / 2;
    ledPanel.position.y = -0.02;
    trussGroup.add(ledPanel);

    const goldTrim = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.025, 0.72), brassMat);
    goldTrim.position.y = 0.015;
    trussGroup.add(goldTrim);

    [-1.0, 1.0].forEach((cx) => {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.4, 8), chromeMat);
      rod.position.set(cx, 0.7, 0);
      trussGroup.add(rod);
    });
    group.add(trussGroup);

    return group;
  }

  // =========================================================================
  // GENERAL BILLIARD PARLOR / LOUNGE (Warm Wood, Brick Walls, Cue Rack, Rug, Neon)
  // =========================================================================
  const floorMat = mats.createWoodMaterial('floor');
  const oakMat = mats.createWoodMaterial('oak');
  const brickMat = mats.createBrickWallMaterial();

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.78;
  floor.receiveShadow = true;
  group.add(floor);

  // Warm burgundy/emerald parlor rug under the pool table
  const rugMat = new THREE.MeshStandardMaterial({ color: 0x3b181c, roughness: 0.92, metalness: 0.0 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.5), rugMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = -0.777;
  rug.receiveShadow = true;
  group.add(rug);

  const rugBorder = new THREE.Mesh(
    new THREE.RingGeometry(1.5, 1.56, 4),
    new THREE.MeshStandardMaterial({ color: 0xc29b38, roughness: 0.85 }),
  );
  rugBorder.rotation.x = -Math.PI / 2;
  rugBorder.rotation.z = Math.PI / 4;
  rugBorder.scale.set(1.52, 1.0, 1);
  rugBorder.position.y = -0.775;
  group.add(rugBorder);

  // Contact shadow under table
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 256;
  shadowCanvas.height = 128;
  const sctx = shadowCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(128, 64, 12, 128, 64, 124);
  sg.addColorStop(0, 'rgba(0,0,0,0.58)');
  sg.addColorStop(0.65, 'rgba(0,0,0,0.22)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 128);
  const shadowTex = new THREE.CanvasTexture(shadowCanvas);
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 2.1),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -0.772;
  group.add(shadowPlane);

  // Warm Brick & Oak Wainscot Billiard Parlor Walls (bright enough to read clearly!)
  const walls: Array<[number, number, number, number]> = [
    [0, -4.4, 11.4, 0.2],
    [0, 4.4, 11.4, 0.2],
    [-5.6, 0, 0.2, 8.8],
    [5.6, 0, 0.2, 8.8],
  ];
  walls.forEach(([wx, wz, ww, wd]) => {
    // Upper textured warm brick wall
    const brickWall = new THREE.Mesh(new THREE.BoxGeometry(ww, 2.8, wd), brickMat);
    brickWall.position.set(wx, 1.4, wz);
    group.add(brickWall);

    // Lower oak wood wainscot paneling
    const wainscot = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.04, 1.05, wd + 0.04), oakMat);
    wainscot.position.set(wx, -0.25, wz);
    group.add(wainscot);
  });

  // Wall-mounted Cue Rack on back wall (-Z)
  const rackGroup = new THREE.Group();
  rackGroup.position.set(-1.35, 0.48, -4.26);
  const rackBoard = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.15, 0.04), oakMat);
  rackGroup.add(rackBoard);
  const houseCueColors = [0xd9b382, 0xc89a64, 0x262930, 0x8b3a2b];
  houseCueColors.forEach((col, i) => {
    const cueMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.015, 1.25, 10),
      new THREE.MeshStandardMaterial({ color: col, roughness: 0.4 }),
    );
    cueMesh.position.set(-0.3 + i * 0.2, 0.05, 0.035);
    rackGroup.add(cueMesh);
  });
  group.add(rackGroup);

  // Warm Billiard Club Sign on back wall
  const clubSignMat = mats.createSignMaterial('BILLIARDS CLUB', '8-BALL & 9-BALL LOUNGE', '#16291e', '#d4af37');
  const clubSign = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.56), clubSignMat);
  clubSign.position.set(0.85, 0.92, -4.28);
  group.add(clubSign);

  // Side Lounge High-Top Bar Stools (simple 3-part silhouettes adding parlor depth)
  const stoolSeatMat = new THREE.MeshStandardMaterial({ color: 0x6b1d24, roughness: 0.5 });
  [-2.6, 2.6].forEach((sx) => {
    const stool = new THREE.Group();
    stool.position.set(sx, -0.78, -3.55);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 0.65, 10), brassMat);
    pole.position.y = 0.325;
    stool.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 14), brassMat);
    base.position.y = 0.015;
    stool.add(base);
    const cushion = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 16), stoolSeatMat);
    cushion.position.y = 0.68;
    stool.add(cushion);
    group.add(stool);
  });

  // Classic 3-Shade Green & Brass Pool Hall Light Fixture above table
  const canopyGroup = new THREE.Group();
  canopyGroup.position.set(0, 1.66, 0);
  const shadeMat = new THREE.MeshStandardMaterial({ color: 0x0f4c2b, roughness: 0.35, metalness: 0.18 });
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.035, 0.05), brassMat);
  barFromShades(canopyGroup, shadeMat, brassMat);
  canopyGroup.add(crossbar);
  group.add(canopyGroup);

  return group;
}

function barFromShades(
  canopyGroup: THREE.Group,
  shadeMat: THREE.Material,
  brassMat: THREE.Material,
): void {
  const diffuserMat = new THREE.MeshBasicMaterial({ color: 0xfff0cc });
  [-0.68, 0, 0.68].forEach((sx) => {
    const dome = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 18, 1, false), shadeMat);
    dome.position.set(sx, -0.06, 0);
    canopyGroup.add(dome);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.01, 8, 20), brassMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(sx, -0.14, 0);
    canopyGroup.add(rim);

    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), diffuserMat);
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(sx, -0.135, 0);
    canopyGroup.add(bulb);
  });

  [-0.55, 0.55].forEach((cx) => {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1.1, 8), brassMat);
    chain.position.set(cx, 0.55, 0);
    canopyGroup.add(chain);
  });
}

export function createBallsGroup(mats: MaterialLibrary): Map<number, THREE.Mesh> {
  const map = new Map<number, THREE.Mesh>();
  const sphereGeo = new THREE.SphereGeometry(BALL_RADIUS, 28, 24);
  for (let id = 0; id <= 15; id++) {
    const mat = mats.createBallMaterial(id);
    const mesh = new THREE.Mesh(sphereGeo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.position.set(0, BALL_RADIUS, 0);
    map.set(id, mesh);
  }
  return map;
}
