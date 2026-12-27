import test from 'node:test';
import assert from 'node:assert/strict';
import {ArenaReconnectPolicy,ARENA_HANDSHAKE_MS} from './networking/reconnect';

test('unavailable arena stops after bounded retry attempts',()=>{
  const policy=new ArenaReconnectPolicy();
  assert.equal(policy.nextDelay(),800);
  assert.equal(policy.nextDelay(),1600);
  assert.equal(policy.nextDelay(),null);
  assert.equal(policy.nextDelay(),null);
  assert.ok(3*ARENA_HANDSHAKE_MS+2400<15000);
});
test('a successful welcome resets reconnect allowance',()=>{
  const policy=new ArenaReconnectPolicy();
  policy.nextDelay();policy.nextDelay();
  policy.welcomed();
  assert.equal(policy.nextDelay(),800);
});
