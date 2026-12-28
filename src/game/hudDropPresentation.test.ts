import test from 'node:test';
import assert from 'node:assert/strict';
import {conciseHudBanner} from './hudDropPresentation';

test('BR opening suppresses only instructions repeated by the phase controls',()=>{
 assert.equal(conciseHudBanner('br_ranked','plane','BOARDING FLIGHT · PRESS [SPACE] TO JUMP'),null);
 assert.equal(conciseHudBanner('br_ranked','freefall','FREE-FALL · PRESS [SPACE] TO OPEN PARACHUTE'),null);
 assert.equal(conciseHudBanner('br_casual','parachuting','PARACHUTE DEPLOYED · STEER TO POI'),null);
 assert.equal(conciseHudBanner('br_ranked','active','LANDED · LOOT WEAPONS & GEAR!'),'LANDED');
 for(const warning of ['Recording unavailable in this browser','Backpack full','Already at full health','ROUND VICTORY!']){
  assert.equal(conciseHudBanner('br_ranked','plane',warning),warning);
  assert.equal(conciseHudBanner('br_ranked','active',warning),warning);
 }
 assert.equal(conciseHudBanner('cs_ranked','active','LANDED · LOOT WEAPONS & GEAR!'),'LANDED · LOOT WEAPONS & GEAR!');
 assert.equal(conciseHudBanner('br_ranked','plane',null),null);
});
