// Project a reduced-resolution moving reflection into shallow puddles.
function v7Surface(root,mesh,level,harbour) {
 const m=mesh.material
 const u={v7VP:{value:new wc().matrix.clone()},v7Image:{value:null},v7Weight:{value:0},v7Limit:{value:harbour?.31:.48}}
 root.userData.v7Wet={m,u,level,harbour}
 m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,u)
   shader.vertexShader='varying vec3 v7World;\n'+shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\nv7World=(modelMatrix * vec4(transformed,1.0)).xyz;')
   shader.fragmentShader=`
    varying vec3 v7World;
    uniform mat4 v7VP;
    uniform sampler2D v7Image;
    uniform float v7Weight,v7Limit;
    float monHash(vec2 p){
       vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
       a+=dot(a,a.yzx+19.19);
       return fract((a.x+a.y)*a.z);
    }
    float monNoise(vec2 p){
       vec2 i=floor(p);vec2 f=fract(p);f=f*f*(3.-2.*f);
       return mix(mix(monHash(i),monHash(i+vec2(1.,0.)),f.x),mix(monHash(i+vec2(0.,1.)),monHash(i+1.),f.x),f.y);
    }\n`+shader.fragmentShader
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    vec2 monXZ=v7World.xz;
    float monPatch=monNoise(monXZ*.58)*.63+monNoise(monXZ*1.73)*.26+monNoise(monXZ*9.38)*.11;
    float monWet=smoothstep(v7Limit,v7Limit+.22,monPatch)*(1.-smoothstep(.045,.1,abs(v7World.y)));
    diffuseColor.rgb*=mix(vec3(1.15,1.1,1.04),vec3(.45,.54,.64),monWet);
    roughnessFactor=mix(.79,.14,monWet);
   `).replace('#include <opaque_fragment>',`
    if(monWet>.001&&v7Weight>.01){
     vec4 monClip=v7VP*vec4(v7World,1.);
     vec2 monUV=monClip.xy/max(.01,monClip.w)*.5+.5;
     float monEdge=smoothstep(.0,.055,min(min(monUV.x,1.-monUV.x),min(monUV.y,1.-monUV.y)));
     monUV.y+=(monNoise(monXZ*vec2(14.,35.))-.5)*.015;
     vec3 monRef=texture2D(v7Image,clamp(monUV,vec2(.001),vec2(.999))).rgb;
     float monFr=1.-max(0.,dot(normal,normalize(vViewPosition)));
     outgoingLight=mix(outgoingLight,monRef,monEdge*monWet*v7Weight*(.14+.64*monFr*monFr));
    }
    #include <opaque_fragment>
   `)
 }
 m.customProgramCacheKey=()=>'monsoon-7'
}
function v7Weather(g) {
 const wet=g.world?.group?.userData?.v7Wet
 if(!wet)return
 const {m,u,level,harbour}=wet,{scene,camera,renderer}=g
 const quality=g.config?.graphicsPreset
 const canvas=renderer.domElement
 canvas.dataset.surface=harbour?'wet-quay':'damp-stone'
 if(harbour){
  const rig=new x9()
  for(const k of [-1,1]){
   const lamp=new v0(0xffab51,27,9,1.72)
   lamp.position.set(k*10,3.45,k*15);scene.add(lamp)
   rig.box(k*10,3.9,k*15,.76,.12,.22,0xffdc96)
  }
  g.world.group.add(rig.build('Quay lights',new yd({color:0xffd793}),false))
 }
 if(!window.__v7TestMirror&&(g.isSoftwareGl||!['ultra','high'].includes(quality)))return
 const target=new Ss(quality==='ultra'?640:384,quality==='ultra'?360:216)
 const mirror=camera.clone(),fwd=new U(),up=new U(),hide=[],states=[]
 let stamp=-Infinity
 scene.traverse(obj=>{
   if(obj.material===m||obj.name==='Static solar projection'||obj===g.downpour)hide.push(obj)
 })
 m.addEventListener('dispose',()=>{target.dispose();u.v7Image.value=null;g.v7Reflect=null;g.v7ReflectSuspend=null})
 g.v7ReflectSuspend=()=>{u.v7Weight.value=0}
 g.v7Reflect=now=>{
   if(now-stamp<(quality==='ultra'?33:60)||camera.position.y<level+.03)return
   stamp=now
   camera.getWorldDirection(fwd);fwd.y=-fwd.y
   up.set(0,1,0).applyQuaternion(camera.quaternion);up.y=-up.y
   mirror.position.copy(camera.position);mirror.position.y=level*2-camera.position.y
   mirror.up.copy(up);mirror.lookAt(fwd.add(mirror.position))
   mirror.projectionMatrix.copy(camera.projectionMatrix)
   mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse)
   mirror.updateMatrixWorld()
   u.v7VP.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse)
   const previous=renderer.getRenderTarget(),shadow=renderer.shadowMap,needs=shadow.needsUpdate,auto=shadow.autoUpdate
   try{
    hide.forEach((obj,i)=>{states[i]=obj.visible;obj.visible=false})
    shadow.autoUpdate=shadow.needsUpdate=false
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene,mirror)
    u.v7Image.value=target.texture;u.v7Weight.value=harbour?.92:.79
    canvas.dataset.reflection='planar'
   }finally{
    renderer.setRenderTarget(previous)
    hide.forEach((obj,i)=>obj.visible=states[i])
    shadow.needsUpdate=needs;shadow.autoUpdate=auto
   }
 }
}
