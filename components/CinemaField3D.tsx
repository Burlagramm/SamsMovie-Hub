"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { useAppContext } from "./AppProvider";

// Pre-allocated scratch helpers (zero GC inside animation loop)
const _dummy = new THREE.Object3D();
const _targetColor = new THREE.Color();

export function CinemaField3D() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const { theme } = useAppContext();
  const themeRef = useRef(theme);
  const pointerRef = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const scrollRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    const isMobile = window.innerWidth < 768;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement("canvas").getContext("webgl2");
        if (!probe) return true;
        const ext = probe.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    const isDarkInit = themeRef.current === "dark";
    const bgColor = new THREE.Color(isDarkInit ? "#070709" : "#f6f5f0");
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(bgColor.getHex(), 0.048);

    const camera = new THREE.PerspectiveCamera(38, width / height, 0.1, 80);
    camera.position.set(0, 0.4, 15.5);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    // Cap pixel ratio at 1.5 (1.0 on software WebGL)
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    container.appendChild(renderer.domElement);

    // Procedural studio environment for subtle metallic reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(
      isDarkInit ? 0x9aa4b8 : 0xffffff,
      isDarkInit ? 0x161412 : 0xdedad0,
      isDarkInit ? 0.55 : 1.1
    );
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffe6cf, isDarkInit ? 1.8 : 1.4);
    keyLight.position.set(8, 10, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc9d7ea, isDarkInit ? 1.1 : 0.7);
    rimLight.position.set(-10, -4, -6);
    scene.add(rimLight);

    const accentPoint = new THREE.PointLight(0xef4b41, isDarkInit ? 2.2 : 0.45, 22);
    accentPoint.position.set(4.5, 2.2, 4.0);
    scene.add(accentPoint);

    // Reduce segment count gently on mobile
    const outerTubularSegments = isMobile ? 64 : 112;
    const midTubularSegments = isMobile ? 56 : 96;
    const arcTubularSegments = isMobile ? 40 : 72;

    const apertureGroup = new THREE.Group();
    apertureGroup.position.set(isMobile ? 2.4 : 4.8, 0.2, -3.5);
    scene.add(apertureGroup);

    const ringOuterMat = new THREE.MeshPhysicalMaterial({
      color: isDarkInit ? 0x262830 : 0xd6d3cb,
      metalness: 0.9,
      roughness: 0.24,
      clearcoat: 0.35,
      transparent: true,
      opacity: isDarkInit ? 0.36 : 0.42,
    });

    const ringInnerMat = new THREE.MeshPhysicalMaterial({
      color: isDarkInit ? 0x454957 : 0xaba79f,
      metalness: 0.82,
      roughness: 0.5,
      transparent: true,
      opacity: isDarkInit ? 0.28 : 0.36,
    });

    const accentRingMat = new THREE.MeshPhysicalMaterial({
      color: isDarkInit ? 0xef4b41 : 0xd43228,
      metalness: 0.38,
      roughness: 0.36,
      transparent: true,
      opacity: isDarkInit ? 0.24 : 0.2,
    });

    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [ringOuterMat, ringInnerMat, accentRingMat];

    const outerGeo = new THREE.TorusGeometry(4.4, 0.042, 12, outerTubularSegments);
    geometries.push(outerGeo);
    apertureGroup.add(new THREE.Mesh(outerGeo, ringOuterMat));

    const midGeo = new THREE.TorusGeometry(3.45, 0.018, 10, midTubularSegments);
    geometries.push(midGeo);
    const midRing = new THREE.Mesh(midGeo, ringInnerMat);
    midRing.position.z = 0.55;
    apertureGroup.add(midRing);

    const arcGeo = new THREE.TorusGeometry(3.92, 0.022, 8, arcTubularSegments, Math.PI * 0.58);
    geometries.push(arcGeo);
    const arcRing = new THREE.Mesh(arcGeo, accentRingMat);
    arcRing.rotation.z = Math.PI * 0.22;
    arcRing.position.z = -0.35;
    apertureGroup.add(arcRing);

    // Sculpted aperture shutter blades arranged radially
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(0, 0);
    bladeShape.quadraticCurveTo(1.25, 0.32, 2.35, -0.15);
    bladeShape.lineTo(2.1, -0.62);
    bladeShape.quadraticCurveTo(1.0, -0.18, 0, -0.35);
    bladeShape.closePath();

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.03,
      bevelEnabled: !isMobile,
      bevelThickness: 0.01,
      bevelSize: 0.012,
      bevelSegments: 2,
    });
    geometries.push(bladeGeo);

    const bladeGroup = new THREE.Group();
    const bladeCount = isMobile ? 5 : 7;
    for (let i = 0; i < bladeCount; i++) {
      const angle = (i / bladeCount) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, ringInnerMat);
      blade.position.set(Math.cos(angle) * 2.15, Math.sin(angle) * 2.15, -0.18);
      blade.rotation.z = angle + 0.92;
      bladeGroup.add(blade);
    }
    apertureGroup.add(bladeGroup);

    const frameGroup = new THREE.Group();
    frameGroup.position.set(isMobile ? -3.4 : -5.8, -1.6, -6.2);
    frameGroup.rotation.set(0.18, 0.32, -0.06);
    scene.add(frameGroup);

    const frameRectGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(5.6, 2.35, 0.04));
    geometries.push(frameRectGeo);
    const frameLineMat = new THREE.LineBasicMaterial({
      color: isDarkInit ? 0x3b3e4a : 0xc8c4ba,
      transparent: true,
      opacity: isDarkInit ? 0.28 : 0.4,
    });
    materials.push(frameLineMat);
    frameGroup.add(new THREE.LineSegments(frameRectGeo, frameLineMat));

    const frameGlassGeo = new THREE.PlaneGeometry(5.5, 2.28);
    geometries.push(frameGlassGeo);
    const frameGlassMat = new THREE.MeshPhysicalMaterial({
      color: isDarkInit ? 0x1a1c24 : 0xe9e6de,
      metalness: 0.1,
      roughness: 0.35,
      transparent: true,
      opacity: isDarkInit ? 0.14 : 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    materials.push(frameGlassMat);
    frameGroup.add(new THREE.Mesh(frameGlassGeo, frameGlassMat));

    // Lower particle count on mobile for smooth frame pacing
    const moteCount = isMobile ? 28 : 56;
    const moteGeo = new THREE.SphereGeometry(0.032, 6, 6);
    geometries.push(moteGeo);
    const moteMat = new THREE.MeshBasicMaterial({
      color: isDarkInit ? 0xe5e3dc : 0x62605a,
      transparent: true,
      opacity: isDarkInit ? 0.22 : 0.15,
      depthWrite: false,
    });
    materials.push(moteMat);
    const motes = new THREE.InstancedMesh(moteGeo, moteMat, moteCount);
    motes.frustumCulled = false;

    const moteData: { x: number; y: number; z: number; s: number; spd: number; ph: number }[] = [];
    for (let i = 0; i < moteCount; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 131) % 233280) / 233280;
      const r3 = ((seed * 13 + 733) % 233280) / 233280;
      moteData.push({
        x: (r1 - 0.5) * 22,
        y: (r2 - 0.5) * 14,
        z: -1 - r3 * 12,
        s: 0.5 + r2 * 1.1,
        spd: 0.18 + r3 * 0.28,
        ph: r1 * Math.PI * 2,
      });
      _dummy.position.set(moteData[i].x, moteData[i].y, moteData[i].z);
      _dummy.scale.setScalar(moteData[i].s);
      _dummy.updateMatrix();
      motes.setMatrixAt(i, _dummy.matrix);
    }
    motes.instanceMatrix.needsUpdate = true;
    scene.add(motes);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let paused = document.hidden || reducedMotion;
    const clock = new THREE.Clock();

    function drawSingleFrame(elapsed: number, delta: number) {
      const isDark = themeRef.current === "dark";
      _targetColor.set(isDark ? "#070709" : "#f6f5f0");
      bgColor.lerp(_targetColor, Math.min(1, 1 - Math.exp(-5 * delta)));
      scene.background = bgColor;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.color.copy(bgColor);
      }

      hemiLight.intensity = THREE.MathUtils.damp(hemiLight.intensity, isDark ? 0.55 : 1.1, 4, delta);
      accentPoint.intensity = THREE.MathUtils.damp(accentPoint.intensity, isDark ? 2.2 : 0.45, 4, delta);
      ringOuterMat.color.lerp(_targetColor.set(isDark ? "#2d303a" : "#d0cdc5"), Math.min(1, 1 - Math.exp(-5 * delta)));
      ringInnerMat.color.lerp(_targetColor.set(isDark ? "#4a4e5c" : "#a8a49c"), Math.min(1, 1 - Math.exp(-5 * delta)));
      frameLineMat.color.lerp(_targetColor.set(isDark ? "#3b3e4a" : "#c4c0b6"), Math.min(1, 1 - Math.exp(-5 * delta)));
      moteMat.color.lerp(_targetColor.set(isDark ? "#e5e3dc" : "#5c5a54"), Math.min(1, 1 - Math.exp(-5 * delta)));
      moteMat.opacity = THREE.MathUtils.damp(moteMat.opacity, isDark ? 0.22 : 0.15, 4, delta);

      const motionScale = reducedMotion ? 0 : 1;

      pointerRef.current.x = THREE.MathUtils.damp(
        pointerRef.current.x,
        pointerRef.current.tx,
        2.5,
        delta
      );
      pointerRef.current.y = THREE.MathUtils.damp(
        pointerRef.current.y,
        pointerRef.current.ty,
        2.5,
        delta
      );

      camera.position.x = pointerRef.current.x * 0.72 * motionScale;
      camera.position.y = 0.4 - pointerRef.current.y * 0.42 * motionScale - scrollRef.current * 1.3;
      camera.lookAt(0, -scrollRef.current * 0.6, -2.5);

      apertureGroup.rotation.z = elapsed * 0.04 * motionScale;
      apertureGroup.rotation.x = Math.sin(elapsed * 0.18) * 0.08 * motionScale + pointerRef.current.y * 0.1 * motionScale;
      apertureGroup.rotation.y = Math.cos(elapsed * 0.15) * 0.11 * motionScale - 0.28 + pointerRef.current.x * 0.14 * motionScale;
      bladeGroup.rotation.z = Math.sin(elapsed * 0.22) * 0.07 * motionScale;

      frameGroup.rotation.y = 0.32 + Math.sin(elapsed * 0.16) * 0.05 * motionScale + pointerRef.current.x * 0.07 * motionScale;
      frameGroup.position.y = -1.6 + Math.cos(elapsed * 0.2) * 0.2 * motionScale;

      if (motionScale > 0) {
        for (let i = 0; i < moteCount; i++) {
          const m = moteData[i];
          _dummy.position.set(
            m.x + Math.sin(elapsed * m.spd + m.ph) * 0.32,
            m.y + Math.cos(elapsed * m.spd * 0.8 + m.ph) * 0.4,
            m.z
          );
          _dummy.scale.setScalar(m.s);
          _dummy.updateMatrix();
          motes.setMatrixAt(i, _dummy.matrix);
        }
        motes.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);
    }

    function afterDraw(cb: () => void) {
      if (disposed || paused) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed || paused) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed || paused) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const elapsed = clock.getElapsedTime();
      drawSingleFrame(elapsed, delta);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    function startOrPause() {
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      paused = document.hidden || reducedMotion;
      if (paused) {
        // Render one clean static frame when reduced-motion is enabled
        if (!document.hidden && !disposed) {
          drawSingleFrame(0, 0.016);
        }
      } else {
        clock.getDelta();
        tick();
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (paused) return;
      pointerRef.current.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointerRef.current.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const onScroll = () => {
      scrollRef.current = Math.min(window.scrollY / 1600, 1);
    };
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(w, h);
      if (paused && !document.hidden) {
        drawSingleFrame(0, 0.016);
      }
    };
    const onVisibility = () => startOrPause();
    const onMotionChange = (e: MediaQueryListEvent) => {
      reducedMotion = e.matches;
      startOrPause();
    };
    const onContextLost = (e: Event) => {
      e.preventDefault();
      paused = true;
      setWebglFailed(true);
    };

    renderer.domElement.addEventListener("webglcontextlost", onContextLost);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    motionQuery.addEventListener("change", onMotionChange);

    // Paint initial frame and start loop only when allowed
    drawSingleFrame(0, 0.016);
    if (!paused) {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      renderer.domElement.removeEventListener("webglcontextlost", onContextLost);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      motionQuery.removeEventListener("change", onMotionChange);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (webglFailed) {
    return (
      <div
        className="cinema-css-fallback pointer-events-none fixed inset-0 -z-10"
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      ref={mountRef}
      className="cinema-css-fallback pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      aria-hidden="true"
    />
  );
}
