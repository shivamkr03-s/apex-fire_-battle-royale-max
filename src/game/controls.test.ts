import {test} from 'node:test';
import assert from 'node:assert/strict';
import {keyLabel,rebind,actions} from './controls';

test('changing a key swaps conflicts, updates prompts and leaves defaults intact',()=>{
  const initial={};
  const a=rebind(initial,'KeyF','KeyE');
  assert.equal(a.KeyE,'KeyF');
  assert.equal(keyLabel(a,'KeyE'),'F');
  assert.equal(keyLabel(a,'KeyF'),'E');
  assert.deepEqual(initial,{});
  const b=rebind(a,'KeyW','KeyZ');
  assert.equal(b.KeyZ,'KeyW');
  assert.equal(b.KeyW,'KeyZ');
  assert.equal(new Set(Object.keys(actions).map(x=>keyLabel(b,x))).size,Object.keys(actions).length);
  assert.deepEqual(rebind(a,'KeyF','KeyF'),{});
});
