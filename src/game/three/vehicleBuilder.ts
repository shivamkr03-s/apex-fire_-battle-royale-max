import { Surface } from './modeling';
import {attachTransportVisual} from './transportVisual';
import {attachPickupVisual,attachMotorcycleVisual} from './vehicleVisual';
import * as THREE from 'three';

export interface VehicleInstance {
  id: string;
  type: 'jeep' | 'moto';
  group: THREE.Group;
  wheels: THREE.Object3D[];
  position: THREE.Vector3;
  yaw: number;
  speed: number;
  maxSpeed: number;
  fuel?: number;
  health: number;
  maxHealth: number;
  radius: number;
  driverId: string | null;
}

export function buildVehicleMesh(type: 'jeep' | 'moto', colorHex?: string): { group: THREE.Group; wheels: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex || (type === 'jeep' ? '#3f6212' : '#dc2626')),
    metalness: 0.48,
    roughness: 0.38,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, metalness: 0.5, roughness: 0.55 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x09090b, roughness: 0.85, metalness: 0.1 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.88, roughness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.85,
    roughness: 0.12,
    transparent: true,
    opacity: 0.65,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 1.3,
  });

  const makeWheel = (radius: number, width: number, x: number, y: number, z: number) => {
    const wg = new THREE.Group();
    wg.position.set(x, y, z);
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 16), tireMat);
    tire.rotation.z = Math.PI / 2;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 12), rimMat);
    rim.rotation.z = Math.PI / 2;
    wg.add(rim);
    group.add(wg);
    wheels.push(wg);
  };

  if (type === 'jeep') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.1), bodyMat);
    chassis.position.y = 0.85;
    group.add(chassis);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.35, 1.35), bodyMat);
    hood.position.set(0, 1.25, 1.25);
    group.add(hood);

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.78, 1.85), darkMat);
    cabin.position.set(0, 1.55, -0.2);
    group.add(cabin);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.56, 0.08), glassMat);
    windshield.position.set(0, 1.58, 0.72);
    windshield.rotation.x = -0.22;
    group.add(windshield);

    const bumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.26, 0.25), darkMat);
    bumper.position.set(0, 0.62, 2.08);
    group.add(bumper);

    for (const s of [-0.68, 0.68]) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), lampMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(s, 0.95, 2.06);
      group.add(lamp);
    }

    makeWheel(0.46, 0.34, -0.96, 0.46, 1.35);
    makeWheel(0.46, 0.34, 0.96, 0.46, 1.35);
    makeWheel(0.46, 0.34, -0.96, 0.46, -1.35);
    makeWheel(0.46, 0.34, 0.96, 0.46, -1.35);
  } else {
    // Tactical Sport Motorcycle
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 1.6), darkMat);
    frame.position.y = 0.68;
    group.add(frame);

    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.68), bodyMat);
    tank.position.set(0, 0.94, 0.25);
    group.add(tank);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.46, 0.55), bodyMat);
    fairing.position.set(0, 0.95, 0.78);
    fairing.rotation.x = 0.38;
    group.add(fairing);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.06), glassMat);
    shield.position.set(0, 1.18, 0.75);
    shield.rotation.x = 0.45;
    group.add(shield);

    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.06), lampMat);
    lamp.position.set(0, 0.92, 1.05);
    group.add(lamp);

    makeWheel(0.38, 0.2, 0, 0.38, 0.85);
    makeWheel(0.38, 0.22, 0, 0.38, -0.85);
  }

  group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      obj.castShadow = true;
      obj.receiveShadow = true;
    }
  });

  if(type==='jeep')attachPickupVisual(group,wheels,colorHex);
  else attachMotorcycleVisual(group,wheels,Boolean(colorHex));
  return { group, wheels };
}

export function buildDropPlane(realistic=true): { group: THREE.Group; propellers: THREE.Object3D[]; ready:Promise<boolean> } {
  const group = new THREE.Group();
  const propellers: THREE.Object3D[] = [];

  // Cross sections run along the aircraft's longitudinal axis.
  const body = new Surface(32);
  const paint = 0x636965, trim = 0x424946, dark = 0x22292b, amber = 0xd18e3e;
  body.profile(paint, [
    [-11.4, .22, .26, -.89], [-10, .66, .65, -.69], [-7.8, 1.26, 1.16, -.35],
    [-5.4, 1.62, 1.56], [-3, 1.68, 1.6], [5.9, 1.68, 1.6], [7.5, 1.64, 1.52],
    [8.6, 1.43, 1.34, .045], [9.6, 1.12, .96, .15], [10.4, .72, .64, .24], [10.86, .225, .2, .25],
  ]);
  body.mesh(group, .36, .55).rotation.x = Math.PI / 2;
  const panels = new Surface(16);
  panels.oval(0x203339, 0, .76, 8.47, 1.4, .62, 1.41);
  panels.pad(paint, 0, 1.31, 8.13, 1.78, .24, 1.29);
  panels.pad(trim, 0, .91, 9.32, .083, .66, 1.05);
  for (const side of [-1, 1]) {
    panels.oval(trim, side * 1.46, -.74, -.55, .52, .57, 3.45);
    panels.pad(trim, side * 1.62, .04, -3.35, .15, 1.75, 1.45);
    panels.pad(paint, side * 1.69, .02, -3.35, .062, 1.58, 1.26);
    panels.pad(amber, side * 1.69, -.16, .35, .054, .117, 11.85);
    for (let i = 0; i < 10; i++) {
      panels.oval(dark, side * 1.634, .376, -4.63 + i * 1.1, .103, .21, .211);
    }
    for (const ex of [3.65, 7.24]) {
      const x = side * ex;
      panels.oval(trim, x, .86, 1.22, .67, .68, 2.38);
      panels.oval(dark, x, .78, -.76, .405, .406, .59);
      panels.oval(0x121619, x, .79, -1.17, .279, .271, .28);
      panels.oval(paint, x, .9, 3.54, .243, .244, .58);
      const prop = new THREE.Group();
      prop.position.set(x, .9, 3.59);
      const blades = new Surface(8);
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        blades.pad(dark, .79 * Math.sin(a), .79 * Math.cos(a), 0, .177, 1.35, .058, -a);
        blades.pad(amber, 1.4 * Math.sin(a), 1.4 * Math.cos(a), 0, .173, .098, .064, -a);
      }
      blades.mesh(prop, .49, .43);
      group.add(prop);
      propellers.push(prop);
    }
  }
  panels.mesh(group, .43, .52);

  // Taper the wing tips and sweep the tail back.
  const wings = new Surface(20);
  wings.profile(paint, [[-11.9, .88, .074, -.77], [-10.9, 1.07, .12, -.64], [-6.2, 1.69, .236, .33], [0, 2.14, .33, .72], [6.2, 1.69, .236, .33], [10.9, 1.07, .12, -.64], [11.9, .88, .074, -.77]], .74);
  for (const s of [-1, 1]) {
    wings.pad(amber, -.71, s * 11.43, 0, 1.96, .28, .229);
    wings.pad(trim, -.38, s * 9.97, 0, 2.47, .075, .284);
    wings.pad(trim, -.26, s * 9.61, 0, 2.55, .075, .302);
    wings.pad(trim, -.14, s * 9.25, 0, 2.64, .075, .325);
  }
  const wing = wings.mesh(group, .4, .56);
  wing.rotation.set(0, -Math.PI / 2, -Math.PI / 2, 'ZYX');
  wing.position.y = 1.23;
  const tail = new Surface(16);
  tail.profile(paint, [[.4, .24, 2.55, -8.26], [1.3, .218, 2.16, -8.99], [4.98, .13, .96, -10.55], [5.29, .11, .86, -10.64]], .78);
  tail.pad(amber, 0, 4.82, -10.47, .294, .21, 1.95);
  tail.pad(trim, 0, 1.55, -9.54, 9.3, .213, 1.88);
  tail.mesh(group, .42, .5);
  const ready=realistic?attachTransportVisual(group,propellers):Promise.resolve(false);
  return { group, propellers, ready };
}
