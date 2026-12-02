import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { QualityPreset } from '../types/game';
import { VenueTheme } from './Materials';

export function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export interface StudioRig {
  keyLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  envTexture: THREE.Texture;
  applyQuality: (quality: QualityPreset, isSoftwareGl: boolean) => void;
  applyTheme: (theme: VenueTheme) => void;
  dispose: () => void;
}

export function setupStudioLighting(
  scene: THREE.Scene,
  renderer: THREE.WebGLRenderer,
  quality: QualityPreset,
  isSoftwareGl: boolean,
): StudioRig {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
  scene.environment = envTexture;
  roomEnv.dispose();
  pmrem.dispose();

  // Warm overhead pool hall key light
  const keyLight = new THREE.DirectionalLight(0xfff1d6, 2.25);
  keyLight.position.set(0.35, 2.85, 0.4);
  keyLight.target.position.set(0, 0, 0);
  scene.add(keyLight.target);
  scene.add(keyLight);

  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 6.0;
  keyLight.shadow.camera.left = -1.75;
  keyLight.shadow.camera.right = 1.75;
  keyLight.shadow.camera.top = 1.15;
  keyLight.shadow.camera.bottom = -1.15;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;

  // Fill & rim lights
  const hemiLight = new THREE.HemisphereLight(0xf6dec0, 0x3b281c, 0.95);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xffe6b8, 0.72);
  rimLight.position.set(-2.4, 1.5, -2.0);
  scene.add(rimLight);

  const applyTheme = (theme: VenueTheme) => {
    if (theme === 'tournament') {
      // Crisp bright championship arena atmosphere (navy/indigo/gold, NOT black)
      const arenaBg = new THREE.Color(0x0f1a2e);
      scene.background = arenaBg;
      scene.fog = new THREE.FogExp2(0x0f1a2e, 0.024);
      keyLight.color.setHex(0xfff8ee);
      keyLight.intensity = 2.45;
      hemiLight.color.setHex(0xcbe4ff);
      hemiLight.groundColor.setHex(0x1a2844);
      hemiLight.intensity = 1.05;
      rimLight.color.setHex(0xffe194);
      rimLight.intensity = 0.85;
    } else {
      // Warm classic billiard parlor atmosphere (warm dark umber/olive, NOT black)
      const loungeBg = new THREE.Color(0x1d1612);
      scene.background = loungeBg;
      scene.fog = new THREE.FogExp2(0x1d1612, 0.028);
      keyLight.color.setHex(0xffefd2);
      keyLight.intensity = 2.25;
      hemiLight.color.setHex(0xf8dfc0);
      hemiLight.groundColor.setHex(0x422b1e);
      hemiLight.intensity = 1.0;
      rimLight.color.setHex(0xffd9a3);
      rimLight.intensity = 0.72;
    }
  };

  const applyQuality = (q: QualityPreset, swGl: boolean) => {
    if (swGl || q === QualityPreset.LOW) {
      renderer.shadowMap.enabled = false;
      keyLight.castShadow = false;
    } else {
      renderer.shadowMap.enabled = true;
      keyLight.castShadow = true;
      const mapSize = q === QualityPreset.HIGH ? 2048 : 1024;
      if (keyLight.shadow.mapSize.width !== mapSize) {
        keyLight.shadow.mapSize.set(mapSize, mapSize);
        keyLight.shadow.map?.dispose();
        keyLight.shadow.map = null;
      }
    }
  };

  applyTheme('lounge');
  applyQuality(quality, isSoftwareGl);

  return {
    keyLight,
    hemiLight,
    rimLight,
    envTexture,
    applyQuality,
    applyTheme,
    dispose: () => {
      envTexture.dispose();
    },
  };
}
