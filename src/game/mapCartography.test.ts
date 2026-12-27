import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {IslandChart} from '../components/IslandChart';
import {districts,getLandChart,islandPoint,islandRadius} from './mapCartography';

test('relief and district chart shares actual island coordinates and bounded cached path layers',()=>{
 for(const id of ['suryagarh','ember_coast','emerald_island'] as const){
  const chart=getLandChart(id);
  assert.equal(chart,getLandChart(id));
  assert.equal(chart.layers.length,8);
  assert.ok(chart.layers.filter(x=>x.d).length>=1);
  assert.ok(chart.roads.startsWith('M48.00'));
  assert.deepEqual(islandPoint(id,0,0),{x:48,y:48});
  assert.equal(islandPoint(id,islandRadius(id),0).x,91);
  assert.deepEqual(chart.sites.map(x=>x.name),districts(id).map(x=>x[0]));
  for (const s of chart.sites) assert.ok(s.point.x>=5&&s.point.x<=91&&s.point.y>=5&&s.point.y<=91);
 }
 assert.notDeepEqual(getLandChart('suryagarh').layers,getLandChart('ember_coast').layers);
});
test('expanded chart includes labeled districts and minimap omits small text',()=>{
 const large=renderToStaticMarkup(React.createElement(IslandChart,{id:'suryagarh',expanded:true}));
 const small=renderToStaticMarkup(React.createElement(IslandChart,{id:'suryagarh'}));
 assert.match(large,/>Royal Fort<\/text>/);
 assert.match(large,/>N<\/text>/);
 assert.match(small,/<title>Royal Fort<\/title>/);
 assert.doesNotMatch(small,/>Royal Fort<\/text>/);
 assert.ok((large.match(/<path/g)||[]).length<=11);
});
