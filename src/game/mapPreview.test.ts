import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {MapViewer,previewPixelRatio} from '../components/MapViewer';
test('map preview renders loading status and caps pixel density in mobile and Ultra presets',()=>{
 const markup=renderToStaticMarkup(React.createElement(MapViewer,{id:'suryagarh',preset:'low',update:()=>{}}));
 assert.match(markup,/Preparing selected 3D map/);assert.match(markup,/role="status"/);assert.match(markup,/2D island chart/);assert.match(markup,/Royal Fort/);
 assert.equal(previewPixelRatio('low',3),1);assert.equal(previewPixelRatio('ultra',3),1.25);assert.equal(previewPixelRatio('high',1),1);assert.equal(previewPixelRatio('medium',NaN),1);
});
