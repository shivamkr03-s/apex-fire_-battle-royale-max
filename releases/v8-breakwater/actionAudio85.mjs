// Original arcade action SFX; no recordings or real weapon acoustics.
// Short, textured non-musical impact + diffuse ambience, intended for game speakers.
const impactPalettes85={
 rifle:[.31,.77,.95],marksman:[.36,.83,.83],smg:[.24,.63,1.08],
 shotgun:[.41,.94,.76],sniper:[.46,.98,.73],pistol:[.26,.65,1.03],
 melee:[.22,.30,.48]
}
export function arcadeActionCue85(kind,rate,variant=0){
 const sr=Number.isFinite(rate)?Math.max(8000,Math.min(192000,Math.round(rate))):48000
 const v=Number.isFinite(variant)?((Math.trunc(variant)%5)+5)%5:0
 const p=impactPalettes85[kind]??impactPalettes85.rifle
 const [duration,weight,edge]=p
 const samples=new Float32Array(Math.ceil(sr*duration))
 let seed=(0x8136dc41^(v+1)*0x1735^(Object.keys(impactPalettes85).indexOf(kind)+2)*0x8421)>>>0
 let low=0,mid=0,prev=0,tail=0,peak=0
 const rand=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return(seed>>>0)/2147483648-1}
 const coef=f=>1-Math.exp(-2*Math.PI*Math.min(sr*.42,f)/sr)
 const a=coef(280),b=coef(2000*edge),c=coef(1150)
 const delay1=Math.round(sr*(.044+v*.0037)),delay2=Math.round(sr*(.097+v*.005))
 for(let i=0;i<samples.length;i++){
   const t=i/sr,n=rand()
   low+=a*(n-low);mid+=b*(n-mid);tail+=c*(n-tail)
   const click=(n-prev)*Math.exp(-t/.0048)*edge*.18
   prev=n
   const texture=(mid-low*.65)*Math.exp(-t/.029)*.72
   const thud=low*Math.exp(-t/(.058*weight+.015))*.92*weight
   const after=tail*Math.exp(-t/.105)*.10
   const grit=(n-mid)*Math.exp(-Math.abs(t-(.035+v*.002))/.011)*.036
   const reflections=(i>=delay1?samples[i-delay1]*.085:0)+(i>=delay2?samples[i-delay2]*.037:0)
   const attack=Math.min(1,t/.0012),fade=Math.min(1,Math.max(0,(duration-t)/.032))
   const raw=kind==='melee'?(texture+thud+after)*Math.sin(Math.PI*Math.min(1,t/.19)):(click+texture+thud+after+grit)*attack
   samples[i]=Math.tanh((raw+reflections)*1.3)*fade
   peak=Math.max(peak,Math.abs(samples[i]))
 }
 const norm=(kind==='melee'?.48:.80)/Math.max(.025,peak)
 for(let i=0;i<samples.length;i++)samples[i]*=norm
 samples[0]=samples[samples.length-1]=0
 return samples
}
