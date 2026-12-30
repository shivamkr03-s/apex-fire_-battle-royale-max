// Meridian / Polar Light. World-space structures and specular deck.
function polarDeck(stage){
 const scene=stage.scene, metal=new X({color:0x245273,metalness:.67,roughness:.26,envMapIntensity:1.6})
 const ice=new yd({color:0x89f6ff,toneMapped:false})
 const trim=new yd({color:0xffc56a,toneMapped:false})
 const tiles=48, blocks=new rp(new Y(1,1,1),metal,tiles)
 const lighting=new rp(new Y(1,1,1),ice,tiles)
 const markers=new rp(new Y(1,1,1),trim,tiles/4)
 const pose=new wc()
 for(let i=0;i<tiles;i++){
   const a=i*Math.PI*2/tiles
   function place(mesh,index,r,y,w,h,d){
     pose.position.set(r*Math.sin(a),y,r*Math.cos(a))
     pose.rotation.y=a
     pose.scale.set(w,h,d);pose.updateMatrix()
     mesh.setMatrixAt(index,pose.matrix)
   }
   place(blocks,i,1.495,.012,.182,.011,.242)
   place(lighting,i,1.396,.019,.152,.004,.014)
   if(i%4===0)place(markers,i/4,1.55,.02,.032,.003,.114)
 }
 const center=new J(new um(1.37,1.37,.012,96),new X({
  color:0x3b5260,metalness:.52,roughness:.28,envMapIntensity:1.38,
  normalMap:stage.tex.photo?.tarmac?.normalMap,normalScale:new H(.085,.085)
 }))
 center.position.y=.001;center.receiveShadow=true
 scene.add(center,blocks,lighting,markers)
 duskStage(stage)
 const animateInfinityHangar=infinityHangar(stage)
 stage.glow.color?.setHex(0x60eaff)
 stage.renderer.domElement.dataset.deck='polar'
 return time=>{animateInfinityHangar(time);lighting.rotation.y=.065*time;ice.color.setRGB(.26+.105*Math.sin(time*1.6),.86,1)}
}
