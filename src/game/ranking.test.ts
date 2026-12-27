import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createRankingStore,ratingDelta,rankDivision} from './networking/ranking';
test('online ranked duel results are atomic and idempotent; casual rooms never alter rating',()=>{
 const db=new DatabaseSync(':memory:');const ranks=createRankingStore(db);
 const insert=db.prepare('INSERT INTO players(id,digest,name) VALUES(?,?,?)');insert.run('a','a','Alpha');insert.run('b','b','Beta');
 const result=[{id:'a',won:true,kills:2},{id:'b',won:false,kills:0}];
 assert.equal(ranks.record('casual',false,result),true);assert.equal(ranks.profile('a')?.rating,1000);assert.equal(ranks.profile('a')?.rankedMatches,0);
 assert.equal(ranks.record('ranked',true,result),true);assert.equal(ranks.profile('a')?.rating,1012);assert.equal(ranks.profile('b')?.rating,988);
 assert.equal(ranks.record('ranked',true,result),false);assert.equal(ranks.profile('a')?.matches,2);assert.equal(ranks.profile('b')?.rankedMatches,1);
 assert.equal(ranks.leaders()[0].name,'Alpha');assert.equal(ranks.record('missing',true,[result[0],{id:'c',won:false,kills:0}]),false);assert.equal(ranks.profile('a')?.matches,2);db.close();
});
test('legacy database migration preserves earlier stats and has unrated starting state',()=>{
 const db=new DatabaseSync(':memory:');db.exec('CREATE TABLE players (id TEXT PRIMARY KEY,digest TEXT UNIQUE NOT NULL,name TEXT,wins INTEGER DEFAULT 0,matches INTEGER DEFAULT 0,kills INTEGER DEFAULT 0);INSERT INTO players VALUES(\'x\',\'x\',\'Ranger\',2,3,5)');
 const ranks=createRankingStore(db);assert.deepEqual({...ranks.profile('x')},{rating:1000,rankedMatches:0,wins:2,matches:3,kills:5});db.close();
 assert.equal(rankDivision(1000,0),'Unrated');assert.equal(rankDivision(1000,1),'Gold');assert.ok(ratingDelta(800,1200)>ratingDelta(1200,800));
});
