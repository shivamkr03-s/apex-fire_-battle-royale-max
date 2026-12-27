import type {DatabaseSync} from 'node:sqlite';

export const INITIAL_RATING=1000;
export type RankSummary={rating:number;rankedMatches:number;wins:number;matches:number;kills:number};
export type LeaderboardEntry=RankSummary & {name:string};
export function rankDivision(rating:number,rankedMatches:number):string {
  if(rankedMatches===0)return 'Unrated';
  if(rating>=1600)return 'Vanguard';if(rating>=1400)return 'Diamond';if(rating>=1200)return 'Platinum';
  if(rating>=1000)return 'Gold';if(rating>=800)return 'Silver';return 'Bronze';
}
export function ratingDelta(winnerRating:number,loserRating:number):number {
  const probability=1/(1+10**((loserRating-winnerRating)/400));
  return Math.max(1,Math.min(24,Math.round(24*(1-probability))));
}
export type ResultParticipant={id:string;won:boolean;kills:number};

export function createRankingStore(db:DatabaseSync){
  db.exec('CREATE TABLE IF NOT EXISTS players (id TEXT PRIMARY KEY, digest TEXT UNIQUE NOT NULL, name TEXT, wins INTEGER DEFAULT 0, matches INTEGER DEFAULT 0, kills INTEGER DEFAULT 0)');
  const cols=new Set(db.prepare('PRAGMA table_info(players)').all().map(row=>String(row.name)));
  if(!cols.has('rating'))db.exec('ALTER TABLE players ADD COLUMN rating INTEGER NOT NULL DEFAULT 1000');
  if(!cols.has('ranked_matches'))db.exec('ALTER TABLE players ADD COLUMN ranked_matches INTEGER NOT NULL DEFAULT 0');
  db.exec('CREATE TABLE IF NOT EXISTS match_results (id TEXT PRIMARY KEY, ranked INTEGER NOT NULL, completed_at INTEGER NOT NULL)');
  const readRank=db.prepare('SELECT rating,ranked_matches AS rankedMatches,wins,matches,kills FROM players WHERE id=?');
  const profile=(id:string)=>readRank.get(id) as RankSummary|undefined;
  const leaders=()=>db.prepare('SELECT name,rating,ranked_matches AS rankedMatches,wins,matches,kills FROM players WHERE matches>0 ORDER BY (ranked_matches>0) DESC,rating DESC,ranked_matches DESC,wins DESC,kills DESC,id LIMIT 10').all() as LeaderboardEntry[];
  const insert=db.prepare('INSERT OR IGNORE INTO match_results(id,ranked,completed_at) VALUES(?,?,?)');
  const update=db.prepare('UPDATE players SET wins=wins+?,matches=matches+1,kills=kills+?,rating=rating+?,ranked_matches=ranked_matches+? WHERE id=?');
  function record(matchId:string,ranked:boolean,participants:readonly ResultParticipant[]):boolean {
    if(participants.length<2||new Set(participants.map(p=>p.id)).size!==participants.length)return false;
    const winner=participants.find(p=>p.won),loser=participants.find(p=>!p.won);
    if(!winner||!loser)return false;
    // Only quick 1v1 matchmaking changes rating; private/custom rooms stay casual.
    const rated=ranked&&participants.length===2;
    db.exec('BEGIN IMMEDIATE');
    try{
      const rows=participants.map(p=>profile(p.id));
      if(rows.some(r=>!r)){db.exec('ROLLBACK');return false;}
      if(insert.run(matchId,Number(rated),Date.now()).changes===0){db.exec('ROLLBACK');return false;}
      const wr=profile(winner.id)!.rating,lr=profile(loser.id)!.rating;
      const delta=rated?Math.min(ratingDelta(wr,lr),Math.max(0,lr-100)):0;
      for(const p of participants)update.run(Number(p.won),Math.max(0,Math.trunc(p.kills)||0),p.won?delta:-delta,Number(rated),p.id);
      db.exec('COMMIT');return true;
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  return {profile,leaders,record};
}
