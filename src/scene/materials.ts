import * as THREE from 'three';
import { createBrushedMetalBumpTexture, createCeramicBumpTexture, createContactShadowTexture } from './textures';

export interface McpMaterialLibrary {
  obsidian: THREE.MeshStandardMaterial;
  charcoalMetal: THREE.MeshPhysicalMaterial;
  alabaster: THREE.MeshStandardMaterial;
  beigeStone: THREE.MeshStandardMaterial;
  warmBrass: THREE.MeshPhysicalMaterial;
  graphite: THREE.MeshStandardMaterial;
  opticalGlass: THREE.MeshPhysicalMaterial;
  selectionRing: THREE.MeshStandardMaterial;
  errorRing: THREE.MeshStandardMaterial;
  disabledMat: THREE.MeshStandardMaterial;
  conduitIdle: THREE.MeshStandardMaterial;
  conduitActive: THREE.MeshStandardMaterial;
  conduitError: THREE.MeshStandardMaterial;
  packetOk: THREE.MeshStandardMaterial;
  packetError: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  proxyHidden: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMcpMaterialLibrary(isSoftwareGl: boolean): McpMaterialLibrary {
  const metalBump = createBrushedMetalBumpTexture();
  const ceramicBump = createCeramicBumpTexture();
  const shadowTex = createContactShadowTexture();

  const obsidian = new THREE.MeshStandardMaterial({
    color: 0x181715,
    roughness: 0.52,
    metalness: 0.22,
    bumpMap: metalBump,
    bumpScale: 0.008,
  });

  const charcoalMetal = new THREE.MeshPhysicalMaterial({
    color: 0x2c2a26,
    roughness: 0.28,
    metalness: 0.86,
    bumpMap: metalBump,
    bumpScale: 0.012,
    clearcoat: 0.18,
    clearcoatRoughness: 0.35,
  });

  const alabaster = new THREE.MeshStandardMaterial({
    color: 0xf7f3ec,
    roughness: 0.44,
    metalness: 0.03,
    bumpMap: ceramicBump,
    bumpScale: 0.01,
  });

  const beigeStone = new THREE.MeshStandardMaterial({
    color: 0xdccfb9,
    roughness: 0.84,
    metalness: 0.0,
    bumpMap: ceramicBump,
    bumpScale: 0.022,
  });

  const warmBrass = new THREE.MeshPhysicalMaterial({
    color: 0xb9a382,
    roughness: 0.24,
    metalness: 0.9,
    bumpMap: metalBump,
    bumpScale: 0.008,
  });

  const graphite = new THREE.MeshStandardMaterial({
    color: 0x45413b,
    roughness: 0.62,
    metalness: 0.48,
    bumpMap: metalBump,
    bumpScale: 0.01,
  });

  const opticalGlass = new THREE.MeshPhysicalMaterial({
    color: 0x7b7366,
    roughness: 0.1,
    metalness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.68,
    transparent: true,
    opacity: isSoftwareGl ? 0.44 : 0.88,
    ior: 1.5,
    thickness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    depthWrite: false,
  });

  const selectionRing = new THREE.MeshStandardMaterial({
    color: 0x111110,
    roughness: 0.32,
    metalness: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const errorRing = new THREE.MeshStandardMaterial({
    color: 0x8d3b2b,
    roughness: 0.45,
    metalness: 0.15,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const disabledMat = new THREE.MeshStandardMaterial({
    color: 0xc8c0b4,
    roughness: 0.88,
    metalness: 0.02,
    transparent: true,
    opacity: 0.65,
  });

  const conduitIdle = new THREE.MeshStandardMaterial({
    color: 0x2f2d29,
    roughness: 0.42,
    metalness: 0.55,
  });

  const conduitActive = new THREE.MeshStandardMaterial({
    color: 0x111110,
    emissive: 0x473d2e,
    emissiveIntensity: 0.55,
    roughness: 0.25,
    metalness: 0.72,
  });

  const conduitError = new THREE.MeshStandardMaterial({
    color: 0x8d3b2b,
    roughness: 0.38,
    metalness: 0.2,
  });

  const packetOk = new THREE.MeshStandardMaterial({
    color: 0xfaf7f2,
    emissive: 0xdccab0,
    emissiveIntensity: 0.85,
    roughness: 0.18,
    metalness: 0.4,
  });

  const packetError = new THREE.MeshStandardMaterial({
    color: 0xa23d2b,
    emissive: 0x7a2b1c,
    emissiveIntensity: 0.65,
    roughness: 0.25,
    metalness: 0.2,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });

  const proxyHidden = new THREE.MeshBasicMaterial({
    visible: false,
  });

  const allMaterials = [
    obsidian,
    charcoalMetal,
    alabaster,
    beigeStone,
    warmBrass,
    graphite,
    opticalGlass,
    selectionRing,
    errorRing,
    disabledMat,
    conduitIdle,
    conduitActive,
    conduitError,
    packetOk,
    packetError,
    contactShadow,
    proxyHidden,
  ];

  return {
    obsidian,
    charcoalMetal,
    alabaster,
    beigeStone,
    warmBrass,
    graphite,
    opticalGlass,
    selectionRing,
    errorRing,
    disabledMat,
    conduitIdle,
    conduitActive,
    conduitError,
    packetOk,
    packetError,
    contactShadow,
    proxyHidden,
    dispose: () => {
      allMaterials.forEach((m) => m.dispose());
      metalBump.dispose();
      ceramicBump.dispose();
      shadowTex.dispose();
    },
  };
}
