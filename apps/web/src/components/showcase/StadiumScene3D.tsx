'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface StadiumScene3DProps {
  progressRef: React.MutableRefObject<number>;
  isMobile: boolean;
  onContextError: () => void;
}

function createTurfTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0c3b28';
  ctx.fillRect(0, 0, size, size);

  // Mowed outfield stripes
  const stripeCount = 16;
  const stripeW = size / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#0e4730' : '#0a3322';
    ctx.fillRect(i * stripeW, 0, stripeW, size);
  }

  // Subtle vignette toward stadium rim
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.52);
  grad.addColorStop(0, 'rgba(16, 185, 129, 0.14)');
  grad.addColorStop(0.75, 'rgba(0, 0, 0, 0.05)');
  grad.addColorStop(1, 'rgba(2, 10, 7, 0.65)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBallTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#8f121f');
  grad.addColorStop(0.5, '#c81e30');
  grad.addColorStop(1, '#7a0e19');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Stitched cream seam band around equator
  ctx.fillStyle = '#e8d8b0';
  ctx.fillRect(0, h / 2 - 4, w, 8);
  ctx.strokeStyle = '#6f0f19';
  ctx.lineWidth = 2;
  for (let x = 0; x < w; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x + 2, h / 2 - 12);
    ctx.lineTo(x + 8, h / 2 - 6);
    ctx.moveTo(x + 2, h / 2 + 12);
    ctx.lineTo(x + 8, h / 2 + 6);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function StadiumScene3D({
  progressRef,
  isMobile,
  onContextError,
}: StadiumScene3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile && window.devicePixelRatio < 2,
        alpha: true,
        powerPreference: isMobile ? 'low-power' : 'high-performance',
      });
    } catch {
      onContextError();
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onContextError();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#050c09');
    scene.fog = new THREE.FogExp2('#06100c', 0.0155);

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 58 : 48,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      200
    );

    // ---- Lighting ----
    const hemi = new THREE.HemisphereLight('#9be7c4', '#06150f', 0.65);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight('#fff2d1', 1.45);
    keyLight.position.set(16, 26, 14);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight('#10b981', 1.0);
    rimLight.position.set(-18, 12, -16);
    scene.add(rimLight);

    const pitchSpot = new THREE.PointLight('#f5c542', 32, 34, 1.5);
    pitchSpot.position.set(0, 8, 0);
    scene.add(pitchSpot);

    // ---- Stadium Outfield & Pitch ----
    const turfTex = trackTex(createTurfTexture());
    const fieldGeo = trackGeo(new THREE.CircleGeometry(22, isMobile ? 40 : 64));
    const fieldMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: turfTex,
        roughness: 0.92,
        metalness: 0.04,
      })
    );
    const field = new THREE.Mesh(fieldGeo, fieldMat);
    field.rotation.x = -Math.PI / 2;
    scene.add(field);

    // Boundary rope
    const boundaryGeo = trackGeo(new THREE.TorusGeometry(19.6, 0.11, 8, isMobile ? 48 : 80));
    const boundaryMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f5c542',
        emissive: '#f5c542',
        emissiveIntensity: 0.75,
        roughness: 0.35,
      })
    );
    const boundary = new THREE.Mesh(boundaryGeo, boundaryMat);
    boundary.rotation.x = Math.PI / 2;
    boundary.position.y = 0.09;
    scene.add(boundary);

    // 30-yard circle
    const innerRingGeo = trackGeo(new THREE.RingGeometry(9.6, 9.75, isMobile ? 40 : 64));
    const whiteLineMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#d7f3e6', transparent: true, opacity: 0.45, side: THREE.DoubleSide })
    );
    const innerRing = new THREE.Mesh(innerRingGeo, whiteLineMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.03;
    scene.add(innerRing);

    // 22-yard cricket pitch strip
    const pitchGeo = trackGeo(new THREE.PlaneGeometry(2.8, 12.6));
    const pitchMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#c4ab7e',
        roughness: 0.95,
        metalness: 0.02,
      })
    );
    const pitch = new THREE.Mesh(pitchGeo, pitchMat);
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.04;
    scene.add(pitch);

    // Crease markings
    const creaseGeo = trackGeo(new THREE.PlaneGeometry(2.6, 0.09));
    const creaseMat = trackMat(new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide }));
    for (const z of [-4.6, 4.6, -5.6, 5.6]) {
      const c = new THREE.Mesh(creaseGeo, creaseMat);
      c.rotation.x = -Math.PI / 2;
      c.position.set(0, 0.055, z);
      scene.add(c);
    }

    // Wooden wickets (2 ends: 3 stumps + 2 bails)
    const stumpGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.06, 1.45, 8));
    const bailGeo = trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.34, 6));
    const woodMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#f3d28f',
        emissive: '#f5c542',
        emissiveIntensity: 0.16,
        roughness: 0.45,
      })
    );
    for (const endZ of [-5.5, 5.5]) {
      for (const x of [-0.32, 0, 0.32]) {
        const s = new THREE.Mesh(stumpGeo, woodMat);
        s.position.set(x, 0.72, endZ);
        scene.add(s);
      }
      for (const bx of [-0.16, 0.16]) {
        const bail = new THREE.Mesh(bailGeo, woodMat);
        bail.rotation.z = Math.PI / 2;
        bail.position.set(bx, 1.47, endZ);
        scene.add(bail);
      }
    }

    // ---- Stadium Bowl & LED Fascia ----
    const tierGeo = trackGeo(new THREE.CylinderGeometry(28.5, 22.8, 6.8, isMobile ? 36 : 56, 1, true));
    const tierMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#0b1814',
        roughness: 0.85,
        metalness: 0.18,
        side: THREE.BackSide,
      })
    );
    const bowl = new THREE.Mesh(tierGeo, tierMat);
    bowl.position.y = 3.2;
    scene.add(bowl);

    // Upper canopy ring
    const canopyGeo = trackGeo(new THREE.TorusGeometry(28.4, 0.45, 8, isMobile ? 40 : 64));
    const canopyMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: '#10b981',
        emissive: '#10b981',
        emissiveIntensity: 0.9,
      })
    );
    const canopy = new THREE.Mesh(canopyGeo, canopyMat);
    canopy.rotation.x = Math.PI / 2;
    canopy.position.y = 6.7;
    scene.add(canopy);

    // Mid LED ribbon
    const ledGeo = trackGeo(new THREE.TorusGeometry(24.9, 0.14, 6, isMobile ? 40 : 64));
    const ledMat = trackMat(
      new THREE.MeshBasicMaterial({ color: '#f5c542', transparent: true, opacity: 0.85 })
    );
    const ledRing = new THREE.Mesh(ledGeo, ledMat);
    ledRing.rotation.x = Math.PI / 2;
    ledRing.position.y = 2.6;
    scene.add(ledRing);

    // ---- 4 Floodlight Towers ----
    const poleGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.52, 16.5, 8));
    const poleMat = trackMat(new THREE.MeshStandardMaterial({ color: '#273a33', metalness: 0.7, roughness: 0.4 }));
    const panelGeo = trackGeo(new THREE.BoxGeometry(3.8, 1.8, 0.35));
    const panelMat = trackMat(new THREE.MeshBasicMaterial({ color: '#fff4d2' }));
    const glowConeGeo = trackGeo(new THREE.ConeGeometry(7.2, 18, 14, 1, true));
    const glowConeMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: '#f5d98e',
        transparent: true,
        opacity: 0.055,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );

    const towerCoords: Array<[number, number]> = [
      [19.5, 19.5],
      [-19.5, 19.5],
      [19.5, -19.5],
      [-19.5, -19.5],
    ];
    for (const [tx, tz] of towerCoords) {
      const tower = new THREE.Group();
      tower.position.set(tx, 0, tz);
      tower.lookAt(0, 0, 0);

      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 8.2;
      tower.add(pole);

      const panel = new THREE.Mesh(panelGeo, panelMat);
      panel.position.set(0, 16.5, 0.35);
      panel.rotation.x = 0.45;
      tower.add(panel);

      const cone = new THREE.Mesh(glowConeGeo, glowConeMat);
      cone.position.set(0, 9.8, 5.2);
      cone.rotation.x = -0.55;
      tower.add(cone);

      scene.add(tower);
    }

    // ---- Hero Cricket Ball ----
    const ballTex = trackTex(createBallTexture());
    const heroBallGeo = trackGeo(new THREE.SphereGeometry(0.92, isMobile ? 24 : 36, isMobile ? 16 : 24));
    const heroBallMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: ballTex,
        roughness: 0.28,
        metalness: 0.12,
        emissive: '#3b070d',
        emissiveIntensity: 0.35,
      })
    );
    const heroBall = new THREE.Mesh(heroBallGeo, heroBallMat);
    heroBall.position.set(0, 3.6, 0);
    scene.add(heroBall);

    // ---- Animated Boundary Shot Arcs (Scene 2 highlight) ----
    const arcConfigs = [
      { end: new THREE.Vector3(16.5, 0.5, 8.2), peakY: 11.5, color: '#f5c542', speed: 0.45, offset: 0.0 },
      { end: new THREE.Vector3(-14.2, 0.5, -10.8), peakY: 13.5, color: '#10b981', speed: 0.38, offset: 0.35 },
      { end: new THREE.Vector3(6.8, 0.5, -17.0), peakY: 10.2, color: '#22d3ee', speed: 0.52, offset: 0.65 },
      { end: new THREE.Vector3(-17.8, 0.5, 4.0), peakY: 12.2, color: '#f5c542', speed: 0.42, offset: 0.15 },
    ];
    const tracers: Array<{ curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = [];
    const tracerGeo = trackGeo(new THREE.SphereGeometry(0.24, 12, 12));

    for (const ac of arcConfigs) {
      const start = new THREE.Vector3(0, 0.9, 4.4);
      const mid = start.clone().lerp(ac.end, 0.5);
      mid.y = ac.peakY;
      const curve = new THREE.CatmullRomCurve3([start, mid, ac.end]);
      const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, isMobile ? 28 : 44, 0.045, 6, false));
      const tubeMat = trackMat(
        new THREE.MeshBasicMaterial({
          color: ac.color,
          transparent: true,
          opacity: 0.42,
        })
      );
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));

      const tracerMat = trackMat(new THREE.MeshBasicMaterial({ color: ac.color }));
      const tracer = new THREE.Mesh(tracerGeo, tracerMat);
      scene.add(tracer);
      tracers.push({ curve, mesh: tracer, speed: ac.speed, offset: ac.offset });
    }

    // ---- Tech & AI Orbital Core (Scene 3 highlight) ----
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 12.5, 0);
    scene.add(coreGroup);

    const ringDefs = [
      { radius: 4.8, tube: 0.06, color: '#10b981', rotX: 1.15, rotY: 0.25 },
      { radius: 6.2, tube: 0.05, color: '#22d3ee', rotX: 0.45, rotY: 1.05 },
      { radius: 7.4, tube: 0.045, color: '#f5c542', rotX: -0.75, rotY: 0.6 },
    ];
    const orbitRings: THREE.Mesh[] = [];
    const orbitNodes: Array<{ mesh: THREE.Mesh; radius: number; angle: number; speed: number; tilt: number }> = [];
    const nodeGeo = trackGeo(new THREE.IcosahedronGeometry(0.36, 0));

    ringDefs.forEach((rd, idx) => {
      const rg = trackGeo(new THREE.TorusGeometry(rd.radius, rd.tube, 8, isMobile ? 42 : 72));
      const rm = trackMat(
        new THREE.MeshBasicMaterial({ color: rd.color, transparent: true, opacity: 0.72 })
      );
      const ring = new THREE.Mesh(rg, rm);
      ring.rotation.set(rd.rotX, rd.rotY, 0);
      coreGroup.add(ring);
      orbitRings.push(ring);

      const nCount = idx === 2 ? 3 : 2;
      for (let i = 0; i < nCount; i++) {
        const nm = trackMat(
          new THREE.MeshStandardMaterial({
            color: rd.color,
            emissive: rd.color,
            emissiveIntensity: 1.1,
            roughness: 0.2,
          })
        );
        const node = new THREE.Mesh(nodeGeo, nm);
        coreGroup.add(node);
        orbitNodes.push({
          mesh: node,
          radius: rd.radius,
          angle: (i * Math.PI * 2) / nCount + idx * 0.9,
          speed: 0.45 + idx * 0.14,
          tilt: rd.rotX,
        });
      }
    });

    // ---- Starfield ----
    const starCount = isMobile ? 240 : 620;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const r = 38 + Math.random() * 55;
      starPositions[i * 3] = Math.cos(theta) * r;
      starPositions[i * 3 + 1] = 8 + Math.random() * 50;
      starPositions[i * 3 + 2] = Math.sin(theta) * r;
    }
    const starGeo = trackGeo(new THREE.BufferGeometry());
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = trackMat(
      new THREE.PointsMaterial({ color: '#d9f9ee', size: isMobile ? 0.42 : 0.35, transparent: true, opacity: 0.72 })
    );
    scene.add(new THREE.Points(starGeo, starMat));

    // ---- Scroll-Driven Camera Curves (4 Scenes) ----
    const camPosCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 7.5, 16.5),    // Scene 1: Intro — Hero stadium & spinning cricket ball
      new THREE.Vector3(10.5, 3.6, 8.8),  // Scene 2: Features — Swoop across wickets & shot arcs
      new THREE.Vector3(-8.5, 15.8, 17.2),// Scene 3: Tech Stack — Elevated view of AI/architecture core
      new THREE.Vector3(0, 26.5, 30.0),   // Scene 4: Enter Arena — Dramatic aerial stadium finale
    ]);

    const camLookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.2, 0),
      new THREE.Vector3(0, 1.4, -1.2),
      new THREE.Vector3(0, 12.2, 0),
      new THREE.Vector3(0, 2.0, 0),
    ]);

    let smoothProgress = progressRef.current;
    let pointerX = 0;
    let pointerY = 0;

    const handlePointerMove = (e: PointerEvent) => {
      if (isMobile) return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    // Pause animation when tab is hidden
    let isHidden = document.hidden;
    const handleVisibility = () => {
      isHidden = document.hidden;
    };
    document.addEventListener('visibilitychange', handleVisibility);

    const clock = new THREE.Clock();
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      if (isHidden) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Smoothly interpolate scroll progress
      smoothProgress += (progressRef.current - smoothProgress) * Math.min(1, dt * 5.2);
      const t = Math.max(0, Math.min(1, smoothProgress));

      camPosCurve.getPoint(t, targetPos);
      camLookCurve.getPoint(t, targetLook);

      if (!isMobile) {
        targetPos.x += pointerX * 1.1;
        targetPos.y -= pointerY * 0.55;
      }

      camera.position.lerp(targetPos, Math.min(1, dt * 6));
      camera.lookAt(targetLook);

      // Animate hero ball
      heroBall.rotation.y += dt * 0.85;
      heroBall.rotation.x += dt * 0.35;
      heroBall.position.y = 3.6 + Math.sin(elapsed * 1.7) * 0.4;

      // Animate boundary shot tracers
      for (const tr of tracers) {
        const u = (elapsed * tr.speed + tr.offset) % 1;
        tr.curve.getPoint(u, tr.mesh.position);
      }

      // Animate architecture orbital core
      orbitRings.forEach((ring, i) => {
        ring.rotation.z += dt * (0.2 + i * 0.08) * (i % 2 === 0 ? 1 : -1);
      });
      for (const n of orbitNodes) {
        const a = elapsed * n.speed + n.angle;
        n.mesh.position.set(
          Math.cos(a) * n.radius,
          Math.sin(a) * Math.sin(n.tilt) * n.radius,
          Math.sin(a) * Math.cos(n.tilt) * n.radius
        );
        n.mesh.rotation.y += dt * 1.2;
      }
      coreGroup.position.y = 12.2 + Math.sin(elapsed * 0.9) * 0.35;

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [isMobile, onContextError, progressRef]);

  return <div ref={containerRef} className="h-full w-full" aria-hidden="true" />;
}
