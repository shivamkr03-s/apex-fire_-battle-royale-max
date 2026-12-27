import * as THREE from 'three';
import type {CharacterHero,OutfitBundle} from '../catalog';
import {Surface} from './modeling';

export type FantasyCostume='bushido'|'frost'|'sorcerer'|'sentinel';
export function fantasyCostumeFor(id:string):FantasyCostume|null{
  switch(id){
    case 'golden_oni':return 'bushido';
    case 'frosted_samurai':return 'frost';
    case 'indigo_sorcerer':return 'sorcerer';
    case 'royal_sentinel':return 'sentinel';
    default:return null;
  }
}
interface Palette {cloth:number;lining:number;fold:number;plate:number;edge:number;inlay:number;accent:number;boot:number;}
const palette:Record<FantasyCostume,Palette>={
  bushido:{cloth:0x19232d,lining:0x10161e,fold:0x39414b,plate:0x535054,edge:0xcba24e,inlay:0x9b6034,accent:0xe6ce9b,boot:0x232832},
  frost:{cloth:0x292746,lining:0x16172b,fold:0x463c64,plate:0x9cabbf,edge:0xd3e5e9,inlay:0x3187b0,accent:0xa1d7e2,boot:0x252941},
  sorcerer:{cloth:0x263969,lining:0x121d36,fold:0x385382,plate:0x3c5671,edge:0xb5c5db,inlay:0x487bab,accent:0xd4dff0,boot:0x26324b},
  sentinel:{cloth:0xd3c7ab,lining:0x303641,fold:0xb7a486,plate:0xb17c38,edge:0xe1ba6a,inlay:0x347f90,accent:0xf0dba3,boot:0x574735},
};
const dark=0x24272b;
type HeadBuilder=(head:THREE.Group,hero:CharacterHero,colors:OutfitBundle['colors'],detailed:boolean,moderate?:boolean)=>void;
interface Textures{weave:THREE.Texture;patina:THREE.Texture;}
function joint(parent:THREE.Object3D,name:string,x:number,y:number,z=0){
  const node=new THREE.Group();node.name=name;node.position.set(x,y,z);parent.add(node);return node;
}

function textile(surface:Surface,parent:THREE.Group,detailed:boolean,texture:THREE.Texture){
  const mesh=surface.mesh(parent,0,.79);
  if(detailed){
    mesh.material.map=mesh.material.bumpMap=mesh.material.roughnessMap=texture;
    mesh.material.bumpScale=.0017;
  }
}
function metal(surface:Surface,parent:THREE.Group,detailed:boolean,texture:THREE.Texture){
  const mesh=surface.mesh(parent,.69,.37);
  if(detailed){mesh.material.bumpMap=mesh.material.roughnessMap=texture;mesh.material.bumpScale=.00065;}
}
function bead(surface:Surface,color:number,x:number,y:number,z:number,r=.008){surface.pad(color,x,y,z,r*2,r*2,.008,.785);}

/** Original fantasy costume meshes; use the exact existing pose skeleton.
 * Split tails and skirt panels follow the individual legs. No collision,
 * camera, weapon, inventory or character-control values change.
 */
export function buildFantasyCostume(hips:THREE.Group,hero:CharacterHero,outfit:OutfitBundle,detailed:boolean,textures:Textures,headGear:HeadBuilder){
  const kind=fantasyCostumeFor(outfit.id);
  if(!kind)throw new Error('Not a fantasy costume');
  const p=palette[kind],samurai=kind==='bushido'||kind==='frost',sorcerer=kind==='sorcerer';
  const n=detailed?12:7,trimN=detailed?8:5;
  const cloth=(surface:Surface,parent:THREE.Group)=>textile(surface,parent,detailed,textures.weave);
  const hardware=(surface:Surface,parent:THREE.Group)=>metal(surface,parent,detailed,textures.patina);

  // Original garment base and a sculpted, broad woven waist wrap.
  const waist=new Surface(n),waistTrim=new Surface(trimN);
  waist.profile(p.lining,[[-.105,.143,.102],[-.06,.18,.124],[.018,.184,.12],[.109,.15,.103]],.81);
  waist.profile(p.cloth,[[.035,.169,.119],[.062,.184,.124],[.103,.166,.112]],.81);
  for(let i=0;i<3;i++)waist.profile(i===1?p.fold:p.lining,[[.047+i*.017,.176,.122],[.055+i*.017,.177,.124]],.79);
  if(samurai){
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        waistTrim.pad(p.plate,side*.133,-.03-i*.039,.094-i*.007,.087,.052,.046,-side*.15);
        waistTrim.pad(p.edge,side*.133,-.055-i*.039,.114-i*.007,.075,.009,.009,-side*.15);
      }
    }
    waistTrim.pad(p.edge,0,.072,.129,.066,.037,.019);
    waistTrim.pad(p.inlay,0,.072,.143,.032,.021,.006,.785);
  }else if(sorcerer){
    waistTrim.pad(p.edge,-.087,.064,.129,.041,.043,.015,.785);
    waist.pad(p.fold,.09,.057,.125,.143,.027,.021,.11);
  }else{
    waistTrim.profile(p.edge,[[.037,.175,.125],[.048,.182,.130],[.092,.182,.130],[.101,.172,.122]],.77);
    waistTrim.oval(p.plate,0,.068,.14,.044,.034,.016);
    waistTrim.pad(p.inlay,0,.068,.155,.033,.029,.006,.785);
    for(const side of [-1,1])for(let i=1;i<4;i++)bead(waistTrim,p.inlay,side*i*.034,.07,.133-i*.005,.006);
  }
  cloth(waist,hips);hardware(waistTrim,hips);

  const torso=joint(hips,'torso',0,.08);
  const garment=new Surface(n),torsoTrim=new Surface(trimN);
  // A contoured human silhouette without tactical carrier/pouches/backpack.
  garment.profile(p.cloth,[[0,.154,.108],[.044,.17,.115],[.108,.155,.111],[.176,.172,.121],[.27,.207,.138],[.366,.226,.135],[.425,.218,.114],[.47,.146,.09],[.495,.077,.073]],.83);
  garment.profile(p.lining,[[.455,.085,.081],[.51,.075,.071],[.56,.062,.065]]);
  if(samurai){
    // Dark wrap tunic inset beneath separately shaded horizontal chest lames.
    for(let row=0;row<5;row++){
      const y=.092+row*.047,rx=.174+row*.007,rz=.128+row*.004;
      const shade=new THREE.Color(p.plate).multiplyScalar(row%2?.89:1.06);
      torsoTrim.profile(shade,[[y,rx-.008,rz-.004],[y+.008,rx,rz+.004],[y+.045,rx-.002,rz]],.71);
      torsoTrim.profile(row%2?p.inlay:p.edge,[[y+.003,rx+.001,rz+.005],[y+.009,rx+.001,rz+.007]],.71);
      if(detailed)for(let i=-2;i<=2;i++)bead(torsoTrim,p.edge,i*.048,y+.03,rz+.008-Math.abs(i)*.005,.0048);
    }
    // Two upper crossed cloth lapels; thin contrasting piping.
    for(const side of [-1,1]){
      garment.pad(p.cloth,side*.09,.375,.125,.073,.176,.045,-side*.4);
      torsoTrim.pad(p.edge,side*.07,.376,.154,.011,.147,.011,-side*.4);
      garment.pad(p.fold,side*.076,.343,-.123,.061,.19,.017,side*.22);
    }
    torsoTrim.pad(p.plate,0,.342,-.153,.27,.075,.024);
    torsoTrim.pad(p.edge,0,.354,-.17,.218,.01,.008);
    // Small original circular crest, not a copied trademark.
    torsoTrim.oval(p.edge,0,.353,.16,.036,.037,.013);
    torsoTrim.pad(p.inlay,0,.353,.172,.022,.024,.007,.785);
  }else if(sorcerer){
    garment.profile(p.lining,[[.449,.112,.09],[.518,.104,.084],[.56,.075,.066]],.78);
    garment.pad(p.lining,0,.225,.136,.16,.33,.025);
    for(const side of [-1,1]){
      garment.pad(p.fold,side*.097,.306,.15,.095,.265,.027,side*.33);
      torsoTrim.pad(p.edge,side*.067,.299,.17,.009,.265,.009,side*.33);
      garment.pad(p.lining,side*.148,.17,.095,.059,.204,.045,side*.08);
      torsoTrim.pad(p.inlay,side*.148,.17,.13,.006,.19,.008,side*.08);
      garment.pad(p.fold,side*.106,.31,-.134,.105,.258,.023,side*.11);
      torsoTrim.pad(p.edge,side*.145,.392,-.148,.007,.13,.008,side*.32);
    }
    torsoTrim.oval(p.edge,0,.36,.169,.032,.037,.011);
    torsoTrim.pad(p.inlay,0,.36,.18,.024,.027,.007,.785);
    // Three original slender embroidery marks down the coat opening.
    for(let i=0;i<4;i++){
      const y=.285-i*.046;
      torsoTrim.pad(p.edge,0,y,.15,.014,.017,.008,.785);
      if(detailed)for(const side of [-1,1])torsoTrim.pad(p.inlay,side*.021,y,.15,.023,.005,.007,side*.33);
    }
  }else{
    // Broad ornamental blue/gilded collar over folded desert linen.
    // Articulated-looking gilded collar bands sit outside the visible
    // clavicle silhouette; turquoise tiles and gold edges read at game scale.
    torsoTrim.profile(p.edge,[[.387,.226,.146],[.403,.226,.143],[.431,.204,.118]],.83);
    for(const side of [-1,1])for(let row=0;row<2;row++)for(let i=0;i<3;i++){
      const x=side*(.039+i*.057),y=.335+row*.032+i*.021,z=.145-i*.012;
      torsoTrim.pad(p.edge,x,y,z,.063,.036,.02,side*.32);
      torsoTrim.pad(p.inlay,x,y+.003,z+.014,.043,.019,.007,side*.32);
    }
    garment.pad(p.fold,0,.188,.126,.24,.215,.033);
    garment.pad(p.cloth,0,.188,.15,.17,.205,.013);
    torsoTrim.oval(p.plate,0,.264,.163,.062,.035,.014);
    torsoTrim.oval(p.edge,0,.264,.177,.029,.033,.011);
    torsoTrim.pad(p.inlay,0,.264,.189,.025,.027,.007,.785);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++)torsoTrim.pad(i%2?p.inlay:p.edge,side*(.055+i*.025),.27+i*.017,.157-i*.008,.058,.012,.008,side*.33);
      garment.pad(p.fold,side*.14,.161,.084,.07,.168,.046,-side*.14);
      torsoTrim.pad(p.edge,side*.147,.165,.121,.008,.157,.007,-side*.14);
    }
  }
  cloth(garment,torso);hardware(torsoTrim,torso);
  const neck=joint(torso,'neck',0,.46,.01);
  const head=joint(neck,'head',0,.091,.012);
  // Covered samurai faces use the compact face, while visible fantasy faces
  // use a medium-density high preset for natural feature contours.
  headGear(head,hero,outfit.colors,detailed&&!samurai,true);
  const crown=new Surface(trimN),headCloth=new Surface(n);
  if(samurai){
    // Distinct overlapping rear helmet skirt and hammered rim.
    for(const side of [-1,1])for(let i=0;i<3;i++){
      crown.pad(p.plate,side*(.11+i*.012),.044-i*.024,-.037,.038,.037,.15,-side*.13);
      crown.pad(p.edge,side*(.132+i*.009),.032-i*.024,-.039,.007,.008,.136,-side*.13);
    }
    crown.profile(p.edge,[[.174,.087,.10,-.007],[.185,.071,.085,-.008],[.195,.045,.053,-.009]],.8);
    crown.pad(p.edge,0,.155,.12,.021,.056,.013);
    crown.pad(p.inlay,0,.181,.119,.021,.024,.011,.785);
  }else if(sorcerer){
    // Split silver decorative clasp alongside the original jaw mask.
    for(const side of [-1,1]){
      crown.pad(p.edge,side*.076,.003,.11,.021,.034,.011,-side*.21);
      crown.pad(p.inlay,side*.086,.028,.084,.01,.017,.008);
    }
  }else{
    // Original draped linen cap conceals the otherwise exposed hair crown.
    headCloth.profile(p.cloth,[[.112,.094,.105,-.021],[.143,.109,.112,-.018],[.182,.102,.106,-.023],[.21,.069,.076,-.018],[.233,.016,.022,-.013]],.83);
    crown.profile(p.edge,[[.12,.109,.117],[.137,.113,.12],[.176,.111,.117]],.78);
    crown.pad(p.plate,0,.18,.101,.057,.098,.026);
    crown.pad(p.edge,0,.203,.108,.029,.064,.022);
    crown.pad(p.inlay,0,.202,.123,.025,.046,.009);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        headCloth.pad(p.cloth,side*(.099+i*.007),.035-i*.033,-.047,.03,.05,.132,-side*.15);
        crown.pad(i%2?p.inlay:p.edge,side*(.118+i*.008),.034-i*.033,-.046,.008,.013,.126,-side*.15);
      }
      crown.pad(p.inlay,side*.066,.153,.097,.033,.035,.011,-side*.15);
    }
    cloth(headCloth,head);
  }
  hardware(crown,head);

  for(const side of [-1,1]){
    const name=side===1?'left':'right';
    const arm=joint(torso,name+'Arm',side*.228,.4);
    const forearm=joint(arm,name+'Forearm',0,-.307);
    const sleeve=new Surface(n),pauldron=new Surface(trimN);
    sleeve.profile(p.cloth,[[-.34,.044,.043],[-.301,.062,.063],[-.23,.076,.076],[-.17,.08,.082],[-.11,.075,.077],[-.035,.087,.091],[.035,.067,.07],[.073,.018,.024]]);
    if(samurai){
      for(let i=0;i<3;i++){
        pauldron.pad(p.plate,side*(.064+i*.01),-.025-i*.045,0,.082,.068,.18,-side*.12);
        pauldron.pad(p.edge,side*(.105+i*.01),-.043-i*.045,.002,.008,.01,.169,-side*.12);
        if(detailed)for(let j=-1;j<=1;j++)bead(pauldron,p.inlay,side*(.103+i*.01),-.016-i*.045,j*.045,.005);
      }
    }else if(sorcerer){
      sleeve.pad(p.fold,side*.054,-.046,-.008,.089,.139,.158,-side*.21);
      if(side===1){
        sleeve.pad(p.cloth,side*.054,-.112,-.049,.089,.164,.128,-side*.13);
        pauldron.pad(p.inlay,side*.099,-.15,-.062,.008,.089,.093,-side*.13);
      }
      pauldron.pad(p.edge,side*.101,-.059,-.009,.009,.107,.141,-side*.21);
      pauldron.pad(p.inlay,side*.086,-.133,.023,.008,.026,.048);
    }else{
      for(let i=0;i<2;i++){
        pauldron.pad(i===0?p.edge:p.plate,side*.064,-.012-i*.062,0,.076,.067,.168,-side*.16);
        pauldron.pad(p.inlay,side*.101,-.035-i*.062,0,.007,.011,.144,-side*.16);
      }
    }
    cloth(sleeve,arm);hardware(pauldron,arm);
    const cuff=new Surface(n),brace=new Surface(trimN);
    cuff.profile(p.lining,[[-.274,.04,.043],[-.224,.045,.05],[-.165,.052,.057],[-.094,.063,.067],[-.039,.066,.068],[.017,.061,.062],[.04,.03,.034]]);
    if(samurai||!sorcerer){
      brace.pad(p.plate,side*.044,-.148,.014,.035,.173,.096);
      brace.pad(p.edge,side*.063,-.147,.018,.009,.149,.083);
      for(let k=0;k<3;k++)brace.pad(k%2?p.inlay:p.edge,side*.065,-.1-k*.044,.021,.008,.008,.074);
    }else{
      // Coat sleeve continues into a narrow silver-piped cuff.
      brace.profile(p.edge,[[-.24,.049,.055],[-.229,.052,.058],[-.215,.05,.055]]);
      brace.pad(p.inlay,side*.051,-.155,.014,.008,.092,.029);
    }
    cloth(cuff,forearm);hardware(brace,forearm);
    const hand=joint(forearm,name+'Hand',0,-.254);
    const palm=new Surface(8);
    palm.oval(dark,0,-.04,0,.043,.055,.029);
    palm.oval(p.fold,-side*.036,-.047,.022,.016,.039,.017,side*.52);
    palm.mesh(hand);
    for(let i=0;i<4;i++){
      const finger=joint(hand,name+'Grip'+i,side*(i-1.5)*.019,-.072,.004);
      const f=new Surface(5);
      f.oval(p.lining,0,-.015,.009,.01,.023-i*.001,.012);
      f.mesh(finger);
    }

    // Split garment panels follow individual hip/thigh motion.
    const leg=joint(hips,name+'Leg',side*.098,-.033);
    const shin=joint(leg,name+'Shin',0,-.415);
    const thigh=new Surface(n),legTrim=new Surface(trimN);
    thigh.profile(p.lining,[[-.455,.054,.057],[-.404,.073,.08],[-.346,.083,.09],[-.271,.092,.102],[-.194,.096,.106],[-.095,.103,.116],[0,.098,.113],[.043,.076,.083]],.88);
    if(samurai){
      thigh.profile(p.cloth,[[-.307,.096,.104],[-.19,.122,.123],[-.062,.123,.132],[.026,.1,.111]],.72);
      for(let i=0;i<3;i++)thigh.pad(p.fold,side*(.03+i*.027),-.138,.109-i*.007,.012,.29,.012,-side*.09);
      for(let i=0;i<3;i++){
        legTrim.pad(p.plate,side*.106,-.055-i*.052,.027,.053,.057,.156,-side*.1);
        legTrim.pad(p.edge,side*.133,-.073-i*.052,.027,.008,.01,.149,-side*.1);
      }
    }else if(sorcerer){
      // Long indigo split coat-tail along outer/back thigh.
      thigh.profile(p.cloth,[[-.351,.078,.092,-.041,side*.038],[-.218,.107,.124,-.025,side*.028],[-.052,.117,.128,-.015,side*.013],[.033,.098,.114]],.76);
      thigh.pad(p.fold,side*.096,-.17,-.078,.045,.321,.13,side*.085);
      legTrim.pad(p.edge,side*.122,-.17,-.068,.008,.296,.09,side*.085);
      legTrim.pad(p.inlay,side*.112,-.307,-.064,.009,.02,.101);
    }else{
      thigh.profile(p.cloth,[[-.265,.10,.11,.017],[-.146,.121,.126,.014],[-.015,.115,.122],[.039,.095,.109]],.7);
      for(let i=0;i<4;i++)thigh.pad(p.fold,side*(.024+i*.026),-.111,.112-i*.008,.013,.249,.012,-side*.11);
      legTrim.pad(p.edge,side*.102,-.167,.105,.018,.17,.018,-side*.13);
      legTrim.pad(p.inlay,side*.107,-.23,.118,.015,.027,.01,-side*.13);
    }
    cloth(thigh,leg);hardware(legTrim,leg);
    const calf=new Surface(n),greave=new Surface(trimN);
    calf.profile(p.lining,[[-.344,.05,.05],[-.29,.071,.069],[-.24,.072,.075],[-.184,.077,.08],[-.115,.082,.09,-.013],[-.045,.076,.083],[.022,.073,.077],[.045,.055,.055]]);
    if(samurai||!sorcerer){
      greave.pad(p.plate,0,-.071,.074,.124,.168,.057);
      greave.pad(p.edge,0,-.071,.106,.015,.156,.012);
      for(let i=0;i<3;i++)greave.pad(i%2?p.inlay:p.edge,0,-.024-i*.046,.109,.09,.01,.012);
    }else{
      greave.pad(p.edge,side*.062,-.116,.053,.01,.166,.036,-side*.05);
    }
    cloth(calf,shin);hardware(greave,shin);
    const ankle=joint(shin,name+'Ankle',0,-.345);
    const shoe=new Surface(n);
    shoe.profile(p.boot,[[-.438,.076,.142,.053],[-.4,.078,.142,.053],[-.368,.073,.13,.046],[-.316,.063,.076],[-.235,.071,.075]],.66);
    shoe.pad(dark,0,-.43,.056,.163,.046,.3);
    shoe.pad(p.edge,0,-.275,.026,.116,.02,.114);
    shoe.mesh(ankle).position.y=.345;
  }
}
