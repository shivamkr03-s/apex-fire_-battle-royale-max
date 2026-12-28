import test from 'node:test';import assert from 'node:assert/strict';import React from 'react';import {renderToStaticMarkup} from 'react-dom/server';
import {readBuildIdentity} from './buildIdentity';import {BuildIdentity} from '../components/BuildIdentity';
test('release metadata shows only validated actual source revision and build ID',()=>{
 const sourceCommit='1'.repeat(40),buildId='7'.repeat(16);
 assert.deepEqual(readBuildIdentity({sourceCommit,buildId}),{version:'V4 Visual Preview',sourceCommit,buildId});
 assert.deepEqual(readBuildIdentity({sourceCommit:'<script>',buildId:'unknown'}),{version:'V4 Visual Preview',sourceCommit:null,buildId:null});
 const original=globalThis.window;
 try{
  Object.assign(globalThis,{window:{__apexBuildInfo:{sourceCommit,buildId}}});
  const markup=renderToStaticMarkup(React.createElement(BuildIdentity));assert.match(markup,new RegExp(sourceCommit));assert.match(markup,new RegExp(buildId));assert.match(markup,/github.com\/shivamkr03-s\/apex-fire_-battle-royale-max\/commit\//);
  Object.assign(globalThis,{window:undefined});assert.match(renderToStaticMarkup(React.createElement(BuildIdentity)),/Unstamped development build/);
 }finally{Object.assign(globalThis,{window:original});}
});
