import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { CHARACTERS, OUTFIT_BUNDLES, WEAPONS } from '../catalog';
import { animateHumanRig, buildHumanRig } from './characterBuilder';
import { buildCombatWorld,type ObstacleBox } from './worldBuilder';
import { buildDropPlane } from './vehicleBuilder';
import type { ProceduralTexturePack } from './materials';

const rifle = WEAPONS.find(w => w.id === 'm4a1_draco')!;
const idle = { time: 1, moveSpeed: 0, isAiming: false, isJumping: false, isCrouching: false, isKnocked: false, fireKick: 0 };

test('stance transitions keep boots on the floor and the off hand on the rifle', () => {
  const rig = buildHumanRig(CHARACTERS[0], OUTFIT_BUNDLES[0], rifle);
  for (const isCrouching of [false, true]) {
    animateHumanRig(rig, { ...idle, isCrouching });
    rig.root.updateMatrixWorld(true);
    const bounds = new THREE.Box3().setFromObject(rig.hips, true);
    assert.ok(Math.abs(bounds.min.y) < .015);
    const hand = rig.leftForearm.localToWorld(new THREE.Vector3(0, -.299, 0));
    const { support, lift } = rig.weaponMount.userData;
    const grip = rig.weaponMount.localToWorld(new THREE.Vector3(support, lift, 0));
    assert.ok(hand.distanceTo(grip) < .01);
  }
});

test('aimed barrel tracks pitch and heading independently of gait', () => {
  const rig = buildHumanRig(CHARACTERS[0], OUTFIT_BUNDLES[0], rifle);
  const yaw = .87;
  rig.root.rotation.y = yaw;
  let time = 0;
  for (const pitch of [-.45, 0, .5]) {
    for (let i = 1; i <= 60; i++) {
      time += 1 / 60;
      animateHumanRig(rig, { ...idle, isAiming: true, pitch, moveSpeed: .5, time });
    }
    rig.root.updateMatrixWorld(true);
    const barrel = new THREE.Vector3(1, 0, 0).transformDirection(rig.weaponMount.matrixWorld);
    const expected = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    assert.ok(barrel.angleTo(expected) < .001);
  }
});

test('shared outfit templates have independent joints and weapon mounts', () => {
  for (const outfit of OUTFIT_BUNDLES) {
    const a = buildHumanRig(CHARACTERS[0], outfit, rifle);
    const b = buildHumanRig(CHARACTERS[0], outfit, rifle);
    animateHumanRig(a, { ...idle, isParachuting: true });
    assert.notEqual(a.head, b.head);
    assert.equal(a.weaponMount.visible, false);
    assert.equal(b.weaponMount.visible, true);
    assert.notEqual(a.leftArm.rotation.x, b.leftArm.rotation.x);
  }
});

test('all terrain, landmark and transport meshes have finite bounds', () => {
  const map = new THREE.CanvasTexture({} as HTMLCanvasElement);
  const textures: ProceduralTexturePack = {
    sandstone: map, cobble: map, wood: map, grass: map, tarmac: map,
    contactShadow: map, bumpNoise: map, water: map, dispose: () => map.dispose(),
  };
  const plane = buildDropPlane();
  assert.equal(plane.propellers.length, 4);
  const groups = [plane.group];
  for (const id of ['suryagarh','ember_coast','emerald_island', 'mill_yard', 'skydeck_arena', 'coastal_village'] as const) {
    const world = buildCombatWorld(id, textures);
    if(['suryagarh','ember_coast','emerald_island'].includes(id)){const pavement=world.group.getObjectByName('central-weathered-service-pavement');assert.equal(pavement?.children.length,2);assert.ok(pavement!.userData.forecourtTileCount>100);}
    else assert.equal(world.group.getObjectByName('central-weathered-service-pavement'),undefined);
    const contact=world.group.getObjectByName('coastal-architectural-contact');
    if(['suryagarh','ember_coast','emerald_island'].includes(id)){
      assert.ok(contact?.userData.footprintCount>30,id+' coastal castle/building contacts must be present');
      assert.ok(contact!.children.length<=50);
      assert.equal(contact!.userData.airHidden,true);
      const tris=contact!.children.reduce((n,o)=>n+(o as THREE.Mesh).geometry.index!.count/3,0);
      assert.equal(tris,contact!.userData.footprintCount*16);assert.ok(tris<18000);
      console.info(id+' architectural ground contact: '+contact!.userData.footprintCount+' strips, '+tris+' triangles, '+contact!.children.length+' spatial batches');
    }else assert.equal(contact,undefined);

    if(id==='suryagarh'||id==='ember_coast'){const full=world.group.children.find(o=>o.userData.flightTerrainFull) as THREE.Mesh;const low=world.group.children.find(o=>o.userData.flightTerrainLow) as THREE.Mesh;assert.ok(full.visible&&!low.visible);assert.ok(low.geometry.index!.count<full.geometry.index!.count*.2);}
    if(id==='suryagarh'||id==='ember_coast'){
      const near=world.group.getObjectByName('woodland-near-detail');
      assert.ok(near?.userData.airHidden);
      assert.equal(near.visible,false);
      const trunks=world.obstacles.filter(o=>o.id==='trunk').length;
      assert.ok(trunks>500);
      assert.equal(near.userData.woodlandTreeCount,trunks);
      assert.equal(world.group.children.filter(o=>o.name==='woodland-far-cards').reduce((s,o)=>s+(o as THREE.InstancedMesh).count,0),trunks);
      assert.equal(world.group.children.filter(o=>o.name==='woodland-far-bark').reduce((s,o)=>s+(o as THREE.InstancedMesh).count,0),trunks);
    }
    assert.ok(world.spawnPointsA.length && world.spawnPointsB.length);
    assert.ok(world.obstacles.length);
    // Built-world integration, not merely standalone art helpers. Prevent a
    // future coast.ts merge from silently reverting the active district calls.
    if(['suryagarh','ember_coast','emerald_island'].includes(id)){
      const doors=world.obstacles.filter(o=>o.door&&o.id.startsWith('cottage'));
      assert.equal(doors.length,6,id+' central door count');
      for(const d of doors){
        assert.ok(d.mesh instanceof THREE.Group,id+' licensed door wrapper');
        assert.equal(world.group.getObjectByName('cottage-door-'+d.id.slice(0,-5)),d.mesh);
      }
      assert.equal(world.obstacles.filter(o=>o.id.startsWith('cottage')&&o.id.endsWith('-bed')).length,id==='suryagarh'?6:0);
    }
    if(id==='suryagarh'||id==='ember_coast'){
      for(const name of id==='suryagarh'?['Industrial Township','Old Textile Mill']:['Atlas Industrial Park']){
        const plant=world.group.getObjectByName(name+' industrial halls');
        assert.ok(plant);assert.ok(plant.getObjectByName('industrial-photo-cladding'));
        assert.ok(plant.getObjectByName('industrial-frames-and-shutters'));
        assert.ok(plant.getObjectByName('industrial-plinths'));
        assert.equal(plant.userData.hallCount,4);
        for(let i=0;i<4;i++){const hall=world.obstacles.filter(o=>o.id===name+i&&o.maxY===7&&o.maxX-o.minX===14&&o.maxZ-o.minZ===11);assert.equal(hall.length,1);}
      }
      const solar=id==='suryagarh'?'Solar Power Station':'Solar Fields';
      const solarField=world.group.getObjectByName(solar+' photovoltaic field');
      assert.ok(solarField);assert.ok(solarField.getObjectByName('solar-panel-solid-plinths'));
      assert.ok(solarField.getObjectByName('solar-panel-fallback'));
      assert.equal(solarField.userData.panelTableCount,33);assert.equal(world.obstacles.filter(o=>o.id===solar).length,33);
      const air=id==='suryagarh'?'International Airstrip':'Eclipse Airfield';
      const airfield=world.group.getObjectByName(air+' paved airstrip');
      assert.ok(airfield);assert.ok(airfield.getObjectByName('airstrip-photo-asphalt'));
      assert.ok(airfield.getObjectByName('airstrip-paint'));assert.ok(airfield.getObjectByName('airstrip-wear'));
      assert.equal(world.obstacles.filter(o=>o.id===air).length,0);
      const harborName=id==='suryagarh'?'Container Harbor':'Iron Harbor';
      const harbor=world.group.getObjectByName(harborName+' container quay');
      assert.ok(harbor);assert.ok(harbor.getObjectByName('harbor-corrugated-fallback'));
      assert.ok(harbor.getObjectByName('harbor-paved-quay'));assert.ok(harbor.getObjectByName('harbor-yard-markings'));
      assert.equal(harbor.userData.harborContainerCount,10);assert.equal(harbor.userData.harborStackCount,7);
      for(let k=-3;k<=3;k++)assert.equal(world.obstacles.filter(o=>o.id===harborName+k&&o.maxY===2.8+(k%2===0?2.8:0)&&o.maxX-o.minX===4&&o.maxZ-o.minZ===9).length,1);
      for(const name of id==='suryagarh'?['Mountain Dam','Riverside Bridge','Desert Quarry']:['Blackstone Quarry']){
        const retaining=world.group.getObjectByName(name+' retaining works');
        assert.ok(retaining);assert.ok(retaining.getObjectByName(name.includes('Quarry')?'quarry-chiseled-masonry':'retaining-concrete-piers'));
        assert.ok(retaining.getObjectByName('retaining-service-relief'));assert.equal(retaining.userData.retainingBlockCount,7);
        if(name==='Riverside Bridge')assert.ok(retaining.getObjectByName('bridge-approach-deck'));
        for(let k=-3;k<=3;k++)assert.equal(world.obstacles.filter(o=>o.id===name+k&&o.maxY===2.8+(k%2===0?2.8:0)&&o.maxX-o.minX===4&&o.maxZ-o.minZ===9).length,1);
      }
      const city=id==='suryagarh'?'Suryagarh City':'Ashfall City';
      const district=world.group.getObjectByName(city+' streetscape');
      assert.ok(district,id+' actual city district group');
      assert.ok(district.getObjectByName('city-road'));
      for(let k=0;k<4;k++){
        const shell:ObstacleBox|undefined=world.obstacles.find(candidate=>candidate.id===city+k&&candidate.mesh?.parent===district);
        assert.ok(shell?.mesh?.parent===district,id+' city shell fallback');
      }
    }
    if(id==='suryagarh'||id==='ember_coast'){
      const researchNames=id==='suryagarh'?['Mountain Observatory','Hilltop Research Center']:['Storm Ridge','Horizon Observatory','Abandoned Research Facility'];
      for(const name of researchNames){
        const landmark=world.group.getObjectByName(name+' research tower');
        assert.ok(landmark,id+' actual science landmark');
        assert.ok(landmark.getObjectByName('observatory-shaft'));
        assert.ok(landmark.getObjectByName('observatory-dish-fallback'));
        const collision=world.obstacles.filter(o=>o.id===name);
        assert.equal(collision.length,1);
        assert.equal(collision[0].maxX-collision[0].minX,6);
        assert.equal(collision[0].maxZ-collision[0].minZ,6);
        assert.equal(collision[0].maxY,13);
      }
    }
    if(id==='suryagarh'){
      const signs=world.group.getObjectByName('suryagarh-district-signage')!;assert.equal(signs.userData.signCount,25);assert.equal(signs.children.length,4);
      assert.equal(world.arenaRadius,1247);
      assert.ok(world.vehicles.length>=25);
      assert.ok(world.obstacles.filter(o=>o.door).length>=100);
      assert.ok(world.lootSpots.length>=150);
      assert.ok(world.group.getObjectByName('Royal Fort'));
      for(const name of ['Coastal Fishing Village','Riverside Market','Central Bus Terminal','Lakeside Resort']){
        const market=world.group.getObjectByName(name+' sheltered market');
        assert.ok(market);assert.ok(market.getObjectByName('market-woven-awnings'));
        assert.ok(market.getObjectByName('market-wood-counters'));
        assert.ok(market.getObjectByName('market-metal-frames'));
        assert.equal(market.userData.stallCount,9);
        assert.equal(world.obstacles.filter(o=>o.id===name).length,27);
      }
      for(const name of ['Old Clock Plaza','Coastal Lighthouse']){
        const tower=world.group.getObjectByName(name+' civic tower');
        assert.ok(tower);assert.ok(tower.getObjectByName('civic-stone-shaft'));
        assert.ok(tower.getObjectByName(name==='Old Clock Plaza'?'clock-dial-and-trim':'lighthouse-metal-lantern'));
        assert.ok(tower.getObjectByName('civic-opaque-crown-glazing'));
        assert.equal(world.obstacles.filter(o=>o.id===name).length,8);
      }
      for(const name of ['Abandoned Hospital','University Campus']){
        const campus=world.group.getObjectByName(name+' civic campus');
        assert.ok(campus);assert.ok(campus.getObjectByName('campus-masonry-shell'));
        assert.ok(campus.getObjectByName('campus-architectural-relief'));assert.ok(campus.getObjectByName('campus-closed-glazing'));
        assert.equal(campus.userData.wingCount,4);
        for(let i=0;i<4;i++)assert.equal(world.obstacles.filter(o=>o.id===name+i&&o.maxY===7&&o.maxX-o.minX===14&&o.maxZ-o.minZ===11).length,1);
      }
      const farm=world.group.getObjectByName('Green Valley Farms cultivated field');
      assert.ok(farm);assert.ok(farm.getObjectByName('farm-folded-crop-rosettes'));assert.equal(farm.userData.cropPatchCount,44);
      assert.equal(world.obstacles.filter(o=>o.id==='Green Valley Farms').length,0);
      const orchard=world.group.getObjectByName('Mango Orchard fruit orchard');
      assert.ok(orchard);assert.ok(orchard.getObjectByName('orchard-bark-trunks'));assert.ok(orchard.getObjectByName('orchard-leaf-clusters'));
      assert.ok(orchard.getObjectByName('orchard-mango-fruit'));assert.equal(orchard.userData.orchardTreeCount,44);
      assert.equal(world.obstacles.filter(o=>o.id==='Mango Orchard').length,44);
      const fort=world.group.getObjectByName('Royal Fort architecture');
      assert.ok(fort?.getObjectByName('royal-fort-masonry'));
      assert.ok(fort?.getObjectByName('royal-fort-paving'));
      assert.equal(world.obstacles.filter(o=>o.id==='Royal Fort').length,29);
      for(const name of ['Eastern Railway Junction','Underground Metro Depot']){
        const hub=world.group.getObjectByName(name+' rail hub');
        assert.ok(hub);
        assert.ok(hub.getObjectByName('rail-corrugated-canopy'));
        assert.ok(hub?.getObjectByName('rail-platform-fallback'));
        assert.ok(hub?.getObjectByName('rail-track-fallback'));
        assert.equal(hub.userData.railTrackModuleCount,12);
        assert.equal(hub.userData.railPlatformModuleCount,10);
        assert.equal(world.obstacles.filter(o=>o.id===name).length,11);
      }
    }
    groups.push(world.group);
  }
  for (const group of groups) {
    group.traverse(part => {
      if (!(part instanceof THREE.Mesh)) return;
      part.geometry.computeBoundingSphere();
      assert.ok(Number.isFinite(part.geometry.boundingSphere?.radius));
    });
  }
  textures.dispose();
});
