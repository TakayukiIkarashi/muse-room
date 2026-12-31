// The animated 3D room: the resident, the puppy and the task behaviour.
// pollState reads this Space's server state (get_state action) every
// second and feeds museFeed(on, last, now) with the task signals.
export function startRoom(pollState){
'use strict';
var errorOverlay=document.getElementById('errorOverlay');
var errorMessage=document.getElementById('errorMessage');
function showError(m){errorMessage.textContent=String(m||'不明なエラーが発生しました。');errorOverlay.classList.add('show');}
window.addEventListener('error',function(e){showError(e.message);});
if(!window.THREE){showError('Three.jsを読み込めませんでした。');return;}
if(window.CanvasRenderingContext2D&&!CanvasRenderingContext2D.prototype.roundRect){
  CanvasRenderingContext2D.prototype.roundRect=function(x,y,w,h,r){r=Math.min(r||0,w/2,h/2);this.moveTo(x+r,y);this.lineTo(x+w-r,y);this.quadraticCurveTo(x+w,y,x+w,y+r);this.lineTo(x+w,y+h-r);this.quadraticCurveTo(x+w,y+h,x+w-r,y+h);this.lineTo(x+r,y+h);this.quadraticCurveTo(x,y+h,x,y+h-r);this.lineTo(x,y+r);this.quadraticCurveTo(x,y,x+r,y);this.closePath();return this;};
}
var reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function lerp(a,b,t){return a+(b-a)*t;}
function smoothstep(a,b,x){var t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
function easeInOut(t){return t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;}
function rand(a,b){return a+Math.random()*(b-a);}
function pad(n){return String(n).padStart(2,'0');}
function angleLerp(a,b,t){var d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return a+d*t;}
function angleDiff(a,b){var d=(b-a)%(Math.PI*2);if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;return d;}
function turnToward(a,b,maxStep){return a+clamp(angleDiff(a,b),-maxStep,maxStep);}

/* ---------- ground heights (floor top .06, rug top .1075) ---------- */
var FLOOR_TOP=.06,RUG_BOX={x1:-2.35,x2:.05,z1:.075,z2:3.725},RUG_LIFT=.0475;
function rugBlend(x,z){
  if(curF!==1)return 0; /* the rug is on the second floor only */
  var e=Math.min(x-RUG_BOX.x1,RUG_BOX.x2-x,z-RUG_BOX.z1,RUG_BOX.z2-z);
  return smoothstep(-.1,.1,e);
}
function rugLift(x,z){return RUG_LIFT*rugBlend(x,z);}
function standY(x,z){return .565+rugLift(x,z);}
function ballRest(x,z){return .125+FLOOR_TOP+rugLift(x,z);}
/* office chair swivel: home = facing the desk */
var CHAIR_HOME=Math.PI/2,chairAngle=CHAIR_HOME;
function setChair(a){chairAngle=a;chair.rotation.y=a;}
function chairAway(){return Math.abs(chairAngle-CHAIR_HOME)>.05;}

/* ---------- time state ---------- */
var clockEl=document.getElementById('clock');
var dateLine=document.getElementById('dateLine');
var phaseLine=document.getElementById('phaseLine');
var syncLabel=document.getElementById('syncLabel');
var statusDot=document.getElementById('statusDot');
var actionTitle=document.getElementById('actionTitle');
var actionText=document.getElementById('actionText');
var museLabel=document.getElementById('museLabel'),museSignal=document.getElementById('museSignal');
var logList=document.getElementById('logList');
var timeSlider=document.getElementById('timeSlider');
var nowButton=document.getElementById('nowButton');
var previewLabel=document.getElementById('previewLabel');

var timeState={preview:false,previewHour:12};
/* Fixed sky condition for the room's lighting: 'clear', 'cloudy', 'rain' or 'snow'. */
var WEATHER={condition:'cloudy'};
function realNow(){return new Date();}
function displayHour(){
  if(timeState.preview)return timeState.previewHour;
  var n=realNow();return n.getHours()+n.getMinutes()/60+n.getSeconds()/3600;
}
function skyLabel(h){
  if(h<4.5)return'星空の夜';
  if(h<6)return'夜明け前';
  if(h<8)return'朝の光';
  if(h<11)return'青空の朝';
  if(h<15)return'昼の青空';
  if(h<17)return'午後の日差し';
  if(h<18.6)return'夕焼け';
  if(h<20)return'夕暮れ';
  if(h<23)return'夜の明かり';
  return'星空の夜';
}
function phaseLabel(h){
  if(h<5)return'深夜';if(h<7)return'明け方';if(h<11)return'朝';if(h<15)return'昼';
  if(h<17.5)return'午後';if(h<19.5)return'夕方';if(h<23)return'夜';return'深夜';
}
var lastClockText='';
function updateClockUI(){
  var n=realNow();
  var h,m,s;
  if(timeState.preview){
    var total=Math.floor(timeState.previewHour*3600);
    h=Math.floor(total/3600)%24;m=Math.floor(total/60)%60;s=total%60;
  }else{h=n.getHours();m=n.getMinutes();s=n.getSeconds();}
  var text=pad(h)+':'+pad(m)+':'+pad(s)+(timeState.preview?'P':'');
  if(text!==lastClockText){
    lastClockText=text;
    clockEl.innerHTML=pad(h)+':'+pad(m)+'<span class="sec">:'+pad(s)+'</span>';
    var youbi='日月火水木金土'[n.getDay()];
    dateLine.textContent=(n.getMonth()+1)+'月'+n.getDate()+'日（'+youbi+'）';
    phaseLine.textContent=phaseLabel(displayHour());
    var dh=displayHour();
    document.body.classList.toggle('night-ui',dh>=19.3||dh<5.4);
    if(timeState.preview)previewLabel.textContent=pad(h)+':'+pad(m)+' プレビュー中';
  }
}
/* top-panel status: real-time/preview plus whether the Muse task
   signal is linked, so linkage is visible without opening panels */
function syncLabelUI(){
  var m=(typeof muse!=='undefined'&&muse)?muse:null;
  var link=!m||!m.ok?'Museと未接続':m.on?'Museのタスク中':'Museと連動中';
  var x=(timeState.preview?'時刻プレビュー中':'実時間')+'・'+link;
  if(syncLabel.textContent!==x)syncLabel.textContent=x;
  statusDot.classList.toggle('off',!m||!m.ok);
}
function setPreview(hour){
  timeState.preview=true;timeState.previewHour=((hour%24)+24)%24;
  syncLabelUI();
  statusDot.classList.add('preview');nowButton.disabled=false;
  lastClockText='';updateClockUI();checkSleepMismatch(true);
}
function setRealTime(){
  timeState.preview=false;
  syncLabelUI();
  statusDot.classList.remove('preview');nowButton.disabled=true;
  previewLabel.textContent='実時間';
  lastClockText='';updateClockUI();checkSleepMismatch(true);
  addLog('実時間に戻りました');
}
timeSlider.addEventListener('input',function(){setPreview(parseFloat(timeSlider.value));});
nowButton.addEventListener('click',setRealTime);

function addLog(text){
  var n=realNow();
  var li=document.createElement('li');
  var time=document.createElement('time');time.textContent=pad(n.getHours())+':'+pad(n.getMinutes());
  var span=document.createElement('span');span.textContent=text;
  li.appendChild(time);li.appendChild(span);
  logList.appendChild(li);
  while(logList.children.length>40)logList.removeChild(logList.firstChild);
  logList.scrollTop=logList.scrollHeight;
}

/* ---------- renderer / scene ---------- */
var canvas=document.getElementById('scene');
var renderer;
try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true});}
catch(e){showError(e.message||e);return;}
renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate=false;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.0;

var scene=new THREE.Scene();
scene.background=new THREE.Color(0xe8dcc4);
scene.fog=new THREE.Fog(0xe8dcc4,26,48);
var camera=new THREE.PerspectiveCamera(39,1,.1,90);
/* Framing: the default view is deliberately close so the room fills the
   screen and the resident/puppy stay recognisable, especially in portrait
   (where fitting the whole room width would make everything tiny).
   Portrait crops the room's sides on purpose; pan/zoom reaches the rest,
   and zooming out still shows the whole room. */
function defaultCameraPosition(){
  return window.innerWidth<window.innerHeight?new THREE.Vector3(3.9,5.2,9.0):new THREE.Vector3(6.0,4.7,7.5);
}
function defaultCameraTarget(){
  return window.innerWidth<window.innerHeight?new THREE.Vector3(-1.25,0.8,-0.35):new THREE.Vector3(-0.3,1.05,-0.2);
}
camera.position.copy(defaultCameraPosition());
var introFrom=null;
if(!reducedMotion){
  introFrom=defaultCameraPosition().multiplyScalar(1.28);introFrom.y+=1.6;
  camera.position.copy(introFrom);
}
var controls=null;
if(THREE.OrbitControls){
  controls=new THREE.OrbitControls(camera,renderer.domElement);
  controls.target.copy(defaultCameraTarget());
  controls.enableDamping=true;controls.dampingFactor=.045;
  controls.rotateSpeed=.55;controls.zoomSpeed=.65;
  controls.enablePan=true;controls.panSpeed=.7;
  controls.screenSpacePanning=false;
  controls.minDistance=2.6;controls.maxDistance=22;
  controls.minPolarAngle=.15;controls.maxPolarAngle=1.48;
  /* 360° rotation allowed: no azimuth limits */
  controls.update();
}else{var dct=defaultCameraTarget();camera.lookAt(dct.x,dct.y,dct.z);}

var hemi=new THREE.HemisphereLight(0xfff2dc,0xa98a68,.85);scene.add(hemi);
var sun=new THREE.DirectionalLight(0xfff0d0,1.8);
sun.position.set(-2,8,3);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);
sun.shadow.camera.left=-9.5;sun.shadow.camera.right=9.5;sun.shadow.camera.top=9.5;sun.shadow.camera.bottom=-9.5;
sun.shadow.camera.near=1;sun.shadow.camera.far=30;sun.shadow.bias=-.0003;
scene.add(sun);
var fill=new THREE.DirectionalLight(0xffe8cc,.3);fill.position.set(7,5,8);scene.add(fill);
/* lamps added for the other floors (they stay in the scene; a hidden floor only takes their power) */
var pendantLight=new THREE.PointLight(0xffd29a,0,6,1.7);pendantLight.position.set(1.2,-4.8+2.5,1.75);scene.add(pendantLight);
var bedLights=[[-4.45,1.3,-.1],[-4.55,1.6,2.45]].map(function(p){
  var l=new THREE.PointLight(0xffc27d,0,4,1.8);l.position.set(p[0],4.8+p[1],p[2]);scene.add(l);return l;
});
var pendantShadeMat=new THREE.MeshStandardMaterial({color:0xe7a866,emissive:0xffa94d,emissiveIntensity:.2,roughness:.8,side:THREE.DoubleSide});
var lampLight=new THREE.PointLight(0xffc27d,0,8,1.7);lampLight.position.set(4.15,1.88,0.35);scene.add(lampLight);
var deskLight=new THREE.PointLight(0xffe0b0,0,4.5,1.8);deskLight.position.set(-4.57,1.79,-2.12);scene.add(deskLight);

/* ---------- helpers ---------- */
function canvasTexture(w,h,draw,rx,ry){
  var c=document.createElement('canvas');c.width=w;c.height=h;
  var ctx=c.getContext('2d');if(draw)draw(ctx,w,h);
  var tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  if(rx||ry){tex.wrapS=THREE.RepeatWrapping;tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(rx||1,ry||1);}
  return{canvas:c,ctx:ctx,texture:tex};
}
function mat(color,rough,metal,extra){
  var p={color:color,roughness:rough==null?.85:rough,metalness:metal||0};
  if(extra)Object.assign(p,extra);
  return new THREE.MeshStandardMaterial(p);
}
function addMesh(parent,geo,m,x,y,z,opt){
  var mesh=new THREE.Mesh(geo,m);mesh.position.set(x||0,y||0,z||0);
  if(opt){if(opt.rotation)mesh.rotation.set(opt.rotation[0],opt.rotation[1],opt.rotation[2]);
    if(opt.scale)mesh.scale.set(opt.scale[0],opt.scale[1],opt.scale[2]);}
  mesh.castShadow=!opt||opt.cast!==false;
  mesh.receiveShadow=!opt||opt.receive!==false;
  parent.add(mesh);return mesh;
}
function box(parent,w,h,d,x,y,z,m,opt){
  var geo=(opt&&opt.rounded&&THREE.RoundedBoxGeometry)?new THREE.RoundedBoxGeometry(w,h,d,3,opt.radius||.04):new THREE.BoxGeometry(w,h,d);
  return addMesh(parent,geo,m,x,y,z,opt);
}
function cyl(parent,rt,rb,h,x,y,z,m,opt){
  return addMesh(parent,new THREE.CylinderGeometry(rt,rb,h,(opt&&opt.segments)||20),m,x,y,z,opt);
}
function sph(parent,r,x,y,z,m,opt){
  return addMesh(parent,new THREE.SphereGeometry(r,24,18),m,x,y,z,opt);
}
function capsule(parent,r,len,x,y,z,m,opt){
  var geo=THREE.CapsuleGeometry?new THREE.CapsuleGeometry(r,len,6,14):new THREE.CylinderGeometry(r,r,len+r*2,16);
  return addMesh(parent,geo,m,x,y,z,opt);
}

/* palette: white / grey base like the reference */
var P={
  wall:mat(0xf0e4cc,.95), wallSide:mat(0xe7d8bc,.95), trim:mat(0xf7efdd,.7),
  grey:mat(0xcbb99c,.9), greyDark:mat(0x8a7458,.9), fabric:mat(0x7d8f6d,.97),
  fabricDark:mat(0x6d7f5e,.97), wood:mat(0xa97a4e,.8), woodDark:mat(0x7a5636,.82),
  white:mat(0xfffaf0,.75), black:mat(0x4a3a2e,.55,.1), metal:mat(0xb8a88e,.35,.7),
  accent:mat(0xc96f3f,.85), sage:mat(0x93a37e,.92), plant:mat(0x4f7350,.92),
  plantLight:mat(0x7fa05e,.92), terra:mat(0xb06a44,.9), navy:mat(0x54453a,.88)
};

/* three floors of the same size; the second floor stays at y=0 */
var FLOOR_H=4.8,FY=[-4.8,0,4.8];
var curF=1,resFloor=1; /* floor whose grid and colliders are loaded / floor Jolly is on */
var floorG=[0,1,2].map(function(f){var g=new THREE.Group();g.position.y=FY[f];scene.add(g);return g;});
var room=floorG[1];
/* the spiral stair: centre, outer radius, pole radius, radius of the walking line */
var STAIR={x:-.75,z:-2.35,R:1.15,pole:.07,walk:.74};
var ground=addMesh(scene,new THREE.CircleGeometry(19,48),mat(0xd8c6a4,1),0,-4.8-.46,0,{rotation:[-Math.PI/2,0,0],cast:false,receive:false});

/* floor: pale wood */
var floorTex=canvasTexture(512,512,function(ctx,w,h){
  ctx.fillStyle='#d9b98c';ctx.fillRect(0,0,w,h);
  for(var y=0;y<h;y+=64){
    ctx.fillStyle=['#dfc096','#d3ae7e','#e6c9a2','#cda87a'][(y/64)%4];
    ctx.fillRect(0,y,w,61);
    ctx.strokeStyle='rgba(122,86,52,.2)';ctx.lineWidth=1;
    for(var i=0;i<7;i++){var yy=y+9+i*8+Math.sin(i*2.3+y)*2;
      ctx.beginPath();ctx.moveTo(0,yy);ctx.bezierCurveTo(140,yy+3,350,yy-3,w,yy+2);ctx.stroke();}
    ctx.fillStyle='rgba(110,78,46,.4)';ctx.fillRect(((y/64)%2)*230+90,y,3,61);
  }
},2.4,1.8);
/* upper floors: a slab with the stair well cut out (shape X = x, Y = -z) */
function holedShape(w,d){
  var s=new THREE.Shape();
  s.moveTo(-w/2,-d/2);s.lineTo(w/2,-d/2);s.lineTo(w/2,d/2);s.lineTo(-w/2,d/2);s.lineTo(-w/2,-d/2);
  var h=new THREE.Path();h.moveTo(STAIR.x,-STAIR.z);
  for(var i=0;i<=24;i++){var a=(195+121*i/24)*Math.PI/180;h.lineTo(STAIR.x+STAIR.R*Math.sin(a),-(STAIR.z+STAIR.R*Math.cos(a)));}
  h.lineTo(STAIR.x,-STAIR.z);s.holes.push(h);
  return s;
}
var slabOuter=new THREE.ExtrudeGeometry(holedShape(10.6,7.9),{depth:.4,bevelEnabled:false}),
    slabInner=new THREE.ExtrudeGeometry(holedShape(10,7.3),{depth:.12,bevelEnabled:false});
var slabSideMat=mat(0xc9ae86,.92);
function upperFloor(f,tint){
  var tex=floorTex.texture.clone();tex.repeat.set(.24,.247);tex.offset.set(1.2,.9);tex.needsUpdate=true;
  addMesh(floorG[f],slabOuter,slabSideMat,0,-.42,0,{rotation:[-Math.PI/2,0,0],cast:false});
  addMesh(floorG[f],slabInner,new THREE.MeshStandardMaterial({map:tex,color:tint,roughness:.8}),0,-.06,0,{rotation:[-Math.PI/2,0,0],cast:false});
}
upperFloor(1,0xffffff);
upperFloor(2,0xd9bfb4);
/* ground floor: pale kitchen tiles */
var tileTex=canvasTexture(512,512,function(ctx,w,h){
  ctx.fillStyle='#cbb9a0';ctx.fillRect(0,0,w,h);
  var cols=['#f3ead9','#ece0ca','#f6efe2','#e8d9c0'];
  for(var y=0;y<8;y++)for(var x=0;x<8;x++){
    ctx.fillStyle=cols[(x*3+y*5)%4];ctx.fillRect(x*64+2,y*64+2,60,60);
    if((x+y)%2===0){ctx.fillStyle='rgba(176,106,68,.12)';ctx.fillRect(x*64+2,y*64+2,60,60);}
  }
},2,1.5);
box(floorG[0],10.6,.4,7.9,0,-.22,0,slabSideMat,{rounded:true,radius:.1});
box(floorG[0],10,.12,7.3,0,.0,0,new THREE.MeshStandardMaterial({map:tileTex.texture,roughness:.55}),{rounded:true,radius:.04});

/* walls (back + left) of every floor, window hole faked by frame over sky plane */
floorG.forEach(function(g){
  box(g,10,4.4,.18,0,2.2,-3.65,P.wall,{cast:false});
  box(g,.18,4.4,7.3,-5.0,2.2,0,P.wallSide,{cast:false});
  box(g,10,.16,.07,0,.1,-3.53,P.trim,{cast:false});
  box(g,.07,.16,7.3,-4.88,.1,0,P.trim,{cast:false});
});

/* lamp over the dining table */
(function(){
  var g=floorG[0];
  cyl(g,.008,.008,1.55,1.2,3.6,1.75,mat(0x2e2a27,.6),{segments:8,cast:false});
  cyl(g,.09,.3,.24,1.2,2.72,1.75,pendantShadeMat,{cast:false});
  sph(g,.07,1.2,2.62,1.75,pendantShadeMat,{cast:false});
})();

/* ---------- spiral stair (ground to second floor, second to third) ---------- */
function stairXZ(r,deg){var a=deg*Math.PI/180;return[STAIR.x+r*Math.sin(a),STAIR.z+r*Math.cos(a)];}
var treadGeo=(function(){
  var s=new THREE.Shape(),i,a,n=6;
  function p(r,d){a=d*Math.PI/180;return[r*Math.sin(a),-r*Math.cos(a)];}
  var q=p(STAIR.pole,0);s.moveTo(q[0],q[1]);
  for(i=0;i<=n;i++){q=p(STAIR.R,15.8*i/n);s.lineTo(q[0],q[1]);}
  for(i=n;i>=0;i--){q=p(STAIR.pole,15.8*i/n);s.lineTo(q[0],q[1]);}
  return new THREE.ExtrudeGeometry(s,{depth:.05,bevelEnabled:false});
})();
var treadMat=mat(0xb98a5c,.75),railMat=mat(0x6e5138,.7),poleMat=mat(0x8a7458,.45,.5);
function tube(parent,pts,r,m){
  return addMesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),pts.length*3,r,8,false),m,0,0,0);
}
function makeStairs(f){
  var g=floorG[f],i,rail=[];
  cyl(g,STAIR.pole,STAIR.pole,5.56,STAIR.x,2.84,STAIR.z,poleMat);
  sph(g,.1,STAIR.x,5.66,STAIR.z,railMat);
  for(i=0;i<20;i++){
    var top=.06+.24*(i+1),t=addMesh(g,treadGeo,treadMat,STAIR.x,top-.05,STAIR.z);
    t.rotation.order='YXZ';t.rotation.set(-Math.PI/2,i*15.8*Math.PI/180,0);
    var q=stairXZ(1.12,(i+.5)*15.8);
    cyl(g,.014,.014,.62,q[0],top+.31,q[1],poleMat,{segments:8});
  }
  for(i=0;i<=20;i++){var q2=stairXZ(1.12,i*15.8);rail.push(new THREE.Vector3(q2[0],.06+.24*(i+.5)+.62,q2[1]));}
  tube(g,rail,.028,railMat);
}
makeStairs(0);makeStairs(1);
/* fence round the well: along the arc and along the 195 degree side; the 316 degree side stays open */
function makeFence(f){
  var g=floorG[f],pts=[],i,q;
  for(i=0;i<=8;i++){
    q=stairXZ(STAIR.R,195+121*i/8);pts.push(new THREE.Vector3(q[0],.66,q[1]));
    cyl(g,.018,.018,.6,q[0],.36,q[1],poleMat,{segments:8});
  }
  tube(g,pts,.026,railMat);
  var side=[];
  for(i=0;i<=4;i++){
    q=stairXZ(STAIR.R*i/4,195);side.push(new THREE.Vector3(q[0],.66,q[1]));
    cyl(g,.018,.018,.6,q[0],.36,q[1],poleMat,{segments:8});
  }
  tube(g,side,.026,railMat);
}
makeFence(1);makeFence(2);

/* ---------- big window + sky ---------- */
/* the view outside is worked out per pixel on the glass: the line from the eye through the glass is
   followed to layers that stand at their own distance (upright round walls about the window centre),
   so near things slide less across the glass than far ones; nothing is placed outside the room */
var OUT={x:3.0,y:2.3,z:-3.5176,
  eyeY:.4,           /* share of the camera's height that counts, keeps the hills in sight from the high default view */
  slope:-.085,       /* slope of the line from the default camera through the glass centre */
  rCloud:90,rFar:45,rNear:22,rTree:5};
function outPx(r){return .00047+(r?.00533/r:0);} /* radians per unit of the 640 x 560 drawing at distance r (0 = endless) */
function outTexture(w,h,draw,wrapS,wrapT){
  var t=canvasTexture(w,h,draw).texture;
  t.colorSpace=THREE.NoColorSpace;t.wrapS=wrapS;t.wrapT=wrapT;return t;
}
var cloudSeed=[[90,120,64],[250,84,46],[430,140,72],[560,92,44],[170,190,40],[510,205,52]];
/* clouds: red = white clouds, green = number of overcast sheets (40 per sheet); 2048 x 1024 units at half size, y -790..234 */
var cloudTex=outTexture(1024,512,function(ctx,w,h){
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.scale(.5,.5);ctx.translate(0,790);
  ctx.globalCompositeOperation='lighter';
  function twice(x,reach,f){f(x);if(x+reach>2048)f(x-2048);if(x-reach<0)f(x+2048);}
  ctx.fillStyle='#f00';
  for(var row=0;row<4;row++)for(var k=0;k<3;k++)cloudSeed.forEach(function(c,ci){
    var y=c[1]-row*230+(k?((ci*37+k*23)%40)-20:0),s=c[2];
    twice((c[0]+k*683+row*290+(k?((ci*53+k*31)%90)-45:0))%2048,s*1.2,function(x){
      ctx.beginPath();
      ctx.ellipse(x,y,s,s*.33,0,0,Math.PI*2);
      ctx.ellipse(x+s*.5,y+9,s*.6,s*.27,0,0,Math.PI*2);
      ctx.ellipse(x-s*.5,y+10,s*.55,s*.25,0,0,Math.PI*2);
      ctx.fill();
    });
  });
  ctx.fillStyle='rgb(0,40,0)';
  for(var bank=0;bank<5;bank++)for(var oc=0;oc<14;oc++){
    var oy=36+(oc%3)*52-bank*(156+bank*3)+(bank?(oc*31+bank*17)%36-18:0),big=1+bank*.09;
    twice((oc*146.3-120+bank*83+(bank?(oc*oc*43)%90:0)+2048)%2048,200*big,function(x){
      ctx.beginPath();
      ctx.ellipse(x,oy,150*big,34*big,0,0,Math.PI*2);
      ctx.ellipse(x+90*big,oy+16*big,110*big,28*big,0,0,Math.PI*2);
      ctx.fill();
    });
  }
},THREE.RepeatWrapping,THREE.RepeatWrapping);
/* stars: 1024 x 1024 units, y -644..380 */
var starTex=outTexture(1024,1024,function(ctx,w,h){
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.fillStyle='#f00';
  for(var i=0;i<474;i++){
    var sx=i<110?(i*97+31)%640:(i*389+(i*i)%211)%1016+4,sy=i<110?(i*67+13)%380+644:(i*617+(i*i*7)%307)%1016+4;
    if(i>=110&&sx<640&&sy>644)sx=644+sx*.58;
    ctx.globalAlpha=.3+((i*29)%70)/100;
    ctx.beginPath();ctx.arc(sx,sy,i%11===0?2.4:1.3,0,Math.PI*2);ctx.fill();
  }
},THREE.RepeatWrapping,THREE.RepeatWrapping);
/* land: red = distant hills, green = near hills, blue = town lights; 2048 x 256 units, y 340..596, repeats sideways */
var landTex=outTexture(2048,256,function(ctx,w,h){
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.translate(0,-340);
  ctx.globalCompositeOperation='lighter';
  function ridge(color,p){
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(0,p[1]);
    for(var i=2;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);
    ctx.lineTo(2048,600);ctx.lineTo(0,600);ctx.closePath();ctx.fill();
  }
  ridge('#f00',[0,452,110,398,230,448,350,390,470,452,640,408,760,452,880,396,1010,446,1150,402,1290,455,1420,392,1560,450,1700,405,1840,455,1950,412,2048,452]);
  ridge('#0f0',[0,500,150,458,310,506,460,462,640,505,790,460,930,508,1090,464,1250,500,1400,456,1560,507,1720,463,1880,504,1980,478,2048,500]);
  function spread(j,k){var v=Math.sin(j*12.9898+k*78.233)*43758.5453;return v-Math.floor(v);}
  ctx.fillStyle='#00f';
  for(var k=0;k<3;k++)for(var j=0;j<42;j++){
    ctx.globalAlpha=.4+((j*31)%60)/100;
    ctx.fillRect(20+k*683+(k?spread(j,k)*650:(j*83)%600),478+(k?spread(j,k+7)*66:(j*41)%66),7,9);
  }
},THREE.RepeatWrapping,THREE.ClampToEdgeWrapping);
/* bare trees: 2048 x 1024 units, x -560..1488, y -400..624; the trunks run on downward past the lower edge */
var treeTex=outTexture(2048,1024,function(ctx,w,h){
  ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);ctx.translate(560,400);
  ctx.lineCap='round';
  function line(x,y,nx,ny,wid,full){ctx.strokeStyle=full?'#f00':'rgba(255,0,0,.75)';ctx.lineWidth=wid;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(nx,ny);ctx.stroke();}
  function branch(x,y,ang,len,wid,depth){
    if(depth<=0||len<7)return;
    var nx=x+Math.cos(ang)*len,ny=y+Math.sin(ang)*len;
    line(x,y,nx,ny,wid);
    branch(nx,ny,ang-.42,len*.72,wid*.68,depth-1);
    branch(nx,ny,ang+.3,len*.76,wid*.68,depth-1);
    if(depth>3)branch(nx,ny,ang+.02,len*.62,wid*.55,depth-2);
  }
  line(38,470,38,660,10,true);branch(38,470,-1.25,120,9,6);
  line(612,486,612,660,9,true);branch(612,486,-1.85,108,8,6);
  /* the bough at the upper right belongs to a taller tree standing further right */
  function limb(x0,y0,cx,cy,x1,y1,w0,w1){
    for(var i=0,px=x0,py=y0;i<16;i++){
      var t=(i+1)/16,nx=(1-t)*(1-t)*x0+2*t*(1-t)*cx+t*t*x1,ny=(1-t)*(1-t)*y0+2*t*(1-t)*cy+t*t*y1;
      line(px,py,nx,ny,lerp(w0,w1,t),true);px=nx;py=ny;
    }
  }
  limb(756,660,732,420,748,190,15,11);limb(748,190,758,60,738,-60,11,8);
  limb(750,120,690,-50,560,60,7,5);
  branch(560,60,2.5,74,5,5);branch(738,-60,-1.5,92,7,6);
  branch(748,190,-.75,104,7,6);branch(752,60,-.5,80,5,5);branch(745,250,-2.5,76,5,5);branch(676,12,-1.75,66,4,5);
},THREE.ClampToEdgeWrapping,THREE.ClampToEdgeWrapping);
var outUniforms={
  uCloud:{value:cloudTex},uStar:{value:starTex},uLand:{value:landTex},uTree:{value:treeTex},
  uTop:{value:new THREE.Vector3()},uMid:{value:new THREE.Vector3()},uBot:{value:new THREE.Vector3()},
  uFarC:{value:new THREE.Vector3()},uNearC:{value:new THREE.Vector3()},
  uTreeC:{value:new THREE.Vector4()},uPuffC:{value:new THREE.Vector4()},uDeckC:{value:new THREE.Vector4()},uBandC:{value:new THREE.Vector4()},
  uSun:{value:new THREE.Vector3()},uMoon:{value:new THREE.Vector3()}, /* place in the drawing, and how much is shown (0..1) */
  uAmount:{value:new THREE.Vector4()}, /* stars, veil, lights, drift */
  uAz:{value:0}
};
/* the drawing is centred on the line from a first-seen camera through the glass centre: the default view on
   wide screens, the window view on tall ones (their default view does not reach the window) */
(function(){
  var c=window.innerWidth<window.innerHeight?new THREE.Vector3(-0.9,2.8,1.9):defaultCameraPosition();
  outUniforms.uAz.value=Math.atan2(OUT.x-c.x,c.z-OUT.z);
})();
function drawSky(hour,drift){
  var u=outUniforms;
  var day=smoothstep(5.6,8,hour)*(1-smoothstep(16.9,19.3,hour));
  var dusk=clamp(Math.exp(-Math.pow(hour-18.1,2)/1.1)+Math.exp(-Math.pow(hour-6.1,2)/.7)*.7,0,1);
  function mix(a,b,t){return[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];}
  function put(v,c,a){v.x=c[0]/255;v.y=c[1]/255;v.z=c[2]/255;if(a!=null)v.w=a;}
  var top=mix([18,26,58],[126,186,226],day),mid=mix([36,48,96],[190,226,240],day),bot=mix([70,62,106],[250,240,214],day);
  function toDusk(c,a,b,t){return mix(c,mix(a,b,t),smoothstep(0,.6,dusk));}
  top=toDusk(top,[42,50,102],[232,128,84],dusk*.6);mid=toDusk(mid,[80,70,126],[250,178,110],dusk*.75);bot=toDusk(bot,[110,76,104],[255,216,150],dusk*.85);
  var lit=smoothstep(.1,.6,day); /* 0 = night colours, 1 = day colours of what stands before the sky */
  put(u.uTop.value,top);put(u.uMid.value,mid);put(u.uBot.value,bot);
  var sp=clamp((hour-6)/12.4,0,1);
  u.uSun.value.set(60+sp*520,470-Math.sin(sp*Math.PI)*350+110*(hour<6?(6-hour)/.7:hour>18.4?(hour-18.4)/.9:0),smoothstep(5.3,5.7,hour)*(1-smoothstep(18.9,19.3,hour)));
  /* rises on the left and sets on the right, both behind the hills; seen from high up the hills are lower, so both also come and go gradually */
  var mp=clamp(hour>=18?(hour-18)/12:(hour+6)/12,0,1);
  u.uMoon.value.set(70+mp*500,470-Math.sin(mp*Math.PI)*340+(hour<=6.5&&hour>6?(hour-6)*100:0),hour>=12?smoothstep(18,18.4,hour):1-smoothstep(6.1,6.5,hour));
  var cloudy=WEATHER.condition!=='clear';
  put(u.uPuffC.value,mix([205,218,250],[255,255,255],lit),lerp(.18,.78,lit));
  put(u.uDeckC.value,mix([120,130,155],[238,240,242],lit),cloudy?lerp(.4,.55,lit):0);
  put(u.uBandC.value,mix([90,100,125],[205,212,220],lit),cloudy?lerp(.35,.42,lit):0);
  put(u.uFarC.value,mix([42,52,68],[147,163,126],lit));
  put(u.uNearC.value,mix([29,39,56],[113,131,95],lit));
  put(u.uTreeC.value,mix([20,22,30],[52,50,52],lit),lerp(1.2,1,lit));
  u.uAmount.value.set(day<.75?(1-day)*Math.min(1,(.75-day)*4):0,cloudy?.32*lit:0,day<.6?Math.min(1,(.6-day)*4):0,drift);
}
/* one glass material per floor: uOff takes the floor's height out of the view outside */
function makeGlass(f){
var m=new THREE.MeshBasicMaterial({color:0xffffff});
m.onBeforeCompile=function(shader){
  Object.assign(shader.uniforms,outUniforms);
  shader.uniforms.uOff={value:new THREE.Vector3(0,FY[f],0)};
  function fx(n){return n.toFixed(6);}
  function layer(r){return fx(r)+','+fx(outPx(r));}
  shader.vertexShader=shader.vertexShader
    .replace('#include <common>','#include <common>\nvarying vec3 vGlass;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvGlass=(modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',['#include <common>',
    'varying vec3 vGlass;',
    'uniform sampler2D uCloud,uStar,uLand,uTree;',
    'uniform vec3 uTop,uMid,uBot,uFarC,uNearC,uSun,uMoon,uOff;uniform vec4 uTreeC,uPuffC,uDeckC,uBandC,uAmount;uniform float uAz;',
    'const vec3 OUT_C=vec3('+fx(OUT.x)+','+fx(OUT.y)+','+fx(OUT.z)+');',
    /* place in the drawing (units, y down) of what the line p + t*d meets at distance r; steep=1 keeps the zenith finite */
    'vec2 outAt(vec3 p,vec3 d,float r,float px,float steep){',
    '  vec2 q=p.xz;float up;',
    '  if(r>0.0){float a=dot(d.xz,d.xz),b=dot(q,d.xz),c=dot(q,q)-r*r;float t=(-b+sqrt(max(b*b-a*c,0.0)))/a;q+=t*d.xz;up=(p.y+t*d.y)/r;}',
    '  else{q=d.xz;up=d.y/length(d.xz);}',
    '  if(steep>0.5)up=atan(up);',
    '  return vec2(320.0+(atan(q.x,-q.y)-uAz)/px,280.0-(up-('+fx(OUT.slope)+'))/px);',
    '}',
    'float disc(vec2 s,vec2 c,float r){return 1.0-smoothstep(r-0.8,r+0.8,distance(s,c));}',
    'vec3 outsideView(){',
    '  vec3 eye=cameraPosition-OUT_C-uOff;eye.y*='+fx(OUT.eyeY)+';',
    '  vec3 p=vGlass-OUT_C-uOff;p.z=0.0;vec3 d=p-eye;d.z=min(d.z,-0.001);',
    '  vec2 s=outAt(p,d,'+layer(0)+',1.0);',
    '  float g=clamp(s.y/560.0,0.0,1.0);',
    '  vec3 col=g<0.58?mix(uTop,uMid,g/0.58):mix(uMid,uBot,(g-0.58)/0.42);',
    '  float star=texture2D(uStar,vec2(s.x,380.0-s.y)/1024.0).r*(1.0-step(380.0,s.y));',
    '  col=mix(col,vec3(1.0,0.973,0.863),star*uAmount.x);',
    '  if(uSun.z>0.0){',
    '    float k=clamp((distance(s,uSun.xy)-4.0)/106.0,0.0,1.0);',
    '    float ga=k<0.3?mix(0.95,0.5,k/0.3):0.5*(1.0-(k-0.3)/0.7);',
    '    col=mix(col,mix(vec3(1.0,0.949,0.706),vec3(1.0,0.784,0.412),min(k/0.3,1.0)),ga*uSun.z);',
    '    col=mix(col,vec3(1.0,0.941,0.682),disc(s,uSun.xy,36.0)*uSun.z);',
    '  }',
    '  if(uMoon.z>0.0){',
    '    float lit=(1.0-disc(s,uMoon.xy+vec2(19.0,-9.0),33.0))*uMoon.z;', /* the dark part shows the sky behind it */
    '    col=mix(col,vec3(1.0,0.973,0.863),0.2*lit*disc(s,uMoon.xy,62.0));',
    '    col=mix(col,vec3(1.0,0.953,0.788),lit*disc(s,uMoon.xy,37.0));',
    '  }',
    '  s=outAt(p,d,'+layer(OUT.rCloud)+',1.0);',
    '  float high=1.0-step(234.0,s.y);',
    '  col=mix(col,uPuffC.rgb,uPuffC.a*high*texture2D(uCloud,vec2((s.x-uAmount.w*11.0)/2048.0,(234.0-s.y)/1024.0)).r);',
    '  float sheets=texture2D(uCloud,vec2((s.x-uAmount.w*9.0)/2048.0,(234.0-s.y)/1024.0)).g*6.375;',
    '  col=mix(col,uDeckC.rgb,high*(1.0-pow(1.0-uDeckC.a,sheets)));',
    '  col=mix(col,uBandC.rgb,uBandC.a*(1.0-smoothstep(135.0,165.0,s.y)));',
    '  col=mix(col,vec3(0.725,0.769,0.816),uAmount.y);',
    '  s=outAt(p,d,'+layer(OUT.rFar)+',0.0);',
    '  col=mix(col,uFarC,texture2D(uLand,vec2(s.x/2048.0,(596.0-s.y)/256.0)).r);',
    '  s=outAt(p,d,'+layer(OUT.rNear)+',0.0);',
    '  vec3 land=texture2D(uLand,vec2(s.x/2048.0,(596.0-s.y)/256.0)).rgb;',
    '  col=mix(col,uNearC,land.g);',
    '  col=mix(col,vec3(1.0,0.851,0.541),land.b*uAmount.z);',
    '  s=outAt(p,d,'+layer(OUT.rTree)+',0.0);',
    '  col=mix(col,uTreeC.rgb,min(uTreeC.a*texture2D(uTree,vec2((s.x+560.0)/2048.0,(624.0-s.y)/1024.0)).r,1.0));',
    '  return mix(col/12.92,pow((col+0.055)/1.055,vec3(2.4)),step(0.04045,col));',
    '}'].join('\n'))
    .replace('#include <map_fragment>','diffuseColor.rgb=outsideView();');
};
return m;
}
var glassMats=[0,1,2].map(makeGlass),glassMat=glassMats[1];
var frameMat=mat(0x6e5138,.7),curtainA=mat(0xf3e8d2,.95),curtainB=mat(0xe6d6b8,.95);
var sunPatchGeo=new THREE.PlaneGeometry(3.8,2.9),glassGeo=new THREE.PlaneGeometry(2.9,2.95);
/* precipitation outside the window, shown only when WEATHER.condition is 'rain' or 'snow' */
var precipCount=260,precipPos=new Float32Array(precipCount*3);
for(var pi=0;pi<precipCount;pi++){
  precipPos[pi*3]=1.6+((pi*37)%280)/100;
  precipPos[pi*3+1]=.65+((pi*53)%325)/100;
  precipPos[pi*3+2]=-3.47;
}
var precipGeo=new THREE.BufferGeometry();
precipGeo.setAttribute('position',new THREE.BufferAttribute(precipPos,3));
var precipMat=new THREE.PointsMaterial({color:WEATHER.condition==='snow'?0xffffff:0x9fc4e8,
  size:WEATHER.condition==='snow'?.045:.03,transparent:true,opacity:.85,depthWrite:false});
var precipOn=WEATHER.condition==='snow'||WEATHER.condition==='rain';
var sunPatches=[];
function makeWindow(f){
  var g=floorG[f];
  var windowGroup=new THREE.Group();windowGroup.position.set(3.0,2.3,-3.54);windowGroup.scale.setScalar(1.12);g.add(windowGroup);
  addMesh(windowGroup,glassGeo,glassMats[f],0,0,.02,{cast:false,receive:false});
  box(windowGroup,3.1,.13,.12,0,1.54,.06,frameMat);
  box(windowGroup,3.1,.13,.12,0,-1.54,.06,frameMat);
  box(windowGroup,.13,3.2,.12,-1.52,0,.06,frameMat);
  box(windowGroup,.13,3.2,.12,1.52,0,.06,frameMat);
  box(windowGroup,.07,2.95,.08,0,0,.07,frameMat);
  box(windowGroup,2.9,.07,.08,0,.35,.07,frameMat);
  box(windowGroup,3.3,.09,.3,0,-1.66,.14,P.wood);
  /* sheer curtains at sides */
  [-1.72,1.72].forEach(function(x){
    for(var i=0;i<4;i++)
      cyl(windowGroup,.09,.115,3.15,x+(i-1.5)*.07,.05,.16+Math.abs(i-1.5)*.015,i%2?curtainA:curtainB,{scale:[1,1,.55]});
  });
  cyl(windowGroup,.03,.03,3.8,0,1.78,.18,P.metal,{rotation:[0,0,Math.PI/2]});
  /* sun patch on floor */
  sunPatches.push(addMesh(g,sunPatchGeo,
    new THREE.MeshBasicMaterial({color:0xffe6b0,transparent:true,opacity:0,depthWrite:false}),
    2.85,.075,-2.1,{rotation:[-Math.PI/2,0,.12],cast:false,receive:false}));
  var precip=new THREE.Points(precipGeo,precipMat);precip.visible=precipOn;g.add(precip);
}
[0,1,2].forEach(makeWindow);

/* wall clock (real time) */
var clockGroup=new THREE.Group();clockGroup.position.set(-4.88,3.72,2.5);clockGroup.rotation.y=Math.PI/2;clockGroup.scale.setScalar(1.15);room.add(clockGroup);
cyl(clockGroup,.4,.4,.07,0,0,0,P.greyDark,{rotation:[Math.PI/2,0,0]});
cyl(clockGroup,.345,.345,.03,0,0,.04,P.white,{rotation:[Math.PI/2,0,0]});
for(var tick=0;tick<12;tick++){var ta=tick/12*Math.PI*2;
  box(clockGroup,.02,tick%3===0?.075:.045,.012,Math.sin(ta)*.275,Math.cos(ta)*.275,.062,P.navy,{rotation:[0,0,-ta],cast:false});}
var hourHand=new THREE.Group();hourHand.position.z=.07;clockGroup.add(hourHand);
box(hourHand,.038,.2,.014,0,.08,0,P.navy,{cast:false});
var minuteHand=new THREE.Group();minuteHand.position.z=.08;clockGroup.add(minuteHand);
box(minuteHand,.026,.29,.014,0,.12,0,P.accent,{cast:false});
var secondHand=new THREE.Group();secondHand.position.z=.09;clockGroup.add(secondHand);
box(secondHand,.012,.3,.01,0,.1,0,mat(0xc4554d,.6),{cast:false});

/* poster on left wall */
var posterTex=canvasTexture(300,400,function(ctx,w,h){
  var g=ctx.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#7a6a8a');g.addColorStop(.65,'#d99a6a');g.addColorStop(1,'#f2d8ae');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='#ececea';ctx.beginPath();ctx.arc(212,92,40,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#8a7496';ctx.beginPath();ctx.arc(234,80,36,0,Math.PI*2);ctx.fill();
  ctx.fillStyle='#fff8dc';
  for(var i=0;i<40;i++){ctx.globalAlpha=.35+((i*37)%60)/100;ctx.beginPath();ctx.arc((i*67)%w,(i*43)%230,2,0,Math.PI*2);ctx.fill();}
  ctx.globalAlpha=1;ctx.fillStyle='#5d4a3a';
  ctx.beginPath();ctx.moveTo(0,318);ctx.lineTo(78,240);ctx.lineTo(148,306);ctx.lineTo(218,232);ctx.lineTo(300,318);ctx.lineTo(300,400);ctx.lineTo(0,400);ctx.closePath();ctx.fill();
});
(function(){
  var g=new THREE.Group();g.position.set(-4.88,2.95,-1.15);g.rotation.y=Math.PI/2;g.scale.setScalar(1.15);room.add(g);
  box(g,.92,1.2,.05,0,0,0,P.black);
  addMesh(g,new THREE.PlaneGeometry(.82,1.1),new THREE.MeshStandardMaterial({map:posterTex.texture,roughness:.9}),0,0,.032,{cast:false});
})();

/* rug */
var rugTex=canvasTexture(512,320,function(ctx,w,h){
  ctx.fillStyle='#e2d2b2';ctx.fillRect(0,0,w,h);
  ctx.strokeStyle='rgba(178,106,68,.65)';ctx.lineWidth=3;
  ctx.strokeRect(18,18,w-36,h-36);
  ctx.strokeStyle='rgba(150,116,80,.3)';
  for(var x=70;x<w-30;x+=62){ctx.beginPath();ctx.moveTo(x,26);ctx.lineTo(x,h-26);ctx.stroke();}
  ctx.beginPath();ctx.moveTo(26,h/2);ctx.lineTo(w-26,h/2);ctx.stroke();
});
box(room,3.65,.045,2.4,-1.15,.085,1.9,new THREE.MeshStandardMaterial({map:rugTex.texture,roughness:.97}),{rounded:true,radius:.07,cast:false,rotation:[0,Math.PI/2,0]});

/* ---------- furniture ---------- */
/* bed (left) */
var bed=new THREE.Group();bed.position.set(-3.4,0,1.2);bed.rotation.y=Math.PI/2;bed.scale.setScalar(.97);floorG[2].add(bed);
box(bed,2.0,.34,2.9,0,.3,0,mat(0x8a6544,.95),{rounded:true,radius:.06});
box(bed,2.05,1.05,.15,0,.72,-1.45,mat(0x755434,.95),{rounded:true,radius:.06});
for(var sl=-3;sl<=3;sl++)box(bed,.09,.72,.05,sl*.26,.76,-1.35,mat(0x86643f,.95));
box(bed,1.88,.3,2.68,0,.58,.04,mat(0xf3e9d4,.97),{rounded:true,radius:.1});
box(bed,1.25,.2,.62,0,.77,-.995,P.white,{rounded:true,radius:.09,rotation:[-.08,0,0]});
var blanketTex=canvasTexture(384,384,function(ctx,w,h){
  ctx.fillStyle='#c07a52';ctx.fillRect(0,0,w,h);
  var cols=['rgba(255,240,214,.28)','rgba(122,72,44,.26)','rgba(226,170,120,.24)'];
  for(var i=0;i<12;i++){ctx.fillStyle=cols[i%3];ctx.fillRect(0,i*32,w,14);ctx.fillRect(i*32,0,14,h);}
},1.3,1.3);
[[-.86,-1.28],[.86,-1.28],[-.86,1.28],[.86,1.28]].forEach(function(p){cyl(bed,.055,.045,.28,p[0],.14,p[1],P.woodDark);});
/* bedside table + small lamp */
var bedShadeMat=new THREE.MeshStandardMaterial({color:0xffe3ba,emissive:0xffa94d,emissiveIntensity:.05,roughness:.85});
(function(){
  var g=floorG[2];
  box(g,.64,.58,.49,-4.55,.29,-.16,P.woodDark,{rounded:true,radius:.04});
  box(g,.51,.07,.03,-4.55,.44,.1,P.wood);
  sph(g,.037,-4.55,.44,.13,P.metal);
  cyl(g,.035,.052,.34,-4.55,.75,-.19,P.black);
  cyl(g,.16,.22,.28,-4.55,1.04,-.19,bedShadeMat);
  /* wall lamp on the other side of the pillow */
  box(g,.05,.16,.1,-4.88,1.52,2.45,P.black);
  cyl(g,.015,.015,.16,-4.8,1.55,2.45,P.black,{rotation:[0,0,Math.PI/2.4]});
  cyl(g,.08,.13,.17,-4.72,1.62,2.45,bedShadeMat);
  /* wardrobe against the left wall, doors facing the room */
  box(g,.74,2.14,1.56,-4.5,1.13,-2.5,P.wood,{rounded:true,radius:.03});
  box(g,.8,.08,1.62,-4.485,2.17,-2.5,P.woodDark,{rounded:true,radius:.02});
  [-2.88,-2.12].forEach(function(z){
    box(g,.03,1.9,.72,-4.12,1.12,z,mat(0xb98a5c,.8),{rounded:true,radius:.012});
    box(g,.02,1.66,.52,-4.1,1.12,z,P.wood,{cast:false});
  });
  sph(g,.035,-4.08,1.12,-2.56,P.metal);sph(g,.035,-4.08,1.12,-2.44,P.metal);
  [-3.2,-1.8].forEach(function(z){cyl(g,.04,.03,.1,-4.2,.09,z,P.black);});
  /* bench under the window with two cushions */
  box(g,2.6,.12,.55,3.0,.38,-3.22,P.woodDark,{rounded:true,radius:.03});
  [[1.82,-3.42],[4.18,-3.42],[1.82,-3.02],[4.18,-3.02]].forEach(function(p){cyl(g,.035,.028,.34,p[0],.17,p[1],P.woodDark);});
  box(g,1.24,.07,.5,2.36,.465,-3.22,mat(0x93a37e,.97),{rounded:true,radius:.03});
  box(g,1.24,.07,.5,3.64,.465,-3.22,mat(0xd98a52,.97),{rounded:true,radius:.03});
  /* round rug */
  cyl(g,1.05,1.05,.012,2.4,.066,.6,mat(0xc9a48a,.98),{segments:48,cast:false});
  cyl(g,.72,.72,.012,2.4,.069,.6,mat(0xe6d3b4,.98),{segments:48,cast:false});
  cyl(g,.34,.34,.012,2.4,.072,.6,mat(0x93a37e,.98),{segments:36,cast:false});
})();

/* desk + laptop + chair (right, facing window wall) */
var desk=new THREE.Group();desk.position.set(-4.2,-.16,-1.33);desk.rotation.y=Math.PI/2;desk.scale.setScalar(1.16);room.add(desk);
box(desk,1.95,.11,1.1,0,1.05,0,P.woodDark,{rounded:true,radius:.03});
box(desk,.1,1.0,.95,-.88,.52,0,P.woodDark);
box(desk,.6,.94,.95,.62,.5,0,mat(0x86643f,.85),{rounded:true,radius:.03});
[.76,.48,.2].forEach(function(y){
  box(desk,.48,.19,.03,.62,y,.49,P.greyDark);
  box(desk,.2,.024,.024,.62,y,.52,P.metal);
});
var screenTex=canvasTexture(512,320,function(){});
function drawScreen(mode,elapsed){
  var ctx=screenTex.ctx,w=512,h=320;
  if(mode==='off'){ctx.fillStyle='#10141d';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='rgba(160,180,230,.14)';ctx.beginPath();ctx.arc(430,58,26,0,Math.PI*2);ctx.fill();
    screenTex.texture.needsUpdate=true;return;}
  var g=ctx.createLinearGradient(0,0,w,h);
  if(mode==='warm'){g.addColorStop(0,'#3a3f5e');g.addColorStop(1,'#7c5b6e');}
  else{g.addColorStop(0,'#16233c');g.addColorStop(1,'#173a44');}
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(255,255,255,.1)';ctx.fillRect(0,0,w,34);
  ['#ff7b72','#ffca6a','#69d58c'].forEach(function(c,i){ctx.fillStyle=c;ctx.beginPath();ctx.arc(24+i*24,17,7,0,Math.PI*2);ctx.fill();});
  if(mode==='warm'){
    ctx.fillStyle='#ffe7ae';ctx.beginPath();ctx.arc(408,92,40,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#3a3f5e';ctx.beginPath();ctx.arc(432,78,36,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='rgba(255,248,220,.92)';ctx.font='700 30px sans-serif';ctx.fillText('おつかれさま',44,100);
    ctx.font='21px sans-serif';ctx.fillStyle='rgba(255,248,220,.7)';
    ctx.fillText('今日の作業はここまで',46,140);ctx.fillText('ゆっくり休みましょう',46,172);
  }else{
    ctx.fillStyle='rgba(255,255,255,.07)';ctx.fillRect(0,34,104,h-34);
    var cols=['#7dd3c7','#ffb45e','#c4a7ff','#8ecbff','#f6ead5'];
    var shift=Math.floor(elapsed*.8);
    for(var row=0;row<11;row++){
      var y=62+row*22,r=row+shift;
      ctx.fillStyle='rgba(255,255,255,.3)';ctx.font='13px monospace';
      ctx.fillText(String(r+1).padStart(2,'0'),14,y);
      var x=128+(r%3)*30;
      for(var part=0;part<4;part++){
        var len=36+((r*47+part*71)%84);if(x+len>492)break;
        ctx.fillStyle=cols[(r+part)%cols.length];ctx.globalAlpha=.9;
        ctx.fillRect(x,y-9,len,8);x+=len+16;
      }
      ctx.globalAlpha=1;
    }
    if(Math.floor(elapsed*1.8)%2===0){ctx.fillStyle='#fff8dc';ctx.fillRect(150,282,9,17);}
  }
  screenTex.texture.needsUpdate=true;
}
/* laptop */
var laptop=new THREE.Group();laptop.position.set(-.18,1.11,.24);desk.add(laptop);
box(laptop,.92,.045,.56,0,.02,.03,P.greyDark,{rounded:true,radius:.02});
var laptopScreen=new THREE.Group();laptopScreen.position.set(0,.04,-.22);laptopScreen.rotation.x=-.32;laptop.add(laptopScreen);
box(laptopScreen,.92,.6,.04,0,.3,0,P.black,{rounded:true,radius:.02});
addMesh(laptopScreen,new THREE.PlaneGeometry(.84,.52),new THREE.MeshBasicMaterial({map:screenTex.texture}),0,.3,.023,{cast:false,receive:false});
var kbTex=canvasTexture(320,200,function(ctx,w,h){
  ctx.fillStyle='#3a3e46';ctx.fillRect(0,0,w,h);
  for(var r=0;r<4;r++)for(var c=0;c<12;c++){
    ctx.fillStyle=(r+c)%8===0?'#7dd3c7':'#e8e6e0';
    ctx.beginPath();ctx.roundRect(12+c*25,12+r*30,20,23,4);ctx.fill();}
  ctx.fillStyle='#e8e6e0';ctx.beginPath();ctx.roundRect(96,140,130,26,6);ctx.fill();
});
addMesh(laptop,new THREE.PlaneGeometry(.82,.44),new THREE.MeshStandardMaterial({map:kbTex.texture,roughness:.6}),0,.046,.05,{rotation:[-Math.PI/2,0,0],cast:false});
/* desk props: notebook, lamp (the cup is mugObj, a world-space object) */
box(desk,.32,.035,.44,.74,1.13,.02,P.white,{rotation:[0,.18,0]});
box(desk,.28,.016,.38,.74,1.16,.02,mat(0xf2d492,.9),{rotation:[0,.18,0]});
box(desk,.13,.05,.21,.47,1.13,.36,P.black,{rounded:true,radius:.045});
box(desk,.014,.012,.07,.47,1.16,.3,P.grey,{cast:false});
cyl(desk,.1,.12,.05,.82,1.13,-.38,P.black);
cyl(desk,.022,.022,.55,.82,1.4,-.38,P.black,{rotation:[0,0,-.2]});
var deskShadeMat=new THREE.MeshStandardMaterial({color:0xffd9a8,emissive:0xffa94d,emissiveIntensity:.06,roughness:.6});
cyl(desk,.09,.155,.22,.68,1.68,-.32,deskShadeMat,{rotation:[.5,0,.4]});
/* chair */
var chair=new THREE.Group();chair.position.set(-3.25,-.1,-1.15);chair.rotation.y=Math.PI/2;chair.scale.setScalar(1.16);room.add(chair);
box(chair,.72,.13,.68,0,.66,0,mat(0x7d8f6d,.92),{rounded:true,radius:.07});
box(chair,.7,.56,.12,0,1.0,.36,mat(0x71835f,.92),{rounded:true,radius:.08,rotation:[.07,0,0]});
[-.44,.44].forEach(function(x){
  cyl(chair,.032,.032,.38,x,.85,.04,P.metal);
  box(chair,.1,.055,.48,x,1.06,.0,P.black,{rounded:true,radius:.025});
});
cyl(chair,.05,.05,.52,0,.36,0,P.metal);
for(var lg=0;lg<5;lg++){var la=lg/5*Math.PI*2;
  box(chair,.44,.04,.065,Math.cos(la)*.22,.1,Math.sin(la)*.22,P.black,{rotation:[0,-la,0]});
  sph(chair,.06,Math.cos(la)*.42,.06,Math.sin(la)*.42,P.black);}

/* bookshelf (back right) */
var shelf=new THREE.Group();shelf.position.set(-4.5,0,.75);shelf.rotation.y=Math.PI/2;shelf.scale.setScalar(1.16);room.add(shelf);
box(shelf,.98,2.6,.1,0,1.3,-.2,P.wood);
box(shelf,.1,2.6,.46,-.5,1.3,0,P.wood);
box(shelf,.1,2.6,.46,.5,1.3,0,P.wood);
[.08,.74,1.4,2.06,2.62].forEach(function(y){box(shelf,1.06,.09,.48,0,y,0,P.wood);});
var bookColors=[0xa85f3f,0x71835f,0xc49a5e,0x8a6544,0x7d8f6d,0xb06a5a,0xe6d6b8,0x6e5138,0xc07a52,0x93a37e];
[.16,.82,1.48,2.14].forEach(function(baseY,si){
  var x=-.4,count=si===2?6:8;
  for(var i=0;i<count;i++){
    var bw=.062+((i*13+si*7)%4)*.012,bh=.34+((i*17+si*11)%5)*.035;
    if(si||i!==2)box(shelf,bw,bh,.3,x+bw/2,baseY+bh/2,.0,mat(bookColors[(i+si*3)%bookColors.length],.88), /* the third place of the lowest row holds shelfBook */
      {rotation:[0,0,i===count-1&&si===1?-.13:0]});
    x+=bw+.016;
  }
  if(si===2){cyl(shelf,.1,.08,.17,.32,baseY+.085,0,P.terra);
    sph(shelf,.16,.32,baseY+.29,0,P.plant,{scale:[1.15,.8,.8]});}
});

/* sofa (front left, facing viewer) */
var sofa=new THREE.Group();sofa.position.set(-2.0,0,1.9);sofa.rotation.y=Math.PI/2;sofa.scale.setScalar(1.16);room.add(sofa);
box(sofa,2.3,.46,.95,0,.45,0,P.fabric,{rounded:true,radius:.12});
box(sofa,2.3,.9,.27,0,.98,-.4,P.fabricDark,{rounded:true,radius:.13});
box(sofa,.34,.7,1.0,-1.14,.74,0,P.fabric,{rounded:true,radius:.13});
box(sofa,.34,.7,1.0,1.14,.74,0,P.fabric,{rounded:true,radius:.13});
box(sofa,.94,.19,.72,-.49,.74,.08,mat(0x879a74,.97),{rounded:true,radius:.09});
box(sofa,.94,.19,.72,.49,.74,.08,mat(0x879a74,.97),{rounded:true,radius:.09});
box(sofa,.46,.46,.15,-.74,1.08,-.24,mat(0xd98a52,.95),{rounded:true,radius:.1,rotation:[-.12,.08,-.08]});
box(sofa,.44,.44,.15,.74,1.08,-.24,mat(0xe8d3ac,.95),{rounded:true,radius:.1,rotation:[-.12,-.06,.09]});
[[-.94,-.32],[.94,-.32],[-.94,.34],[.94,.34]].forEach(function(p){cyl(sofa,.042,.034,.26,p[0],.13,p[1],P.woodDark);});
/* side table + mug + books */
var sideTable=new THREE.Group();sideTable.position.set(-0.9,0,3.15);sideTable.scale.setScalar(1.16);room.add(sideTable);
cyl(sideTable,.4,.4,.06,0,.74,0,P.woodDark);
cyl(sideTable,.042,.042,.68,0,.38,0,P.woodDark);
cyl(sideTable,.26,.3,.06,0,.04,0,P.woodDark);
box(sideTable,.32,.05,.24,-.14,.8,-.1,mat(0xb06a5a,.88),{rotation:[0,-.25,0]});
box(sideTable,.28,.042,.21,-.13,.845,-.09,mat(0x71835f,.88),{rotation:[0,-.1,0]});
var steamMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false});
var steam=[];
/* the steam rises from the cup (world space; it follows the cup while it is in the hand) */
for(var st=0;st<5;st++)steam.push(sph(floorG[1],(.032+st*.006)*1.16,0,-5,0,steamMat,{cast:false,receive:false}));

/* floor lamp beside sofa */
var floorLamp=new THREE.Group();floorLamp.position.set(4.15,0,0.35);floorLamp.scale.setScalar(1.16);room.add(floorLamp);
cyl(floorLamp,.24,.3,.07,0,.04,0,P.black);
cyl(floorLamp,.028,.028,1.28,0,.68,0,P.black);
var floorShadeMat=new THREE.MeshStandardMaterial({color:0xfff6e8,emissive:0xffc98a,emissiveIntensity:.18,roughness:.6});
sph(floorLamp,.335,0,1.62,0,floorShadeMat);

/* coffee table */
var coffee=new THREE.Group();coffee.position.set(-0.77,0,1.9);coffee.rotation.y=Math.PI/2;coffee.scale.setScalar(1.16);room.add(coffee);
cyl(coffee,.6,.6,.04,0,.46,0,P.wood,{scale:[1.15,1,.62]});
[[-.45,-.2],[.45,-.2],[-.45,.2],[.45,.2]].forEach(function(p){cyl(coffee,.03,.026,.44,p[0],.22,p[1],P.black);});
box(coffee,.44,.055,.32,-.16,.51,.0,mat(0x8a6544,.88),{rotation:[0,.18,0]});
box(coffee,.38,.03,.27,-.15,.555,0,P.white,{rotation:[0,.18,0]});
cyl(coffee,.15,.11,.075,.36,.52,-.08,P.terra);
sph(coffee,.085,.3,.6,-.1,mat(0xe59b3c,.75));
sph(coffee,.085,.43,.6,-.04,mat(0xd97757,.75));
sph(coffee,.08,.36,.68,-.08,mat(0xf2c14e,.75));

/* plant (front right) */
var plant=new THREE.Group();plant.position.set(1.22,0,-2.95);plant.scale.setScalar(1.1);room.add(plant);
cyl(plant,.4,.3,.56,0,.29,0,P.terra);
cyl(plant,.44,.44,.09,0,.59,0,P.grey);
cyl(plant,.37,.37,.04,0,.632,0,mat(0x5a4230,1));
cyl(plant,.042,.062,.92,0,1.02,0,P.woodDark,{rotation:[0,0,.07]});
var leaves=new THREE.Group();leaves.position.set(0,1.42,0);plant.add(leaves);
for(var li=0;li<18;li++){var ang=li*2.399,rad=.2+(li%5)*.11;
  sph(leaves,.2,Math.cos(ang)*rad,Math.sin(li*1.7)*.27+(li%4)*.12,Math.sin(ang)*rad,
    li%3?P.plant:P.plantLight,{scale:[1.45,.48,.72],rotation:[Math.sin(ang)*.45,-ang,Math.cos(ang)*.35]});}
/* small plant on window sill */
cyl(room,.13,.105,.21,1.95,.6,-3.32,P.terra);
for(var lf=0;lf<7;lf++)
  sph(room,.11,1.95+Math.cos(lf*2.4)*.11,.82+(lf%3)*.06,-3.32+Math.sin(lf*2.4)*.06,
    lf%2?P.plantLight:P.plant,{scale:[1.25,.55,.65],rotation:[0,lf,.45]});
/* floor cushion */
cyl(room,.55,.6,.2,2.6,.17,.6,mat(0x93a37e,.97),{scale:[1,1,.9]});


/* brown lowboard under the window, record player, vase, wall sconce */
var lowboard=new THREE.Group();lowboard.position.set(3.15,0,-3.27);lowboard.scale.setScalar(1.16);room.add(lowboard);
box(lowboard,2.3,.46,.45,0,.32,0,P.woodDark,{rounded:true,radius:.03});
box(lowboard,2.36,.05,.5,0,.575,0,P.wood);
[-.58,0,.58].forEach(function(x){box(lowboard,.02,.34,.02,x,.32,.235,P.black,{cast:false});});
[[-1.05,-.16],[1.05,-.16],[-1.05,.16],[1.05,.16]].forEach(function(p){cyl(lowboard,.03,.025,.12,p[0],.06,p[1],P.black);});
box(lowboard,.64,.09,.5,-.62,.645,0,P.black,{rounded:true,radius:.02});
cyl(lowboard,.215,.215,.025,-.68,.7,0,mat(0x17181a,.4));
cyl(lowboard,.07,.07,.028,-.68,.702,0,P.accent);
cyl(lowboard,.012,.012,.3,-.38,.72,.14,P.metal,{rotation:[0,0,1.15]});
cyl(lowboard,.075,.1,.3,.78,.75,0,mat(0xe8e4da,.6));
for(var fl=0;fl<6;fl++){
  var fa=fl*1.05;
  cyl(lowboard,.008,.008,.34,.78+Math.cos(fa)*.05,1.02,Math.sin(fa)*.05,P.plant,{rotation:[Math.sin(fa)*.35,0,Math.cos(fa)*.35]});
  sph(lowboard,.055,.78+Math.cos(fa)*.11,1.2+(fl%3)*.045,Math.sin(fa)*.11,mat(0xf6f2e8,.85));
}
var sconceShadeMat=new THREE.MeshStandardMaterial({color:0xfff1da,emissive:0xffb066,emissiveIntensity:.85,roughness:.7});
box(room,.1,.34,.05,1.05,2.62,-3.51,P.black);
cyl(room,.02,.02,.24,1.05,2.7,-3.4,P.black,{rotation:[Math.PI/2.4,0,0]});
sph(room,.125,1.05,2.76,-3.28,sconceShadeMat,{scale:[1,1.15,1]});
var sconceLight=new THREE.PointLight(0xffc27d,.55,5,1.8);
sconceLight.position.set(1.05,2.76,-3.12);scene.add(sconceLight);

/* ---------- resident: Jolly, the Muse character ---------- */
/* Proportions measured from the reference portrait: one-piece pear-shaped
   body (width ~60% of height, wider below), fine cream fur with a soft
   silhouette (streak texture + translucent fur shells + fresnel rim, no
   glued-on balls), a large pale rounded-rectangle face high on the body
   (width ~60% of body width), prominent black dot eyes spaced half a face
   width apart, tiny smile, faint round pink cheeks low and outboard of
   the eyes, short thick tapered arms (shoulder to fingertip ~27% of
   body height, roots buried in the body so no joint or seam shows),
   and stubby feet that only peek out from under the body. No ears/tail. */
var resident=new THREE.Group();scene.add(resident);
/* Resident scaled up so the face reads at the default framing; spot
   heights, stride and hand-world offsets are scaled to match below. */
var RESIDENT_SCALE=1.18;
resident.scale.setScalar(RESIDENT_SCALE);
var body=new THREE.Group();resident.add(body);

/* fine vertical fur streaks, low contrast so the outline stays soft */
var furTex=canvasTexture(512,512,function(ctx,w,h){
  ctx.fillStyle='#ead9b8';ctx.fillRect(0,0,w,h);
  var shades=['#f2e4c6','#e7d4ae','#dfc9a0','#efe0c0','#e9d7b4','#dcc49c'];
  ctx.lineWidth=1;
  for(var i=0;i<15000;i++){
    var x=Math.random()*w,y=Math.random()*h,len=2+Math.random()*3.5;
    ctx.strokeStyle=shades[i%shades.length];
    ctx.globalAlpha=.05+Math.random()*.11;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+(Math.random()-.5)*2.4,y+len);ctx.stroke();
  }
  ctx.globalAlpha=1;
},3,2);
var furMat=new THREE.MeshStandardMaterial({color:0xfff8ea,map:furTex.texture,bumpMap:furTex.texture,bumpScale:.008,roughness:1});
var furMatPlain=mat(0xe9d7b6,1);

/* alpha streaks for the fur shells; the body variant has a bald patch at
   u~0 (front, +z) in the face's v range so shells fringe the face edge
   instead of covering it */
function furShellTexture(withFacePatch){
  return canvasTexture(256,256,function(ctx,w,h){
    ctx.fillStyle='#000';ctx.fillRect(0,0,w,h);
    ctx.strokeStyle='#fff';ctx.lineWidth=1;
    for(var i=0;i<6500;i++){
      var x=Math.random()*w,y=Math.random()*h,len=8+Math.random()*16;
      ctx.globalAlpha=.35+Math.random()*.6;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+(Math.random()-.5)*2,y+len);ctx.stroke();
    }
    ctx.globalAlpha=1;
    if(withFacePatch){
      /* face: v .50-.90 -> canvas y .10h-.50h (flipY), u within .13 of 0 */
      var grad=ctx.createLinearGradient(0,h*.04,0,h*.64);
      grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(.18,'rgba(0,0,0,1)');
      grad.addColorStop(.82,'rgba(0,0,0,1)');grad.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=grad;
      ctx.fillRect(0,h*.04,w*.14,h*.6);
      ctx.fillRect(w*.86,h*.04,w*.14,h*.6);
    }
  },withFacePatch?1:2,withFacePatch?1:1);
}
var bodyShellTex=furShellTexture(true);
var limbShellTex=furShellTexture(false);
function furShellMat(tex,i,layers){
  return new THREE.MeshStandardMaterial({
    color:0xf0dfbc,roughness:1,transparent:true,depthWrite:false,
    alphaMap:tex.texture,opacity:.3*(1-i/(layers+1))+.05});
}
function addFurShells(parent,geo,tex,layers,step){
  for(var i=1;i<=layers;i++){
    var m=new THREE.Mesh(geo,furShellMat(tex,i,layers));
    var s=1+i*step;
    m.scale.set(s,1+i*step*.55,s);
    m.renderOrder=3;
    parent.add(m);
  }
}
/* fresnel rim: lightens and softens the silhouette edge like real fur */
function furRimMat(){
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    /* the skinning chunks do nothing except on the arms */
    vertexShader:['varying vec3 vN;varying vec3 vV;','#include <skinning_pars_vertex>','void main(){',
      '#include <beginnormal_vertex>','#include <skinbase_vertex>','#include <skinnormal_vertex>',
      '#include <begin_vertex>','#include <skinning_vertex>',
      'vec4 mv=modelViewMatrix*vec4(transformed,1.0);',
      'vN=normalMatrix*objectNormal;vV=-mv.xyz;',
      'gl_Position=projectionMatrix*mv;}'].join('\n'),
    fragmentShader:'varying vec3 vN;varying vec3 vV;'+
      'void main(){float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.4);'+
      'gl_FragColor=vec4(vec3(0.98,0.94,0.85),f*0.34);}'
  });
}
function addFurRim(parent,geo,scale){
  var m=new THREE.Mesh(geo,furRimMat());
  m.scale.set(scale,1+(scale-1)*.6,scale);
  m.renderOrder=4;
  parent.add(m);
  return m;
}

/* pear-shaped body: lathe profile, wider in the lower half */
var profilePts=[[0,-.36],[.155,-.355],[.238,-.322],[.272,-.245],[.286,-.13],
  [.288,-.01],[.284,.11],[.276,.22],[.262,.315],[.238,.39],[.198,.44],[.13,.48],[0,.5]]
  .map(function(p){return new THREE.Vector2(Math.max(p[0],0),p[1]);});
var profileCurve=new THREE.SplineCurve(profilePts);
var lathePts=profileCurve.getPoints(56).map(function(p){
  return new THREE.Vector2(Math.max(p.x,0.0001),p.y);
});
var bodyGeo=new THREE.LatheGeometry(lathePts,48);
bodyGeo.scale(1.06,1,.88);
var bodyBall=new THREE.Mesh(bodyGeo,furMat);
bodyBall.castShadow=true;bodyBall.receiveShadow=true;
body.add(bodyBall);
addFurShells(body,bodyGeo,bodyShellTex,5,.007);
addFurRim(body,bodyGeo,1.028);

/* large pale face: rounded rectangle, gently domed and wrapped to the body */
var FACE={w:.4,h:.305,cy:.285,cz:.232};
function faceZ(x,yLocal){
  return FACE.cz+.018*(1-Math.pow(x/(FACE.w/2),2))-x*x/.62-yLocal*yLocal/1.4;
}
(function(){
  var w=FACE.w,h=FACE.h,r=.135,s=new THREE.Shape();
  s.moveTo(-w/2+r,-h/2);
  s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);
  s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);
  s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);
  s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);
  var geo=new THREE.ShapeGeometry(s,20);
  var pos=geo.attributes.position;
  for(var i=0;i<pos.count;i++){
    var x=pos.getX(i),y=pos.getY(i);
    pos.setZ(i,faceZ(x,y)-FACE.cz);
  }
  geo.computeVertexNormals();
  var face=new THREE.Mesh(geo,mat(0xf8e9c9,.92));
  face.position.set(0,FACE.cy,FACE.cz);
  face.rotation.x=-.05;
  body.add(face);
})();
/* Eyes are plain black dots, and must read as the eyes at a glance even
   at the default framing: bigger and near-black, the most prominent
   feature on the face, with only a pinprick highlight. */
function makeEye(x){
  var g=new THREE.Group();
  g.position.set(x,.297,faceZ(x,.012)+.004);
  body.add(g);
  var pupil=sph(g,.028,0,0,0,new THREE.MeshBasicMaterial({color:0x100d0b}),
    {scale:[1,1,.55],cast:false});
  sph(g,.005,.009,.011,.013,P.white,{cast:false});
  return{g:g,pupil:pupil};
}
var eyeL=makeEye(-.094),eyeR=makeEye(.094);
/* tiny smile + faint round cheeks. The cheeks sit well below and outboard
   of the eyes, small, round and very pale, so they can never be mistaken
   for droopy eyes next to the black dots. */
var mouth=addMesh(body,new THREE.TorusGeometry(.03,.0075,8,20,Math.PI),
  mat(0x54382a,.6),0,.247,faceZ(0,-.038)+.002,{rotation:[0,0,Math.PI],cast:false});
var yawnMouth=sph(body,.04,0,.24,faceZ(0,-.05)+.002,mat(0x9a5a50,.7),
  {scale:[.85,1.15,.35],cast:false});
yawnMouth.visible=false;
var cheekTex=canvasTexture(128,128,function(ctx,w,h){
  ctx.clearRect(0,0,w,h);
  var g=ctx.createRadialGradient(w/2,h/2,2,w/2,h/2,w/2);
  g.addColorStop(0,'rgba(244,158,148,.34)');
  g.addColorStop(.55,'rgba(244,166,156,.16)');
  g.addColorStop(1,'rgba(245,172,162,0)');
  ctx.fillStyle=g;
  ctx.fillRect(0,0,w,h);
});
[-1,1].forEach(function(side){
  var cheek=new THREE.Mesh(new THREE.PlaneGeometry(.08,.08),
    new THREE.MeshBasicMaterial({map:cheekTex.texture,transparent:true,depthWrite:false}));
  cheek.position.set(.145*side,.222,faceZ(.145*side,-.063)+.006);
  cheek.rotation.y=.45*side;
  cheek.renderOrder=2;
  body.add(cheek);
});

/* Short, thick arms, each ONE continuous skin from the shoulder to the
   rounded hand: a single smooth profile, bent at the elbow by two bones
   (upper, fore), so no joint, collar or ring shows at any angle. The
   root is buried in the body. Total length .25, about 27% of the
   standing height, in the same fur material. */
var ARM_L1=.12,ARM_L2=.13;
function armGeo(grow,growY){
  var L=ARM_L1+ARM_L2,top=.085,tip=.058,pts=[],n=48;
  for(var i=0;i<=n;i++){
    /* closer rings toward both rounded ends */
    var y=-L+(L+top)*(.5-.5*Math.cos(Math.PI*i/n));
    var r=.054+(.084-.054)*smoothstep(-L+.03,.02,y);
    if(y<-L+tip)r*=Math.sqrt(Math.max(0,1-Math.pow((-L+tip-y)/tip,2)));
    if(y>0)r*=Math.sqrt(Math.max(0,1-Math.pow(y/top,2)));
    pts.push(new THREE.Vector2(Math.max(r,.0001),y));
  }
  var geo=new THREE.LatheGeometry(pts,28),p=geo.attributes.position,uv=geo.attributes.uv,si=[],sw=[];
  for(var k=0;k<p.count;k++){
    var w=smoothstep(ARM_L1-.055,ARM_L1+.055,-p.getY(k));
    si.push(0,1,0,0);sw.push(1-w,w,0,0);uv.setY(k,uv.getY(k)*2);
  }
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4));
  geo.scale(grow,growY,.9*grow);
  return geo;
}
function makeArm(side){
  var shoulder=new THREE.Vector3(.235*side,.035,.01);
  var upper=new THREE.Bone(),fore=new THREE.Bone();
  upper.position.copy(shoulder);fore.position.copy(shoulder);fore.position.y-=ARM_L1;
  body.add(upper);body.add(fore);
  var skel=new THREE.Skeleton([upper,fore],[new THREE.Matrix4(),new THREE.Matrix4().makeTranslation(0,ARM_L1,0)]);
  function skin(geo,mat,order){
    var m=new THREE.SkinnedMesh(geo,mat);
    m.bind(skel,new THREE.Matrix4());m.frustumCulled=false;m.renderOrder=order||0;
    body.add(m);return m;
  }
  skin(armGeo(1,1),furMat).castShadow=true;
  for(var i=1;i<=3;i++)skin(armGeo(1+i*.04,1+i*.012),furShellMat(limbShellTex,i,3),3);
  skin(armGeo(1.06,1.02),furRimMat(),4);
  return{side:side,shoulder:shoulder,upper:upper,fore:fore,skel:skel};
}
var armL=makeArm(-1),armR=makeArm(1);
armL.base=armL.shoulder.clone();armR.base=armR.shoulder.clone();
var DOWN_VEC=new THREE.Vector3(0,-1,0),_dir=new THREE.Vector3(),
    _pole=new THREE.Vector3(),_elbow=new THREE.Vector3(),_hand=new THREE.Vector3();
/* Two-bone IK: the pose supplies a hand target and an elbow *pole hint*
   (direction only). Segment lengths are fixed, so arms can never
   stretch, thin out, or bend the wrong way. When reaching for things the
   hand stops just short of full extension; walking and standing with the
   arms down, st straightens the elbow to 0 degrees. Every pose target is placed within
   the short arms' comfortable reach; props and spots were moved closer
   to the body instead of letting the arm reach for them. */
function aimArm(arm,elbowHint,handTarget,st){
  _hand.copy(handTarget).sub(arm.shoulder);
  var d=clamp(_hand.length(),.07,ARM_L1+ARM_L2-.01);
  if(st>0){ /* straighten by the elbow angle (not the reach), so the elbow does not jump */
    var LL=ARM_L1*ARM_L1+ARM_L2*ARM_L2,PP=2*ARM_L1*ARM_L2;
    d=Math.sqrt(LL+PP*Math.cos(Math.acos(clamp((d*d-LL)/PP,-1,1))*(1-st)));
  }
  _dir.copy(_hand).normalize();
  _hand.copy(arm.shoulder).addScaledVector(_dir,d);
  var a=(ARM_L1*ARM_L1-ARM_L2*ARM_L2+d*d)/(2*d);
  var h=Math.sqrt(Math.max(ARM_L1*ARM_L1-a*a,0));
  _pole.copy(elbowHint).sub(arm.shoulder);
  _pole.addScaledVector(_dir,-_pole.dot(_dir));
  if(_pole.lengthSq()<1e-6)_pole.set(arm.side,0,-.3);
  _pole.normalize();
  _elbow.copy(arm.shoulder).addScaledVector(_dir,a).addScaledVector(_pole,h);
  _dir.copy(_elbow).sub(arm.shoulder).normalize();
  arm.upper.quaternion.setFromUnitVectors(DOWN_VEC,_dir);
  arm.upper.scale.set(1,1,1);
  arm.fore.position.copy(_elbow);
  _dir.copy(_hand).sub(_elbow).normalize();
  /* bend on from the upper arm, so the skin never twists at the elbow */
  _pole.copy(_elbow).sub(arm.shoulder).normalize();
  arm.fore.quaternion.setFromUnitVectors(_pole,_dir).multiply(arm.upper.quaternion);
  arm.fore.scale.set(1,1,1);
  if(!arm.handPos)arm.handPos=new THREE.Vector3();
  arm.handPos.copy(_hand);
}
/* Feet are single tapered stubs, not a leg plus a foot: a lathe that is
   wide and flat at the sole, narrows upward, and disappears into the
   body's underside. Standing, only the toe end peeks out from under
   the belly; walking, the same stub shuffles in small steps and no
   leg ever emerges from the body. Same fur as the body. */
function makeFoot(side){
  var f=new THREE.Group();f.position.set(.14*side,-.43,.03);body.add(f);
  var pts=[[0,0],[.052,0],[.078,.018],[.086,.05],[.08,.09],[.066,.13],
    [.045,.165],[0,.185]]
    .map(function(q){return new THREE.Vector2(q[0],q[1]);});
  var curve=new THREE.SplineCurve(pts);
  var lathe=curve.getPoints(36).map(function(q){
    return new THREE.Vector2(Math.max(q.x,.0001),q.y);
  });
  var geo=new THREE.LatheGeometry(lathe,26);
  geo.scale(.96,1,1.28);
  var mesh=new THREE.Mesh(geo,furMat);
  mesh.castShadow=true;mesh.receiveShadow=true;f.add(mesh);
  addFurShells(f,geo,limbShellTex,3,.04);
  addFurRim(f,geo,1.06);
  return{group:f,side:side};
}
var footL=makeFoot(-1),footR=makeFoot(1);

/* things that are taken in the hands (each has its place in the room, see HELD) */
/* Open book in reader space: page faces (with text lines) point toward -z,
   i.e. toward the character's face; covers and spine face outward (+z). */
function makeBook(){
  var g=new THREE.Group();
  var coverMat=mat(0xb06a5a,.88),pageMat=mat(0xfdf6e8,.92),lineMat=mat(0x9a8d7c,.85);
  function panel(side){ /* side -1 left, +1 right; pivot at the spine */
    var pg=new THREE.Group();g.add(pg);
    box(pg,.32,.44,.024,side*.16,0,.02,coverMat);          /* cover, outer side */
    box(pg,.295,.415,.014,side*.152,0,-.002,pageMat);      /* page block, reader side */
    for(var i=0;i<7;i++)
      box(pg,.2,.011,.004,side*.152,.14-i*.045,-.012,lineMat,{cast:false});
    return pg;
  }
  var panelL=panel(-1),panelR=panel(1);
  var spine=cyl(g,.032,.032,.45,0,0,.035,mat(0x8c4258,.88)); /* spine, facing outward */
  /* crescent motif on the outer cover so the cover side reads clearly */
  var coverTex=canvasTexture(160,220,function(ctx,w,h){
    ctx.fillStyle='#a6536d';ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#ffe7ae';ctx.beginPath();ctx.arc(88,84,34,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#a6536d';ctx.beginPath();ctx.arc(106,72,30,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#fff3d6';
    [[34,44],[126,140],[44,168],[118,36]].forEach(function(pt){
      ctx.beginPath();ctx.arc(pt[0],pt[1],4,0,Math.PI*2);ctx.fill();});
    ctx.fillRect(34,188,92,5);
  });
  addMesh(panelR,new THREE.PlaneGeometry(.27,.4),
    new THREE.MeshStandardMaterial({map:coverTex.texture,roughness:.88}),
    .16,0,.034,{cast:false});
  /* flipping page: pivots at spine, lifts toward the reader (-z) */
  var page=new THREE.Group();page.position.set(0,0,-.014);g.add(page);
  box(page,.29,.41,.005,.148,0,0,pageMat);
  for(var i=0;i<7;i++){
    box(page,.19,.011,.003,.148,.135-i*.045,-.005,lineMat,{cast:false});
    box(page,.19,.011,.003,.148,.135-i*.045,.005,lineMat,{cast:false});
  }
  /* a = angle of each cover (BOOK_OPEN .. BOOK_SHUT); flip 0..1 = the loose page from the right half to the left half,
     always between the two covers, so it is shut in with them */
  g.userData.set=function(a,flip){
    panelL.rotation.y=-a;panelR.rotation.y=a;
    page.rotation.y=lerp(a,Math.PI-a,flip);
    spine.position.z=lerp(.035,.004,(a-BOOK_OPEN)/(BOOK_SHUT-BOOK_OPEN));
  };
  g.userData.set(BOOK_OPEN,0);
  return g;
}
var BOOK_OPEN=.2,BOOK_SHUT=Math.PI/2;
var phoneProp=new THREE.Group();
box(phoneProp,.17,.32,.025,0,0,0,P.black,{rounded:true,radius:.02});
var phoneScreenTex=canvasTexture(128,240,function(ctx,w,h){
  var g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#7fb6d9');g.addColorStop(1,'#c9a7d9');
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  ctx.fillStyle='rgba(255,255,255,.9)';
  for(var i=0;i<5;i++){ctx.beginPath();ctx.roundRect(12,26+i*42,w-24-(i%2)*34,26,9);ctx.fill();}
});
addMesh(phoneProp,new THREE.PlaneGeometry(.15,.3),new THREE.MeshBasicMaterial({map:phoneScreenTex.texture}),0,0,.015,{cast:false});
phoneProp.scale.setScalar(.9*RESIDENT_SCALE);floorG[1].add(phoneProp);
/* watering can: spout points forward (+z local) so it pours away from the body */
var canProp=new THREE.Group();
var canMat=mat(0x7fae9e,.55,.25),canMat2=mat(0x6b9a8a,.55,.25);
cyl(canProp,.125,.145,.23,0,0,0,canMat);
cyl(canProp,.07,.09,.05,0,.135,0,canMat2);
cyl(canProp,.024,.04,.3,0,.055,.19,canMat,{rotation:[1.02,0,0]});
sph(canProp,.055,0,.125,.3,canMat2,{scale:[1,.72,1]});
addMesh(canProp,new THREE.TorusGeometry(.105,.017,10,24,Math.PI),canMat2,0,.11,-.02,{rotation:[0,Math.PI/2,0]});
var canTip=new THREE.Object3D();canTip.position.set(0,.12,.32);canProp.add(canTip);
canProp.scale.setScalar(.85*RESIDENT_SCALE);floorG[1].add(canProp);
var bagProp=new THREE.Group();
box(bagProp,.2,.3,.13,0,0,0,mat(0xc98a4b,.9),{rounded:true,radius:.03});
box(bagProp,.2,.07,.135,0,.13,0,mat(0xa96f38,.9),{rounded:true,radius:.02});
sph(bagProp,.045,0,-.02,.07,mat(0x8a5a38,.9),{scale:[1,1,.4],cast:false});
bagProp.scale.setScalar(.9);bagProp.position.set(.17,-.05,.24);body.add(bagProp);
/* the food bag stays on the floor beside the bowl between two feedings (world position) */
var bagFloor={on:true,x:3.49,z:-1.22};
/* the one mug of the room: it stands on the desk or on the sofa arm, and Jolly carries it from one place to the other */
function makeMug(){
  var g=new THREE.Group();
  cyl(g,.085,.07,.16,0,0,0,P.accent);
  cyl(g,.072,.072,.012,0,.082,0,mat(0x6b4630,.5));
  /* a D-shaped handle on the +x side: the hand holds its outer middle */
  addMesh(g,new THREE.TorusGeometry(.05,.011,10,22,Math.PI),P.accent,.078,0,0,{rotation:[0,0,-Math.PI/2]});
  g.scale.setScalar(RESIDENT_SCALE);floorG[1].add(g);return g;
}
var MUG_REST={
  /* the handle points toward the hand that takes the cup */
  desk:{x:-3.66,y:-.16+1.105*1.16+.08*RESIDENT_SCALE,z:-.5,yaw:.75},
  sofa:{x:-1.84,y:1.09*1.16+.08*RESIDENT_SCALE,z:.64,yaw:-.85}
};
var MUG_GRIP_X=.128; /* handle grip point in the cup's own frame (outer middle of the handle) */
var mugObj=makeMug();
var mugAt='sofa'; /* where the cup stands ('desk' / 'sofa'); while it is in the hand, where it was taken from */
var mugGrip=false; /* true while the right hand holds the cup */
/* the book of the sofa: it lies shut on the seat beside Jolly, between the two sitting places, with its open edge toward him,
   and is the one he reads (world space). bookT = seconds into taking it up: 0 = lying there, BOOK_T = open in both hands;
   setting it down runs the same way back. */
var BOOK_REST={x:-1.80,y:1.002,z:2.047,q:new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().makeBasis(new THREE.Vector3(0,-1,0),new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,1)))};
var BOOK_T=2.5,BOOK_GRIP=.55,BOOK_LAP=1.55,BOOK_SIZE=.8;
var bookT=0,bookFlip=0,bookSnap=false;
var sofaBook=makeBook();sofaBook.scale.setScalar(BOOK_SIZE*RESIDENT_SCALE);floorG[1].add(sofaBook);
sofaBook.userData.set(BOOK_SHUT,0);
sofaBook.position.set(BOOK_REST.x,BOOK_REST.y,BOOK_REST.z);sofaBook.quaternion.copy(BOOK_REST.q);
/* the phone, the watering can and the book of the shelf: each lies at its place (world space) until Jolly takes it and is put
   back there. t = seconds into taking it up: 0 = at its place, end = held for use; putting it back runs the same way back. */
var shelfBook=makeBook();shelfBook.scale.setScalar(BOOK_SIZE*RESIDENT_SCALE);floorG[1].add(shelfBook);
shelfBook.userData.set(BOOK_SHUT,0);
function yawPitch(y,p){return new THREE.Quaternion().setFromEuler(new THREE.Euler(p,y,0,'YXZ'));}
var HELD={
  /* on the cushion, at Jolly's left side, screen up */
  phone:{act:'phone',obj:phoneProp,t:0,grip:.5,end:1.5,rest:new THREE.Vector3(2.829,.2833,.386),q:yawPitch(-Math.PI/2-.3+Math.PI,-Math.PI/2)},
  /* on the floor in front of the plant, at Jolly's left side */
  can:{act:'water',obj:canProp,t:0,grip:.65,end:3.3,rest:new THREE.Vector3(1.80,.176,-2.41),q:yawPitch(-2.944-.6,0)},
  /* in the lowest row of the bookshelf, spine outward */
  shelf:{act:'bookshelf',obj:shelfBook,t:0,grip:.5,end:5.25,rest:new THREE.Vector3(-4.334,.3933,.9692),q:yawPitch(Math.PI/2,0)}
};
var heldSnap=false,yawnShown=0;
Object.keys(HELD).forEach(function(k){HELD[k].obj.position.copy(HELD[k].rest);HELD[k].obj.quaternion.copy(HELD[k].q);});
(function(){var r=MUG_REST[mugAt];mugObj.position.set(r.x,r.y,r.z);mugObj.rotation.set(0,r.yaw,0);})();

/* Zzz + music notes */
function textSprite(ch,color,size){
  var t=canvasTexture(128,128,function(ctx){
    ctx.clearRect(0,0,128,128);ctx.font='800 84px sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(ch,64,68);
  });
  var s=new THREE.Sprite(new THREE.SpriteMaterial({map:t.texture,transparent:true,opacity:0,depthWrite:false}));
  s.scale.set(size,size,1);scene.add(s);return s;
}
var zzz=[textSprite('Z','rgba(150,175,235,.95)',.26),textSprite('Z','rgba(150,175,235,.95)',.34),textSprite('Z','rgba(150,175,235,.95)',.44)];
var notes=[textSprite('♪','rgba(224,138,60,.95)',.3),textSprite('♪','rgba(120,170,200,.95)',.36),textSprite('♫','rgba(180,130,200,.95)',.4)];
var hearts=[textSprite('♥','rgba(240,120,140,.95)',.24),textSprite('♥','rgba(245,150,165,.95)',.3),textSprite('♥','rgba(235,105,130,.95)',.36)];
/* startled: a mark over the head; in a hurry: two drops of sweat beside it */
var bangMark=textSprite('!','rgba(226,66,56,.98)',.46);
var sweat=[0,1].map(function(){
  var s=new THREE.Mesh(new THREE.SphereGeometry(.028,10,8),new THREE.MeshBasicMaterial({color:0x8fd4f5,transparent:true,opacity:0,depthWrite:false}));
  s.scale.set(.8,1.5,.8);s.visible=false;scene.add(s);return s;
});
function updateTaskMarks(){
  var y=FY[resFloor]+residentPos.y,c=Math.cos(residentRotY),n=Math.sin(residentRotY),t=state.clock;
  bangMark.material.opacity=Math.min(1,task.bang/.2);
  bangMark.visible=task.bang>0&&jollyShown();
  bangMark.position.set(residentPos.x,y+.86+(.5-task.bang)*.12,residentPos.z);
  var moving=rushing()&&(state.phase==='walk'||state.phase==='stairs');
  sweat.forEach(function(s,i){
    var op=moving?.9:(i===1&&task.phase==='work'&&task.t<4?.9*(1-smoothstep(2.5,4,task.t)):0),
        ph=moving?(t*2.3+i*.5)%1:.3,side=(i?1:-1)*(.4+ph*.08),fwd=.08;
    s.material.opacity=op*(moving?1-smoothstep(.7,1,ph):1);
    s.visible=op>0&&jollyShown();
    s.position.set(residentPos.x+c*side+n*fwd,y+.4-ph*.14,residentPos.z-n*side+c*fwd);
  });
}
/* the small jump of surprise */
function taskHop(){return task.phase==='alert'&&state.phase==='action'?.06*Math.sin(Math.PI*clamp(task.t/RUSH.alertAction,0,1)):
  task.phase==='alert'&&state.phase==='walk'?.06*Math.sin(Math.PI*clamp(task.t/RUSH.alertWalk,0,1)):0;}
/* what a task does to the pose */
function taskPose(d){
  if(task.phase==='alert'){
    var lying=state.phase==='action'&&!!state.spot&&state.spot.foot==='lie';
    if((state.phase==='walk'||state.phase==='action')&&!lying&&!KIT.hold&&!mugGrip){
      d.handL.set(-.34,.2,.1);d.handR.set(.34,.2,.1);d.elbowL.set(-.42,.02,-.04);d.elbowR.set(.42,.02,-.04);
      d.hwL=d.hwR=null;d.stL=d.stR=0;d.eye=1;
    }
  }else if(task.phase==='work'&&task.t<4&&state.phase==='action')d.leanX=.17;
  else if(task.phase==='done'&&state.phase==='action'){
    d.hwL=d.hwR=null;d.leanX=-.07;d.eye=.35;
    d.handL.set(-.27,-.15,.16);d.handR.set(.27,-.15,.16);d.elbowL.set(-.38,-.1,-.06);d.elbowR.set(.38,-.1,-.06);
    d.squash=1+Math.sin(Math.PI*clamp(task.t/1.4,0,1))*.035;
  }
  return d;
}
/* watering droplets */
var dropCount=70,dropPos=new Float32Array(dropCount*3),dropVel=[];
for(var di=0;di<dropCount;di++){dropPos[di*3+1]=-10;dropVel.push([0,0,0]);}
var dropGeo=new THREE.BufferGeometry();
dropGeo.setAttribute('position',new THREE.BufferAttribute(dropPos,3));
var drops=new THREE.Points(dropGeo,new THREE.PointsMaterial({color:0x7fc4e8,size:.045,transparent:true,opacity:.85,depthWrite:false}));
floorG[1].add(drops);
/* dust motes in sunlight */
var moteCount=80,motePos=new Float32Array(moteCount*3);
for(var mi=0;mi<moteCount;mi++){
  motePos[mi*3]=1.4+((mi*37)%300)/100;
  motePos[mi*3+1]=.3+((mi*53)%330)/100;
  motePos[mi*3+2]=-3.3+((mi*71)%360)/100;
}
var moteGeo=new THREE.BufferGeometry();
moteGeo.setAttribute('position',new THREE.BufferAttribute(motePos,3));
var motes=new THREE.Points(moteGeo,new THREE.PointsMaterial({color:0xfff2d0,size:.035,transparent:true,opacity:.35,depthWrite:false,blending:THREE.AdditiveBlending}));
floorG[1].add(motes);

/* toy ball for playing with the puppy; rests on the rug when idle */
var ballProp=new THREE.Group();floorG[1].add(ballProp);
sph(ballProp,.125,0,0,0,mat(0xd9554a,.55));
addMesh(ballProp,new THREE.TorusGeometry(.125,.025,10,28),P.white,0,0,0,{rotation:[Math.PI/2.6,.4,0],cast:false});
/* the ball rests on the floor within arm's reach of the play seat (right side, a little ahead) */
var BALL_LAT=-.52,BALL_FWD=.30; /* left of the play seat (the right side lies on the only way east) */
var BALL_HOME=(function(){var p=sideOf(.9,-.35,1.35,BALL_LAT,BALL_FWD);return{x:p.x,y:ballRest(p.x,p.z),z:p.z};})();
ballProp.position.set(BALL_HOME.x,BALL_HOME.y,BALL_HOME.z);
/* food bowl next to the water bowl; Jolly pours the kibble onto what is left in it */
var FOOD_BOWL={x:4.15,z:-1.75};
var kibble=new THREE.Group();
(function(){
  var bowl=new THREE.Group();bowl.position.set(FOOD_BOWL.x,0,FOOD_BOWL.z);bowl.scale.setScalar(1.35);floorG[0].add(bowl);
  cyl(bowl,.2,.145,.12,0,.06,0,mat(0xc07a3e,.6,.2));
  cyl(bowl,.17,.17,.02,0,.105,0,mat(0xa96a34,.7));
  kibble.position.set(0,.1,0);bowl.add(kibble);
  cyl(kibble,.155,.13,.055,0,.02,0,mat(0x7a4c2a,.95));
  for(var i=0;i<14;i++){
    var a=i*2.4,r=.04+(i%4)*.032;
    sph(kibble,.026,Math.cos(a)*r,.055+(i%3)*.012,Math.sin(a)*r,mat(i%2?0x8a5a34:0x6e4426,.95),{cast:false});
  }
  kibble.scale.setScalar(.001);
  var dish=new THREE.Group();dish.position.set(2.3,.06,-2.85);floorG[0].add(dish);
  cyl(dish,.11,.085,.05,0,.025,0,bowl.children[0].material);
  cyl(dish,.092,.092,.012,0,.047,0,bowl.children[1].material);
  for(var j=0;j<9;j++){
    var b=j*2.4,q=.015+(j%3)*.026;
    sph(dish,.016,Math.cos(b)*q,.058+(j%2)*.006,Math.sin(b)*q,kibble.children[1+j%2].material,{cast:false});
  }
})();

/* ---------- spots, colliders & pathfinding ---------- */
/* Every piece of furniture has an AABB collider [x1,z1,x2,z2,topY].
   Walking uses A* on a grid blocked by colliders inflated by the body
   radius, then line-of-sight smoothing tested against the same inflated
   boxes, so the walking path can never pass through furniture.
   Sitting/lying spots are reached by an explicit mount arc from a free
   approach point (and left by the reverse arc), never by walking through. */
var BODY_R=.42,CARRY_R=.52;
function col(a,tag){a.tag=tag;return a;}
/* second floor */
var COLLIDERS=[
  [-4.84,-2.46,-3.56,-0.20,1.12],  /* desk (west wall) */
  col([-3.82,-1.68,-2.68,-0.62,1.16],'chair'),  /* office chair (armrests) */
  col([-2.99,-1.56,-2.81,-0.74,1.42],'chair'),  /* chair back (east side) */
  [-4.77,.13,-4.23,1.37,3.05],     /* bookshelf */
  [0.74,-3.43,1.70,-2.47,.75],     /* plant pot */
  [1.78,-3.56,4.52,-2.98,.72],     /* lowboard under window */
  [-2.62,.38,-1.38,3.42,1.28],     /* sage sofa (arms/base), faces east */
  [-2.62,.59,-2.30,3.21,1.68],     /* sofa back (west side) */
  [-1.36,2.69,-0.44,3.61,.92],     /* side table */
  [-1.20,1.10,-0.34,2.70,.58],     /* wood low table */
  col([3.80,-0.05,4.50,.70,.09],'lamp'),  /* globe floor lamp: the low base (the shade is far above the body) */
  [2.0,0.0,3.2,1.2,.31],           /* floor cushion */
  [-4.62,1.98,-3.58,3.02,2.1]      /* cat tower */
];
var DOG_FOOD_BOX=[3.89,-2.01,4.41,-1.49,.17],DOG_WATER_BOX=[3.94,-2.61,4.46,-2.09,.16],DOG_BED_BOX=[-1.54,.66,-.46,1.74,.26];
/* ground floor */
var COLLIDERS_1F=[
  [-4.87,-3.2,-3.95,-2.36,1.95],   /* fridge */
  [-4.87,-1.9,-4.2,1.6,.64],       /* sink counter */
  [-2.70,.1,-1.95,2.1,.64],        /* work counter with the stove */
  [.65,1.2,1.75,2.3,.74],          /* dining table */
  [.08,1.5,.58,2.0,.44],           /* chair */
  [1.87,1.55,2.27,1.95,.44],       /* stool */
  [1.6,-3.56,3.4,-3.1,.6],         /* shelf under the window */
  DOG_FOOD_BOX,DOG_WATER_BOX
];
/* third floor */
var COLLIDERS_3F=[
  [-4.81,.21,-1.99,2.19,.88],      /* bed */
  [-4.87,-.40,-4.23,.08,.62],      /* bedside table */
  [-4.87,-3.3,-4.1,-1.7,2.2],      /* wardrobe */
  [1.7,-3.5,4.3,-2.95,.5],         /* bench */
  DOG_BED_BOX
];
var WALK_BOUNDS={x1:-4.55,x2:4.6,z1:-3.2,z2:3.25};
function distToCollider(x,z,c){
  var dx=Math.max(c[0]-x,0,x-c[2]),dz=Math.max(c[1]-z,0,z-c[3]);
  return Math.hypot(dx,dz);
}
/* things lying on the floor (the ball's place, the food bag's place and the watering can's place) that the walking route goes around */
var BALL_PROP={x:BALL_HOME.x,z:BALL_HOME.z,r:.5,rd:.28},NO_PROP={x:0,z:0,r:0,rd:0};
var FLOOR_PROPS=[BALL_PROP,{x:HELD.can.rest.x,z:HELD.can.rest.z,r:.56,rd:.41}]; /* r: keep-out for the resident, rd: for the puppy */
var STAIR_PROP={x:STAIR.x,z:STAIR.z,r:1.51,rd:1.41};
/* where the charging plate of the floor cleaner lies, the same on every floor */
var DOCK={x:4.25,z:2.75},DOCK_PROP={x:DOCK.x,z:DOCK.z,r:.5,rd:.42};
/* room Jolly needs for a thing: in front of the bookshelf to turn round with the book and to open it, and round the watering can to
   take it and set it down. The puppy keeps out of it (its body line at least `d` from the middle) from the moment Jolly sets out
   for the thing until it is back in its place */
var THING_ROOMS=[{act:'bookshelf',spot:'shelf',x:-3.85,z:1.02,d:.72,r:0,rd:0},{act:'water',spot:'plant',x:HELD.can.rest.x+.04,z:HELD.can.rest.z-.02,d:.58,r:0,rd:0}];
THING_ROOMS.forEach(function(q){FLOOR_PROPS.push(q);});
FLOOR_PROPS.push(STAIR_PROP,DOCK_PROP);
function roomDue(q){
  return state.action===q.act&&state.spotKey===q.spot&&state.phase!=='mount'||state.phase==='exit'&&state.pending===q.act;
}
function isFree(x,z,r){
  if(x<WALK_BOUNDS.x1||x>WALK_BOUNDS.x2||z<WALK_BOUNDS.z1||z>WALK_BOUNDS.z2)return false;
  for(var i=0;i<COLLIDERS.length;i++)if(distToCollider(x,z,COLLIDERS[i])<r)return false;
  for(var k=0;k<FLOOR_PROPS.length;k++){var pr=r>.3?FLOOR_PROPS[k].r:(FLOOR_PROPS[k].rd||0);if(pr>0&&Math.hypot(x-FLOOR_PROPS[k].x,z-FLOOR_PROPS[k].z)<pr)return false;}
  return true;
}
/* exact segment vs inflated AABB (slab test) */
function segmentHitsBox(ax,az,bx,bz,c,r){
  var x1=c[0]-r,x2=c[2]+r,z1=c[1]-r,z2=c[3]+r;
  var dx=bx-ax,dz=bz-az,t0=0,t1=1,t;
  if(Math.abs(dx)<1e-9){if(ax<x1||ax>x2)return false;}
  else{
    var ta=(x1-ax)/dx,tb=(x2-ax)/dx;if(ta>tb){t=ta;ta=tb;tb=t;}
    t0=Math.max(t0,ta);t1=Math.min(t1,tb);if(t0>t1)return false;
  }
  if(Math.abs(dz)<1e-9){if(az<z1||az>z2)return false;}
  else{
    var tc=(z1-az)/dz,td=(z2-az)/dz;if(tc>td){t=tc;tc=td;td=t;}
    t0=Math.max(t0,tc);t1=Math.min(t1,td);if(t0>t1)return false;
  }
  return true;
}
function segmentClear(a,b,r){
  for(var i=0;i<COLLIDERS.length;i++)
    if(segmentHitsBox(a[0],a[1],b[0],b[1],COLLIDERS[i],r))return false;
  for(var k=0;k<FLOOR_PROPS.length;k++){
    var p=FLOOR_PROPS[k],pr=r>.3?p.r:(p.rd||0);if(pr<=0)continue;
    var dx=b[0]-a[0],dz=b[1]-a[1],L2=dx*dx+dz*dz;
    var u=L2>1e-9?clamp(((p.x-a[0])*dx+(p.z-a[1])*dz)/L2,0,1):0;
    if(Math.hypot(a[0]+dx*u-p.x,a[1]+dz*u-p.z)<pr)return false;
  }
  return true;
}
/* A* over a 0.12m grid */
var GRID={x0:-4.62,z0:-3.3,cell:.12,nx:78,nz:57};
function cellCenter(i,j){return[GRID.x0+(i+.5)*GRID.cell,GRID.z0+(j+.5)*GRID.cell];}
function buildGrid(radius){
  var g=[];
  for(var j=0;j<GRID.nz;j++){g.push([]);
    for(var i=0;i<GRID.nx;i++){var c=cellCenter(i,j);
      g[j].push(!isFree(c[0],c[1],radius));}}
  return g;
}
var gridBlocked=buildGrid(BODY_R+.02);
var gridBlockedDog=buildGrid(.27);
/* the ball's keep-out goes where the ball lies (none while it is in a hand, a mouth or the air) */
var BALL_KEEP=.5,BALL_KEEP_NEAR=.38;
function setBallProp(x,z,r,rd){
  var p=BALL_PROP;
  if(Math.abs(p.x-x)<.01&&Math.abs(p.z-z)<.01&&p.r===r&&p.rd===rd)return false;
  p.x=x;p.z=z;p.r=r;p.rd=rd;
  onFloor(1,function(){gridBlocked=buildGrid(BODY_R+.02);gridBlockedDog=buildGrid(.27);});
  return true;
}
function nearestFreeCell(x,z,blocked){
  blocked=blocked||gridBlocked;
  var bi=-1,bj=-1,bd=1e9;
  for(var j=0;j<GRID.nz;j++)for(var i=0;i<GRID.nx;i++){
    if(blocked[j][i])continue;
    var c=cellCenter(i,j),d=Math.hypot(c[0]-x,c[1]-z);
    if(d<bd){bd=d;bi=i;bj=j;}
  }
  return[bi,bj];
}
function findPath(fromXZ,toXZ,radius){
  radius=radius||BODY_R-.02;
  var blocked=radius<.3?gridBlockedDog:gridBlocked;
  if(segmentClear(fromXZ,toXZ,radius))return[toXZ.slice()];
  var start=nearestFreeCell(fromXZ[0],fromXZ[1],blocked);
  var goal=nearestFreeCell(toXZ[0],toXZ[1],blocked);
  var key=function(i,j){return j*GRID.nx+i;};
  var open=[start],came={},gscore={},seen={};
  gscore[key(start[0],start[1])]=0;
  var dirs=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1],[1,1,1.414],[1,-1,1.414],[-1,1,1.414],[-1,-1,1.414]];
  var found=false,guard=0,bestCell=start,bestH=1e18;
  while(open.length&&guard++<6000){
    var bestI=0,bestF=1e18;
    for(var oi=0;oi<open.length;oi++){
      var oc=open[oi],f=(gscore[key(oc[0],oc[1])]||0)+
        Math.hypot(oc[0]-goal[0],oc[1]-goal[1]);
      if(f<bestF){bestF=f;bestI=oi;}
    }
    var cur=open.splice(bestI,1)[0];
    var ch=Math.hypot(cur[0]-goal[0],cur[1]-goal[1]);
    if(ch<bestH){bestH=ch;bestCell=cur;}
    if(cur[0]===goal[0]&&cur[1]===goal[1]){found=true;break;}
    if(seen[key(cur[0],cur[1])])continue;
    seen[key(cur[0],cur[1])]=true;
    for(var di=0;di<dirs.length;di++){
      var ni=cur[0]+dirs[di][0],nj=cur[1]+dirs[di][1];
      if(ni<0||nj<0||ni>=GRID.nx||nj>=GRID.nz||blocked[nj][ni])continue;
      if(dirs[di][2]>1&&(blocked[cur[1]][ni]||blocked[nj][cur[0]]))continue;
      var ng=(gscore[key(cur[0],cur[1])]||0)+dirs[di][2];
      var nk=key(ni,nj);
      if(gscore[nk]===undefined||ng<gscore[nk]){
        gscore[nk]=ng;came[nk]=cur;open.push([ni,nj]);
      }
    }
  }
  var pts=[];
  var endCell=found?goal:bestCell; /* unreachable target: stop at closest reachable cell */
  if(endCell===start||came[key(endCell[0],endCell[1])]){
    var c=endCell,chain=[c];
    while(came[key(c[0],c[1])]){c=came[key(c[0],c[1])];chain.unshift(c);}
    pts=chain.map(function(cell){return cellCenter(cell[0],cell[1]);});
  }
  if(found)pts.push(toXZ.slice());
  /* line-of-sight smoothing: greedily take the farthest point reachable
     by a segment tested clear of every inflated collider */
  var all=[fromXZ.slice()].concat(pts),smooth=[],ai=0;
  while(ai<all.length-1){
    var aj=ai+1;
    for(var cand=all.length-1;cand>ai+1;cand--){
      if(segmentClear(all[ai],all[cand],radius)){aj=cand;break;}
    }
    smooth.push(all[aj]);ai=aj;
  }
  return smooth;
}
/* spots: pos = body centre while acting, approach = free floor point,
   mount = arc waypoints [x,y,z,arcHeight] from approach to pos */
var SPOTS={
  /* mode 'back': stand at `stand` with the back to the seat, crouch, hop
     backwards onto the seat; 'front': hop forward onto `edge`, then sit or
     lie down; 'floor': lower to the floor. seatTop = surface the feet rest on */
  desk:{pos:[-3.24,1.171,-1.15],approach:[-3.0,-0.05],stand:[-3.2,-0.42],rotY:-Math.PI/2,seatFace:0,
    foot:'sit',group:'desk',mode:'back',seatTop:.741,hopArc:.32,swivel:true,
    carry:{approach:[-3.15,0],stand:[-3.15,0],hopArc:.5}}, /* with the cup in the hand: clear of the desk side and the seat */
  sofa:{pos:[-1.88,1.40,1.33],approach:[-0.7,0.62],stand:[-1.04,.74],rotY:Math.PI/2+.08,
    foot:'sit',group:'sofa',mode:'back',seatTop:.969,footZ:.2,hopArc:.78,ctrl:[-1.0,1.45],late:true,backFace:Math.PI/2+.08,
    carry:{stand:[-.94,.74]}},
  sofaNap:{pos:[-1.88,1.41,2.47],via:'sofa',approach:[-0.7,0.62],rotY:Math.PI/2-.05,
    foot:'sit',group:'sofa',mode:'back',seatTop:.969,footZ:.2,backFace:Math.PI/2+.08},
  window:{pos:[3.0,.565,-2.55],approach:[3.0,-2.55],rotY:Math.PI,foot:'stand'},
  sun:{pos:[3.0,.49,-2.2],approach:[3.0,-2.2],rotY:.12,foot:'sitfloor',mode:'floor'},
  shelf:{pos:[-3.85,.565,.55],approach:[-3.85,.55],rotY:-Math.PI/2,foot:'stand'}, /* the book comes out past the right side of the body */
  plant:{pos:[1.434,.565,-1.88],approach:[1.434,-1.88],rotY:-2.944,foot:'stand'}, /* room for the can between the body and the pot */
  lamp:{pos:[4.5,.565,1.045],approach:[4.5,1.045],rotY:2.92,foot:'stand'}, /* outside the lamp base's keep-out (base edge .70 + body .34), so leaving it needs no push */
  /* edge: standing on the sheet at the side of the bed, mid: in the middle in front of the pillow, sit: sitting there with the feet under the duvet */
  bed:{floor:2,pos:[-3.8,1.0,1.2],approach:[-3.8,2.70],stand:[-3.8,2.62],edge:[-3.8,1.213,1.87],mid:[-3.8,1.213,1.2],sit:[-3.8,1.12,1.2],rotY:Math.PI/2,
    foot:'lie',group:'bed',mode:'front',seatTop:.708,hopArc:.24},
  bedSit:{floor:2,pos:[-4.07,1.138,2.07],approach:[-4.07,2.70],stand:[-4.07,2.62],rotY:.2,
    foot:'sit',group:'bed',mode:'back',seatTop:.708,hopArc:.26},
  /* ground floor kitchen; snug: stands nearer a counter than the walking grid allows, coming in from 'pre' */
  fridge:{floor:0,pos:[-3.56,.565,-2.10],approach:[-3.56,-2.10],rotY:-2.89,foot:'stand'},
  sink:{floor:0,pos:[-3.84,.565,-.2],approach:[-3.84,-.2],pre:[-3.68,-.2],snug:true,rotY:-Math.PI/2,foot:'stand'},
  cook:{floor:0,pos:[-3.06,.565,.65],approach:[-3.06,.65],pre:[-3.22,.65],snug:true,rotY:Math.PI/2,foot:'stand'},
  eat:{floor:0,pos:[.33,.87,1.75],approach:[.33,.80],stand:[.33,.95],rotY:Math.PI/2,mode:'back',foot:'sit',seatTop:.44,hopArc:.3,group:'dining'},
  clear:{floor:0,pos:[.33,.565,.80],approach:[.33,.80],rotY:.52,foot:'stand'},
  /* beside the cleaner's charging plate on each floor, and a place to watch it from */
  robot0:{floor:0,pos:[3.70,.49,2.70],approach:[3.70,2.70],rotY:0,foot:'sitfloor',mode:'floor'},
  robot1:{floor:1,pos:[3.70,.49,2.70],approach:[3.70,2.70],rotY:0,foot:'sitfloor',mode:'floor'},
  robot2:{floor:2,pos:[3.70,.49,2.70],approach:[3.70,2.70],rotY:0,foot:'sitfloor',mode:'floor'},
  watch0:{floor:0,pos:[4.2,.565,.4],approach:[4.2,.4],rotY:-1.2,foot:'stand'},
  watch1:{floor:1,pos:[4.2,.565,-.6],approach:[4.2,-.6],rotY:-1.2,foot:'stand'},
  watch2:{floor:2,pos:[4.2,.565,.4],approach:[4.2,.4],rotY:-1.2,foot:'stand'},
  catplay:{floor:1,pos:[.9,.49,2.3],approach:[.9,2.3],rotY:1.3,foot:'sitfloor',mode:'floor'},
  rug:{pos:[-0.6,.565,0.35],approach:[-0.6,0.35],rotY:.15,foot:'stand'},
  cushion:{pos:[2.9,.70,.9],approach:[3.6,1.5],stand:[3.3,1.3],edge:[2.9,.775,.9],rotY:-Math.PI/2-.3,
    foot:'sitfloor',group:'cushion',mode:'front',seatTop:.27,hopArc:.1},
  play:{pos:[0.9,.49,-0.35],approach:[0.9,-0.35],rotY:1.35,foot:'sitfloor',mode:'floor'},
  feed:{floor:0,pos:[3.54,.49,-1.75],approach:[3.54,-1.75],rotY:Math.PI/2,foot:'sitfloor',mode:'floor'},
  pet:{pos:[0.15,.49,2.35],approach:[0.15,2.35],rotY:1.3,foot:'sitfloor',mode:'floor'}
};

/* wander destinations: only points verified free of every collider and reachable */
var NODES=[[0,-0.55],[1.8,-0.85],[-2.0,-0.55],[2.85,1.95],[-0.6,0.35],[0.95,-1.05],
  [-1.9,-0.75],[3.3,-1.4],[-3.72,.75],[3.0,-2.2],[1.43,-1.88],[3.7,1.45],
  [0.2,0.35],[2.6,2.2],[-0.7,0.65],[1.9,2.6],[0.15,2.35],[0.9,-0.35],
  [0.2,1.6],[1.5,1.3],[0.4,-0.9]
];
/* one set of colliders, things, grids and wander points per floor; the globals are the ones of floor curF */
var FL=[
  {col:COLLIDERS_1F,props:[{x:bagFloor.x,z:bagFloor.z,r:.5,rd:.34},STAIR_PROP,DOCK_PROP,{x:2.3,z:-2.85,r:.4,rd:0}],
   nodes:[[0,-.4],[-1.2,.6],[-1.3,2.6],[.2,.4],[2.6,.3],[2.9,2.0],[3.2,-.9],[-.6,1.6]]},
  {col:COLLIDERS,props:FLOOR_PROPS,nodes:NODES,grid:gridBlocked,gridDog:gridBlockedDog},
  {col:COLLIDERS_3F,props:[STAIR_PROP,DOCK_PROP],
   nodes:[[0,-.4],[.6,1.4],[2.4,.6],[2.9,2.0],[-1.2,2.7],[1.4,-1.6]]}
];
function useFloor(f){
  if(f===curF)return;
  var a=FL[curF],b=FL[f];
  a.grid=gridBlocked;a.gridDog=gridBlockedDog;
  COLLIDERS=b.col;FLOOR_PROPS=b.props;gridBlocked=b.grid;gridBlockedDog=b.gridDog;NODES=b.nodes;
  curF=f;
}
function onFloor(f,fn){
  var p=curF;useFloor(f);
  try{return fn();}finally{useFloor(p);}
}
(function(){
  [0,1,2].forEach(function(f){
    useFloor(f);
    if(!gridBlocked||f!==1){gridBlocked=buildGrid(BODY_R+.02);gridBlockedDog=buildGrid(.27);}
    /* reachable region of the walking grid */
    var start=nearestFreeCell(.4,-.3),queue=[start],seen={};
    seen[start[1]*GRID.nx+start[0]]=true;
    while(queue.length){
      var cur=queue.pop();
      [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){
        var ni=cur[0]+d[0],nj=cur[1]+d[1];
        if(ni<0||nj<0||ni>=GRID.nx||nj>=GRID.nz||gridBlocked[nj][ni])return;
        var k=nj*GRID.nx+ni;
        if(!seen[k]){seen[k]=true;queue.push([ni,nj]);}
      });
    }
    FL[f].seen=seen;
    NODES=FL[f].nodes=NODES.filter(function(n){
      if(!isFree(n[0],n[1],BODY_R+.01))return false;
      var cell=nearestFreeCell(n[0],n[1]);
      return seen[cell[1]*GRID.nx+cell[0]];
    });
  });
  useFloor(1);
})();

/* ---------- actions ---------- */
function bandIndex(h){
  if(h>=23||h<6)return 0;      /* night */
  if(h<9)return 1;             /* morning */
  if(h<12)return 2;            /* work AM */
  if(h<14)return 3;            /* noon */
  if(h<18)return 4;            /* work PM */
  if(h<21)return 5;            /* evening */
  return 6;                    /* late */
}
var ACTIONS={
  typing:{spot:'desk',title:'PCで仕事をしています',text:'ノートPCに向かって、集中してタイピングしています。',
    logs:['PCで仕事をしています','コードを書いています','集中してタイピングしています'],dur:[14,22],w:[0,3,8,2,8,1,0]},
  thinking:{spot:'desk',title:'考え込んでいます',text:'頭をかきながら、うーん…と悩んでいます。',
    logs:['考え込んでいます','うーん…と悩んでいます','いい案を考えています'],dur:[8,13],w:[0,1,4,1,4,1,0]},
  coffeeDesk:{spot:'desk',title:'コーヒーを飲んでいます',text:'机でコーヒーをひと口。ほっと一息です。',
    logs:['コーヒーを飲んでいます','机でひと息ついています'],dur:[9,14],w:[0,3,3,2,3,0,0]},
  coffeeSofa:{spot:'sofa',title:'ソファでくつろいでいます',text:'ソファに座って、温かい飲み物を飲んでいます。',
    logs:['ソファでくつろいでいます','温かい飲み物を飲んでいます'],dur:[11,17],w:[0,4,1,4,1,4,2]},
  reading:{spot:'sofa',title:'ソファで本を読んでいます',text:'本を開いて、ページをめくりながら読んでいます。',
    logs:['ソファで本を読んでいます','読書の時間です','ページをめくっています'],dur:[14,22],w:[0,2,1,5,2,7,5]},
  sofaNap:{spot:'sofaNap',title:'ソファで昼寝しています',text:'ソファにもたれて、うとうと眠っています。',
    logs:['ソファで昼寝しています','うとうとしています'],dur:[16,26],w:[0,0,0,6,1,2,1]},
  sun:{spot:'sun',title:'日なたぼっこしています',text:'窓際の日だまりで、目を閉じてぽかぽかしています。',
    logs:['日なたぼっこしています','窓際でぽかぽかしています'],dur:[14,24],w:[0,7,3,6,3,0,0]},
  window:{spot:'window',title:'窓の外を眺めています',text:'窓に手をかざして、外の景色を眺めています。',
    logs:['窓の外を眺めています','外の景色を見ています'],dur:[10,17],w:[0,6,2,3,2,3,2]},
  wander:{spot:'rug',title:'部屋をうろうろしています',text:'部屋の中を歩き回って、様子を見ています。',
    logs:['部屋をうろうろしています','部屋の中を散歩しています'],dur:[6,9],w:[0,3,2,3,3,3,1]},
  bookshelf:{spot:'shelf',title:'本棚から本を選んでいます',text:'本棚の前で、読みたい本を探しています。',
    logs:['本棚から本を選んでいます','本棚を眺めています'],dur:[13,17],w:[0,2,2,3,3,4,2]},
  water:{spot:'plant',title:'植物に水をやっています',text:'じょうろで植物に水をあげています。',
    logs:['植物に水をやっています','葉っぱが元気そうです'],dur:[12,18],w:[0,4,3,2,3,2,0]},
  lamp:{spot:'lamp',title:'ランプのそばにいます',text:'フロアランプの明かりを調整しています。',
    logs:['ランプのそばにいます'],dur:[6,9],w:[0,2,0,0,1,6,4]},
  sleep:{spot:'bed',title:'ベッドで眠っています',text:'布団にもぐって、すやすや眠っています。',
    logs:['ベッドで眠っています','すやすや眠っています'],dur:[34,50],w:[10,0,0,0,0,0,3]},
  yawn:{spot:'bedSit',title:'起きてあくびをしています',text:'ベッドに座って、大きくあくびと伸びをしています。',
    logs:['起きてあくびをしています','大きく伸びをしました'],dur:[7,10],w:[1,8,1,2,1,1,4]},
  stretch:{spot:'rug',title:'ストレッチしています',text:'ラグの上で体を伸ばして、リフレッシュしています。',
    logs:['ストレッチしています','体をほぐしています'],dur:[10,16],w:[0,6,4,4,4,3,2]},
  dance:{spot:'rug',title:'鼻歌で踊っています',text:'ごきげんに鼻歌を歌いながら、軽く踊っています。',
    logs:['鼻歌で踊っています','ごきげんに揺れています'],dur:[12,18],w:[0,1,0,3,1,5,1]},
  phone:{spot:'cushion',title:'スマホを見ています',text:'クッションに座って、スマホを眺めています。',
    logs:['スマホを見ています','スマホで何か見ています'],dur:[11,18],w:[0,2,1,4,2,5,4]},
  fridge:{spot:'fridge',title:'冷蔵庫から食材を出しています',text:'冷蔵庫を開けて、料理に使う食材をかごに入れています。',
    logs:['冷蔵庫を開けました'],dur:[999,999],w:[0,8,1,9,1,9,0],next:'cook'},
  cook:{spot:'cook',title:'料理をしています',text:'食材を刻んで、鍋でことこと煮ています。',
    logs:['台所に立っています'],dur:[999,999],w:[0,0,0,0,0,0,0],next:'eat'},
  eat:{spot:'eat',title:'ごはんを食べています',text:'食卓について、できたての料理を味わっています。',
    logs:['食卓につきました'],dur:[999,999],w:[0,0,0,0,0,0,0],next:'wash'},
  wash:{spot:'sink',title:'お皿を洗っています',text:'流しで水を出して、使ったお皿を洗っています。',
    logs:['お皿を洗っています'],dur:[999,999],w:[0,0,0,0,0,0,0]},
  clear:{spot:'clear',title:'食卓を片付けています',text:'食べかけのお皿を下げています。',
    logs:['食卓を片付けています'],dur:[999,999],w:[0,0,0,0,0,0,0],next:'wash'},
  setdown:{spot:'clear',title:'お皿を置いています',text:'持っていたお皿を置きます。',
    logs:['お皿を置きました'],dur:[999,999],w:[0,0,0,0,0,0,0]},
  setbot:{spot:'here',title:'ルンバを置いています',text:'抱えていたルンバを床に置いて、ボタンを押します。',
    logs:['ルンバを床に置きます'],dur:[999,999],w:[0,0,0,0,0,0,0]},
  cleanPlace:{spot:'robot0',title:'ルンバを置いています',text:'ルンバを充電台に置いて、ボタンを押します。',
    logs:['ルンバのそばにいます'],dur:[999,999],w:[0,2,2,1,2,1,0]},
  cleanPick:{spot:'robot0',title:'ルンバを持ち上げています',text:'次の階を掃除するために、ルンバを抱えます。',
    logs:['ルンバを持ち上げます'],dur:[999,999],w:[0,0,0,0,0,0,0],next:'cleanPlace'},
  cleanWatch:{spot:'watch0',title:'ルンバを見守っています',text:'ルンバが床をきれいにするのを眺めています。',
    logs:['ルンバを見守っています'],dur:[999,999],w:[0,0,0,0,0,0,0]},
  playCat:{spot:'catplay',title:'猫と遊んでいます',text:'床に座って、猫じゃらしを左右に振っています。',
    logs:['猫じゃらしで猫と遊びます'],dur:[34,34],w:[0,4,3,6,3,7,2]},
  playDog:{spot:'play',title:'子犬と遊んでいます',text:'床に座って、子犬とボール遊びをしています。',
    logs:['子犬と遊んでいます'],dur:[46,46],w:[0,5,4,7,4,7,2],joint:'play'},
  feedDog:{spot:'feed',title:'子犬に餌をあげています',text:'餌の器にごはんを入れて、子犬を見守っています。',
    logs:['子犬に餌をあげています'],dur:[40,40],w:[0,6,2,6,2,6,1],joint:'feed'},
  petDog:{spot:'pet',title:'子犬をなでています',text:'ラグに座って、寄り添う子犬をなでています。',
    logs:['子犬をなでています'],dur:[24,24],w:[0,4,3,5,3,7,3],joint:'pet'}
};

var state={
  phase:'action',action:null,actionT:0,dur:10,spot:null,spotKey:null,
  prevSpot:null,prevSpotKey:null,path:[],pathI:0,
  segs:[],segI:0,pending:null,chain:null,sleepCycles:0,wanderLeft:0,
  lampOverride:null,lampToggled:false,rollFlip:1,lastBand:-1,checkT:0,
  clock:0,stair:null,lastJointAt:-999,jointCycle:1,walkPhase:0,walkSpeed:0,
  strideA:.07,gaitAmp:0,walkTurnGap:0,seg:null,gaitUse:false,queued:null,errand:null,mugIn:false,moveLogged:null
};
var residentPos=new THREE.Vector3(0,.565,0);
var residentRotY=0;
/* State switch: the work button, or the server-side task signal,
   stands for a task coming in (see setTask); rest, cooking, play
   and sleep are chosen by hand, and 'auto' is the autonomous rhythm. */
var manualMode='auto';
/* a task being worked on: none -> alert (startled) -> rush (to the desk) -> work -> done -> none */
var task={on:false,phase:'none',t:0,ending:false,was:null,wasFridge:false,slept:false,prevMode:'auto',bang:0,tap:0,botDue:false,catHop:false,dogSat:false,calm:false};
/* how hard Jolly hurries when a task comes in (the calm walk to the desk
   when the page is opened mid-task, and ordinary autonomous walking,
   keep their normal speeds): a short startle, then a jog at RUSH.speed,
   quicker stairs, and the getting-up / putting-down / sitting-down
   segment sequences run on a faster clock (out of bed quickest) */
var RUSH={alertAction:.28,alertWalk:.14,speed:1.55,stair:1.35,seg:2.6,bedSeg:3.4,hand:2.6};
function rushing(){return task.phase==='rush'&&!task.calm;}
/* the two things that call Jolly to work: the button (hand) and the server signal (on).
   Times are the computer's clock in seconds, whatever the previewed hour is.
   seen: the newest "task came in" read so far (null before the first reading) */
var muse={hand:false,on:false,want:false,ignore:0,last:0,onAt:0,seen:null,ok:false,busy:false,next:0,offset:0,calm:false};
syncLabelUI();
function museNow(){return Date.now()/1000+muse.offset;}
var MANUAL_ACTIONS={work:'typing',rest:'reading',cook:'fridge',clean:'cleanPlace',cat:'playCat',play:'playDog',sleep:'sleep'};
/* joint resident+puppy activity; the puppy half lives in the dog section */
var joint={kind:null,phase:'',t:0,cycles:0,done:false,ball:'home',
  ballFrom:new THREE.Vector3(),ballTo:new THREE.Vector3(),ballT:0,logged:{}};
var dogCommand=null;
var JOINT_KINDS=['playDog','feedDog','petDog','playCat'];
/* call setTask only when "is there work" changes */
function museApply(fromMuse){
  var want=muse.hand||muse.on;
  if(want===muse.want)return;
  muse.want=want;setTask(want,fromMuse&&want,muse.calm);muse.calm=false;
}
function museLabelUI(){
  var x=!muse.ok?'Museと未接続':muse.on?'Museのタスク中':'Museと連動中';
  if(museLabel.textContent!==x)museLabel.textContent=x;
  syncLabelUI();
}
/* is a task of Muse running: a signal of the last hour. The signal
   always wins over a hand-picked state: while Muse works, Jolly is
   at the desk, and the picked state resumes when the task ends. */
function museJudge(now){
  var fresh=muse.onAt>0&&now-muse.onAt<=3600&&muse.onAt-now<=60;
  if(muse.on&&!muse.hand&&muse.onAt>0&&now-muse.onAt>3600)addLog('終わりの合図が来ないため、作業を切り上げました');
  muse.on=fresh;
  museApply(true);
  museLabelUI();
}
function museFeed(on,last,now){
  muse.offset=now-Date.now()/1000;
  on=Number(on)||0;last=Number(last)||0;
  if(!isFinite(on))on=0;
  if(!isFinite(last)||last>now+60)last=0;
  var first=muse.seen===null;
  /* a task that began and ended between two readings (short task, or
     the tab was in the background): still show the startle and the
     rush to the desk, as long as it began within the last 5 minutes */
  var brief=!first&&last>muse.seen&&on===0&&now-last<=300;
  muse.ok=true;muse.calm=first&&on>0;muse.onAt=on;muse.last=Math.max(muse.last,last);muse.seen=Math.max(muse.seen||0,last);
  museJudge(now);
  if(brief&&!muse.hand&&!muse.on){setTask(true,true);setTask(false);}
}
/* the signal lives on this Space's server: task_start/task_end
   actions maintain the active set, and get_state reports it. Polled
   every second, so a task is noticed promptly; a failed
   poll retries after 5 seconds and shows as not connected. */
function museRead(){
  muse.busy=true;
  pollState().then(function(st){
    muse.busy=false;muse.next=Date.now()+1000;
    museFeed(st.working?st.onAt:0,st.lastStartAt,st.serverNow);
  }).catch(function(){
    muse.busy=false;muse.next=Date.now()+5000;
    muse.ok=false;museJudge(museNow());
  });
}
var museOff=!!new URLSearchParams(window.location.search).get('freeze');
function museTick(){
  if(museOff||!document.head)return;
  if(muse.onAt>0)museJudge(museNow());
  if(!muse.busy&&Date.now()>=muse.next)museRead();
}
/* poll on a timer, not only from the render loop: requestAnimationFrame
   stops in a background tab, which would freeze the signal there.
   The browser still throttles timers in the background, and returning
   to the tab polls at once (visibilitychange below). */
setInterval(museTick,1000);
document.addEventListener('visibilitychange',function(){if(!document.hidden)muse.next=0;});
var KITCHEN_ACTS=['fridge','cook','eat','wash','clear','setdown'],CLEAN_ACTS=['cleanPlace','cleanPick','cleanWatch','setbot'];
var TASK_TEXT={alert:['タスクが入りました','慌てて2階の机へ向かっています。'],rush:['タスクが入りました','慌てて2階の机へ向かっています。'],
  work:['タスクをこなしています','ノートPCに向かって、作業を進めています。'],done:['ひと息ついています','タスクが片付きました。']};
function taskUI(){
  var x=task.calm&&task.phase==='rush'?['タスクをこなしています','机へ向かっています。']:TASK_TEXT[task.phase];
  if(!x)return;
  if(actionTitle.textContent!==x[0])actionTitle.textContent=x[0];
  if(actionText.textContent!==x[1])actionText.textContent=x[1];
}
/* a task comes in (on) or is over (off) */
function setTask(on,fromMuse,calm){
  if(!on){if(task.on)task.ending=true;return;}
  if(task.on){
    task.ending=false;
    if(task.phase==='done'){task.phase='work';task.t=5;taskUI();}
    return;
  }
  var a=state.action;
  task.on=true;task.ending=false;task.calm=!!calm;task.phase=calm?'rush':'alert';task.t=0;task.bang=calm?0:.5;task.tap=0;task.catHop=false;task.dogSat=false;
  task.slept=a==='sleep';
  task.was=KITCHEN_ACTS.indexOf(a)>=0||KIT.hold==='basket'||KIT.hold==='plate'?'kitchen':CLEAN_ACTS.indexOf(a)>=0||KIT.hold==='robot'?'clean':null;
  task.wasFridge=a==='fridge';
  task.botDue=KIT.hold==='robot';
  KIT.took=null;KIT.back=null;KIT.pending=null;KIT.after=null;
  state.queued=null;state.chain=null;
  if(CATPLAY.on){
    /* the cat watches Jolly leave, then goes its own way */
    CATPLAY.on=false;CATPLAY.petting=false;
    var off=freeSpotNear(1,catState.x,catState.z,.8,1.8);
    catPlan(off?[{act:'sit',dur:4},{go:off,f:1},{act:'sit',dur:4}]:[{act:'sit',dur:6}]);
  }
  addLog(calm?'Museは作業中です':fromMuse?'Museのタスクが入りました':'タスクが入りました');
  taskUI();
}
/* steer towards the desk, putting down first what the hands hold */
function taskDrive(){
  var p=state.phase;
  if(p==='mount'||p==='slide')return; /* getting on or off is finished first */
  var want=KIT.hold==='basket'?'cook':KIT.hold==='plate'?'setdown':KIT.hold==='robot'?'setbot':'typing';
  if(p==='stairs'){
    /* on the stair: out of it first, then turn back; still waiting at its foot for a pet: turn away at once if the way is another */
    if(!state.stair||state.stair.on||state.action===want)return;
    state.stair=null;state.phase='walk';p='walk';
  }
  if(p==='exit'){if(state.pending!==want)startAction(want,false,true);return;}
  if(p==='walk'){if(state.action!==want)startAction(want,false,true);return;}
  var a=state.action;
  /* these put the thing down themselves */
  if(KIT.hold&&(a==='fridge'||a==='eat'||a==='wash'||a==='clear'||a==='cleanPlace'||(a==='cook'&&KIT.hold==='plate')))return;
  if(a===want&&(want!=='typing'||state.spotKey==='desk'))return;
  if(a==='cleanPlace'&&task.botDue){
    task.botDue=false;
    if(RB.mode==='dock'){RB.pressed=true;startRun();}
  }
  startAction(want,false,true);
}
function taskTick(dt){
  task.bang=Math.max(0,task.bang-dt);
  if(!task.on)return;
  task.t+=dt;
  if(task.phase==='alert'){
    var p=state.phase;
    if(task.t>=(p==='walk'?RUSH.alertWalk:RUSH.alertAction)||(p!=='walk'&&p!=='action')){task.phase='rush';task.t=0;}
  }
  if(task.phase==='rush'){
    if(state.phase==='action'&&state.action==='typing'&&state.spotKey==='desk'){task.phase='work';task.t=0;}
    else taskDrive();
  }else if(task.phase==='work'){
    if(state.action!=='typing'&&state.pending!=='typing')taskDrive();
    if(task.t<4)task.tap+=dt*10.5*.5; /* typing half as fast again, without a jump of the hands */
    if(task.ending&&task.t>=5){task.phase='done';task.t=0;addLog('タスクが片付きました');}
  }else if(task.phase==='done'&&task.t>=1.4){
    taskClear();taskNext();return;
  }
  taskUI();
}
function taskClear(){task.on=false;task.ending=false;task.calm=false;task.phase='none';task.t=0;task.tap=0;KIT.back=null;KIT.took=null;}
/* what was broken off and can be taken up again */
function taskResume(){
  if(task.was==='kitchen'){
    if(KIT.plateAt==='table')return KIT.food>.02?'eat':'clear';
    if(KIT.plateAt==='sink')return'wash';
    if(KIT.stage)return'cook';
    return task.wasFridge?'fridge':null;
  }
  if(task.was==='clean'&&(RB.mode!=='dock'||dustyFloor()))return'cleanPlace';
  return null;
}
function syncStateButtons(){
  document.querySelectorAll('[data-state]').forEach(function(b){b.classList.toggle('active',b.dataset.state===manualMode);});
}
/* what comes after a task */
function taskNext(){
  var band=bandIndex(displayHour()),next;
  if(manualMode==='work'){manualMode=task.prevMode==='work'?'auto':task.prevMode;syncStateButtons();}
  if(manualMode!=='auto')next=MANUAL_ACTIONS[manualMode];
  else if(task.slept&&(band===0||band===6))next='sleep';
  else next=taskResume();
  if(!next){
    next=pickWeighted('typing');
    if(next==='wander')state.wanderLeft=Math.floor(rand(1,3));
    if(next==='sleep'&&band!==0&&band!==6)next='reading';
  }
  state.chain=null;
  startAction(next,false);
}
function isJoint(id){return !!(ACTIONS[id]&&ACTIONS[id].joint);}

function pickWeighted(exclude){
  var band=bandIndex(displayHour()),total=0,ids=Object.keys(ACTIONS);
  /* things on the floor Jolly is on come up a little more often than a trip up or down the stairs */
  function weight(id){
    var same=id==='wander'||spotFloor(SPOTS[ACTIONS[id].spot])===resFloor;
    if(id==='fridge'&&state.clock-KIT.mealAt<240)return 0;
    if(id==='cleanPlace'&&(RB.mode!=='dock'||!dustyFloor()))return 0;
    return ACTIONS[id].w[band]*(same?1.6:1);
  }
  ids.forEach(function(id){if(id!==exclude)total+=weight(id);});
  if(total<=0)return'window';
  var r=Math.random()*total;
  for(var i=0;i<ids.length;i++){var id=ids[i];if(id===exclude)continue;
    r-=weight(id);if(r<=0)return id;}
  return'window';
}
/* the floor a spot is on (the second floor when it says nothing) */
function spotFloor(s){return s&&s.floor!==undefined?s.floor:1;}
var viewMode='follow'; /* 'follow', 'all' or a floor number */
/* where the stair is taken from: U to go up (and to come out going down), D the other end */
var STAIR_U=[-1.79,-1.20],STAIR_D=[-.64,-.75];
var stairTable=(function(){
  var t=[],i,u,x,z,s=0,last=null;
  function add(x,z,th){if(last)s+=Math.hypot(x-last[0],z-last[1]);last=[x,z];t.push({x:x,z:z,th:th,s:s});}
  var S0=stairXZ(STAIR.walk,0),E=stairXZ(STAIR.walk,316);
  for(i=0;i<24;i++){u=i/24;add(bez(STAIR_U[0],-1.35,S0[0],u),bez(STAIR_U[1],-1.61,S0[1],u),0);}
  for(i=0;i<=158;i++){var q=stairXZ(STAIR.walk,i*2);add(q[0],q[1],i*2);}
  for(i=1;i<=24;i++){u=i/24;add(bez(E[0],-.83,STAIR_D[0],u),bez(E[1],-1.40,STAIR_D[1],u),316);}
  return t;
})();
var STAIR_LEN=stairTable[stairTable.length-1].s;
/* point, height above the lower floor and upward heading at s metres along the stair */
function stairPos(s){
  var t=stairTable,i=1;
  s=clamp(s,0,STAIR_LEN);
  while(i<t.length-1&&t[i].s<s)i++;
  var a=t[i-1],b=t[i],u=clamp((s-a.s)/((b.s-a.s)||1),0,1);
  var th=lerp(a.th,b.th,u),n=th/15.8,k=Math.min(19,Math.floor(n)),f=Math.min(1,n-k);
  return{x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),y:.24*(k+smoothstep(.35,.95,f)),h:Math.atan2(b.x-a.x,b.z-a.z),th:th};
}
/* is a place in the stair well or on the strip where one steps on and off */
function atStair(x,z){
  var dx=x-STAIR.x,dz=z-STAIR.z,d=Math.hypot(dx,dz);
  if(d<STAIR.R)return true;
  var a=(Math.atan2(dx,dz)*180/Math.PI+360)%360;
  return d<1.5&&a>=316;
}
/* someone else is on the stair or at its mouth: Jolly waits for them */
function onSection(a,lower){
  if(a.stair)return a.stair.lower===lower;
  if(a.wy===null)return false;
  var y=a.wy-FY[lower]-FLOOR_TOP;return y>-.05&&y<FLOOR_H+.05;
}
function petsOnStairs(){
  var lower=state.stair.lower;
  return[dogState,catState].some(function(a){
    return onSection(a,lower)||(!a.stair&&a.wy===null&&a.floor===resFloor&&atStair(a.x,a.z));
  });
}
function setActionUI(id){
  actionTitle.textContent=ACTIONS[id].title;
  actionText.textContent=ACTIONS[id].text;
}
function spotFor(id){
  if(id==='wander'){
    var far=NODES.filter(function(q){return Math.hypot(q[0]-ballProp.position.x,q[1]-ballProp.position.z)>=.55;}),pool=far.length?far:NODES;
    var n=pool[Math.floor(Math.random()*pool.length)];
    return{pos:[n[0],.565,n[1]],approach:n.slice(),rotY:rand(-1,1),foot:'stand'};
  }
  if(id==='setbot'){
    var away=function(x,z){return Math.hypot(x-STAIR_U[0],z-STAIR_U[1])>=1.15&&Math.hypot(x-STAIR_D[0],z-STAIR_D[1])>=1.15;},
        rx=residentPos.x,rz=residentPos.z,q=away(rx,rz)?null:freeSpotNear(resFloor,rx,rz,.6,2.2,away);
    if(q)return{floor:resFloor,pos:[q[0],.565,q[1]],approach:q,rotY:Math.atan2(q[0]-rx,q[1]-rz),foot:'stand'};
    return{floor:resFloor,pos:[rx,.565,rz],approach:[rx,rz],rotY:residentRotY,foot:'stand',here:true};
  }
  return SPOTS[ACTIONS[id].spot];
}
/* Sequences that take the resident on and off furniture. Every segment has
   a kind (step / turn / crouch / hop / land / push / swivel / sitdown /
   standup / lie / rise) that the pose code reads, so hands, feet and the
   body squash follow the motion instead of the body gliding on its own. */
function mkSeg(kind,from,to,dur,o){
  var s={kind:kind,from:from.clone(),to:to.clone(),dur:dur,t:0,arc:0,started:false};
  if(o)for(var k in o)s[k]=o[k];
  return s;
}
function lowered(v,dy){var c=v.clone();c.y+=dy;return c;}
function stepDur(a,b){return clamp(Math.hypot(b.x-a.x,b.z-a.z)/.5,.35,1.6);}
function faceTo(a,b){return Math.atan2(b.x-a.x,b.z-a.z);}
function slideSegs(a,b,face){
  var up=lowered(a,.1);
  return[mkSeg('push',a,up,.4,{slide:true}),
    mkSeg('hop',up,b,.55,{arc:.14,face1:face,mode:'slide'}),
    mkSeg('land',b,b,.4,{})];
}
function vec3(a){return new THREE.Vector3(a[0],a[1],a[2]);}
function bedHop(a,b,face){var s=slideSegs(a,b,face);s[1].dur=clamp(Math.hypot(b.x-a.x,b.z-a.z)*.85,.55,.8);return s;}
/* standing in the middle of the bed: sit down with the feet under the duvet, lie back holding its fold, draw it up; and the same way back */
function bedInSegs(spot){
  var M=vec3(spot.mid),I=vec3(spot.sit),S=vec3(spot.pos);
  return[mkSeg('bedsit',M,I,.6,{}),mkSeg('lie',I,S,1.9,{}),mkSeg('cover',S,S,1.6,{})];
}
function bedOutSegs(spot){
  var M=vec3(spot.mid),I=vec3(spot.sit),S=vec3(spot.pos);
  return[mkSeg('uncover',S,S,1.6,{}),mkSeg('rise',S,I,1.9,{}),mkSeg('bedstand',I,M,.5,{})];
}
function mountSegs(spot,reverse){
  var segs=[],A=spot.approach;
  if(spot.via){
    var base=SPOTS[spot.via],mid=new THREE.Vector3(base.pos[0],base.pos[1],base.pos[2]),
        end=new THREE.Vector3(spot.pos[0],spot.pos[1],spot.pos[2]);
    if(!reverse)return mountSegs(mugGrip?carrySpot(base):base,false).concat(slideSegs(mid,end,spot.rotY));
    return slideSegs(end,mid,base.rotY).concat(mountSegs(base,true));
  }
  var S=new THREE.Vector3(spot.pos[0],spot.pos[1],spot.pos[2]);
  var A3=new THREE.Vector3(A[0],standY(A[0],A[1]),A[1]);
  if(spot.mode==='floor'){
    var F=new THREE.Vector3(S.x,standY(S.x,S.z),S.z);
    /* turn on the spot first, then lower the hips without changing direction;
       getting up keeps the direction as well */
    if(!reverse)return[mkSeg('turn',F,F,.5,{face1:spot.rotY,rate:2.2}),mkSeg('sitdown',F,S,.65,{})];
    return[mkSeg('standup',S,F,.65,{})];
  }
  var P=new THREE.Vector3(spot.stand[0],standY(spot.stand[0],spot.stand[1]),spot.stand[1]);
  var Pd=lowered(P,-.06);
  var ctrl=spot.ctrl||null;
  if(spot.mode==='back'){
    var back=spot.backFace!==undefined?spot.backFace:faceTo(S,P);
    var seatFace=spot.seatFace!==undefined?spot.seatFace:spot.rotY;
    if(!reverse){
      /* standing right where the hop starts from: the first turn already puts the back to the seat */
      if(spot.swivel)segs.push(mkSeg('turn',A3,A3,1.0,{face1:A3.distanceTo(P)>.03?faceTo(A3,P):back,chair:[null,Math.PI]}));
      if(A3.distanceTo(P)>.03)segs.push(mkSeg('step',A3,P,stepDur(A3,P),{}));
      segs.push(mkSeg('turn',P,P,.6,{face1:back,rate:2.2}));
      segs.push(mkSeg('crouch',P,Pd,.5,{mode:'back'}));
      segs.push(mkSeg('hop',Pd,S,.9,{arc:spot.hopArc,ctrl:ctrl,late:spot.late,face1:seatFace,mode:'back'}));
      segs.push(mkSeg('land',S,S,.5,{}));
      if(spot.swivel)segs.push(mkSeg('swivel',S,S,1.4,{face1:spot.rotY,chair:[Math.PI,CHAIR_HOME]}));
    }else{
      if(spot.swivel)segs.push(mkSeg('swivel',S,S,1.4,{face1:seatFace,chair:[CHAIR_HOME,Math.PI]}));
      segs.push(mkSeg('push',S,lowered(S,.05),.5,{face1:back}));
      segs.push(mkSeg('hop',lowered(S,.05),P,.9,{arc:spot.hopArc,ctrl:ctrl,late:spot.late,face1:back,mode:'back',down:true}));
      segs.push(mkSeg('land',P,P,.5,{feet:'floor'}));
      if(A3.distanceTo(P)>.03)segs.push(mkSeg('step',P,A3,stepDur(A3,P),{}));
    }
    return segs;
  }
  /* mode 'front' */
  var E=new THREE.Vector3(spot.edge[0],spot.edge[1],spot.edge[2]);
  var dirf=faceTo(P,E),outf=faceTo(E,P);
  var lying=spot.foot==='lie';
  if(!reverse){
    if(A3.distanceTo(P)>.03)segs.push(mkSeg('step',A3,P,stepDur(A3,P),{}));
    segs.push(mkSeg('turn',P,P,.5,{face1:dirf,rate:2.2}));
    segs.push(mkSeg('crouch',P,Pd,.4,{mode:'front'}));
    segs.push(mkSeg('hop',Pd,E,.75,{arc:spot.hopArc,face1:dirf,mode:'front'}));
    segs.push(mkSeg('land',E,E,.45,{}));
    if(lying)segs=segs.concat(bedHop(E,vec3(spot.mid),spot.rotY),bedInSegs(spot));
    else{
      segs.push(mkSeg('turn',E,E,.5,{face1:spot.rotY,rate:2.2}));
      segs.push(mkSeg('sitdown',E,S,.6,{}));
    }
  }else{
    if(lying)segs=segs.concat(bedOutSegs(spot),bedHop(vec3(spot.mid),E,outf));
    else{
      segs.push(mkSeg('standup',S,E,.6,{}));
      segs.push(mkSeg('turn',E,E,.5,{face1:outf,rate:2.2}));
    }
    segs.push(mkSeg('push',E,lowered(E,.05),.4,{}));
    segs.push(mkSeg('hop',lowered(E,.05),P,.75,{arc:spot.hopArc,face1:outf,mode:'front',down:true}));
    segs.push(mkSeg('land',P,P,.5,{feet:'floor'}));
    if(A3.distanceTo(P)>.03)segs.push(mkSeg('step',P,A3,stepDur(A3,P),{}));
  }
  return segs;
}
/* ---------- the one cup: which seat it belongs to and how it gets there ---------- */
function mugPlaceOf(id){return id==='coffeeDesk'?'desk':id==='coffeeSofa'?'sofa':null;} /* where an action drinks */
function mugSeatOf(key){return key==='desk'?'desk':(key==='sofa'||key==='sofaNap')?'sofa':null;} /* the cup place within reach of a seat */
function carrySpot(spot){
  if(!spot.carry)return spot;
  var o={carried:true},k;
  for(k in spot)o[k]=spot[k];
  for(k in spot.carry)o[k]=spot.carry[k];
  return o;
}
function mugSeg(kind,place,at){return mkSeg(kind,at,at,kind==='takemug'?1.5:1.6,{place:place});}
function bookSeg(at){return mkSeg('putbook',at,at,Math.max(bookT,.01),{t0:bookT});}
function seatVec(key){var p=SPOTS[key].pos;return new THREE.Vector3(p[0],p[1],p[2]);}
function walkLen(a,b){
  var l=0,q=a;
  findPath(a,b).forEach(function(r){l+=Math.hypot(r[0]-q[0],r[1]-q[1]);q=r;});
  return l;
}
/* the seat to call at on the way to action `id`: to fetch the cup, or to set it down; null when none */
function errandFor(id,spot){
  var T=mugPlaceOf(id);
  if(T)return (!mugGrip&&mugAt!==T)?mugAt:null;
  if(!mugGrip||mugSeatOf(ACTIONS[id].spot))return null;
  var from=[residentPos.x,residentPos.z],best=null,bl=1e9;
  var goal=spotFloor(spot)===resFloor?spot.approach:spotFloor(spot)>resFloor?STAIR_U:STAIR_D;
  ['desk','sofa'].forEach(function(k){
    var a=carrySpot(SPOTS[k]).approach,l=walkLen(from,a)+walkLen(a,goal);
    if(l<bl){bl=l;best=k;}
  });
  return best;
}
/* sat down on the seat of an errand: go on to the action from there (the cup is taken / set down by the usual way off a seat) */
function errandDone(){
  var id=state.queued||state.action,er=state.errand;
  state.queued=null;state.errand=null;
  state.phase='action';state.spot=SPOTS[er];state.spotKey=er;state.seg=null;state.gaitUse=false;state.actionT=0;
  residentPos.copy(seatVec(er));
  startAction(id,false);
}
/* the action changes while getting off a seat: add or take away the taking / setting down still to come */
function exitMugChange(id){
  var here=mugSeatOf(state.spotKey);
  if(!here)return;
  var T=mugPlaceOf(id),carry=!!T&&T!==here,S=state.segs,i,ti=-1,cur=S[state.segI],nxt=S[state.segI+1];
  for(i=state.segI;i<S.length;i++)if(S[i].kind==='takemug')ti=i;
  if(!carry){
    if(ti>=0){
      if(!S[ti].started)S.splice(ti,1);
      else if(!(S[ti+1]&&S[ti+1].kind==='putmug'))S.splice(ti+1,0,mugSeg('putmug',here,S[ti].from));
    }
  }else if(cur&&cur.kind==='putmug'){
    if(!(nxt&&nxt.kind==='takemug'))S.splice(state.segI+1,0,mugSeg('takemug',here,cur.from));
  }else if(cur&&cur.kind==='takemug'&&nxt&&nxt.kind==='putmug'&&!nxt.started)S.splice(state.segI+1,1);
}
/* putting back what is in the hands (phone, watering can, book of the shelf) before action `id`; null when there is nothing to put back */
function putBackSeg(id){
  for(var k in HELD)if(HELD[k].t>0&&HELD[k].act!==id)return mkSeg('putback',residentPos,residentPos,HELD[k].t,{held:k,t0:HELD[k].t});
  return null;
}
/* which step an asked-for action really starts with: a left plate is cleared first, half-made food is carried on with */
function resolveAction(id){
  if(id==='cleanPlace'||id==='cleanPick')return resolveClean();
  if(id==='cleanWatch')ACTIONS.cleanWatch.spot='watch'+RB.floor;
  if(id==='setdown'){
    /* food left over goes back on the table; an empty plate to the nearer of table and sink */
    var near=function(k){return Math.hypot(SPOTS[k].approach[0]-residentPos.x,SPOTS[k].approach[1]-residentPos.z);};
    ACTIONS.setdown.spot=KIT.food<=.02&&near('sink')<near('clear')?'sink':'clear';
  }
  if(id!=='fridge')return id;
  if(KIT.plateAt==='sink'){KIT.after='fridge';return'wash';}
  if(KIT.plateAt==='table'){KIT.after='fridge';return'clear';}
  if(KIT.stage)return'cook';
  return id;
}
function startAction(id,instant,internal){
  useFloor(resFloor);
  if(!instant&&!internal){
    /* something in the hands is put down first */
    if(KIT.hold){KIT.pending=!ACTIONS[id].next&&id!=='wash'?id:null;return;}
    KIT.after=null;KIT.pending=null;
  }
  if(!instant)id=resolveAction(id);
  else{
    kitSetUp(id);
    if(/^clean/.test(id)){setRobotSpot(RB.floor);ACTIONS.cleanWatch.spot='watch'+RB.floor;robotSetUp(id);}
  }
  var act=ACTIONS[id],spot=spotFor(id),putBall=false;
  if(joint.kind&&(!isJoint(id)||act.joint!==joint.kind)){
    joint.kind=null;joint.phase='';joint.done=false;
    if(joint.ball==='held'){
      if(instant){joint.ball='rest';ballProp.position.set(BALL_HOME.x,BALL_HOME.y,BALL_HOME.z);}
      else putBall=true; /* in the hand: bend down and put it on the floor before standing up */
    }else if(joint.ball==='carried'){
      /* nothing slides the ball back by itself: a ball in the mouth drops where it is and stays on the floor there (one in the air finishes its arc) */
      ballPhys.vy=0;joint.ball='phys';
    }
    if(dogCommand)dogCommand('release');
  }
  /* the food bag stays where it was put down; a bag still in the hands is put down first */
  var bagInHand=!instant&&state.action==='feedDog'&&state.phase==='action'&&!bagFloor.on;
  if(instant&&state.action==='feedDog'&&!bagFloor.on){var bbi=bagBeside();bagFloor.on=true;bagFloor.x=bbi[0];bagFloor.z=bbi[1];}
  if(instant){
    mugGrip=false;state.errand=null;state.moveLogged=null;
    bookT=id==='reading'?BOOK_T:0;bookFlip=0;bookSnap=bookT>0;
    for(var hk in HELD)HELD[hk].t=(HELD[hk].act===id&&hk!=='shelf')?HELD[hk].end:0;
    heldSnap=HELD.phone.t+HELD.can.t>0;
    if(mugPlaceOf(id))mugAt=act.spot;
    state.action=id;state.spot=spot;state.spotKey=act.spot;
    state.dur=rand(act.dur[0],act.dur[1]);state.lampToggled=false;state.stair=null;
    if(id!=='wander'){resFloor=spotFloor(spot);useFloor(resFloor);}
    residentPos.set(spot.pos[0],spot.pos[1],spot.pos[2]);
    residentRotY=spot.rotY;bedSnap=spot.foot==='lie';
    arrive();return;
  }
  /* in the middle of getting on or off furniture: finish that first */
  if(state.phase==='mount'||state.phase==='slide'||state.phase==='stairs'){state.queued=id;return;}
  if(state.phase==='exit'){state.pending=id;exitMugChange(id);return;}
  /* the cup is needed at this seat but stands at the other place: get off and fetch it */
  var T=mugPlaceOf(id),fetch=!!T&&T===mugSeatOf(act.spot)&&!mugGrip&&mugAt!==T,here=mugSeatOf(state.spotKey);
  /* same seat: just switch what Jolly is doing there */
  if(state.phase==='action'&&state.spotKey===act.spot&&id!=='wander'&&!fetch){
    if(mugGrip&&T===act.spot){ /* still holding the cup: keep drinking */
      state.action=id;state.spot=spot;state.actionT=0;state.mugIn=true;
      state.dur=rand(act.dur[0],act.dur[1]);state.lampToggled=false;
      setActionUI(id);
      return;
    }
    if(mugGrip){ /* put the cup back before doing something else at this seat */
      state.action=id;state.spot=spot;state.lampToggled=false;
      state.dur=rand(act.dur[0],act.dur[1]);
      state.segs=[mugSeg('putmug',here,residentPos)];
      state.segI=0;state.phase='slide';state.seg=null;
      return;
    }
    if(bookT>0&&id!=='reading'){ /* shut the book and lay it down before doing something else at this seat */
      state.action=id;state.spot=spot;state.lampToggled=false;
      state.dur=rand(act.dur[0],act.dur[1]);
      state.segs=[bookSeg(residentPos)];
      state.segI=0;state.phase='slide';state.seg=null;
      return;
    }
    state.action=id;state.spot=spot;state.actionT=0;
    state.dur=rand(act.dur[0],act.dur[1]);state.lampToggled=false;
    arrive();return;
  }
  /* same piece of furniture: push off the seat and hop across it */
  if(state.phase==='action'&&state.spot&&spot.group&&state.spot.group===spot.group&&!fetch){
    var oldSpot=state.spot;
    state.action=id;state.spot=spot;state.spotKey=act.spot;state.lampToggled=false;
    state.dur=rand(act.dur[0],act.dur[1]);
    var toPos=new THREE.Vector3(spot.pos[0],spot.pos[1],spot.pos[2]);
    if(oldSpot.foot==='lie'&&oldSpot.edge){
      /* lying: fold the duvet down and sit up first, then slide to the new place */
      state.segs=bedOutSegs(oldSpot).concat(bedHop(vec3(oldSpot.mid),toPos,spot.rotY));
      state.segs[3].feet='floor'; /* still standing */
    }else if(spot.foot==='lie'&&spot.mid)state.segs=bedHop(residentPos.clone(),vec3(spot.mid),spot.rotY).concat(bedInSegs(spot));
    else state.segs=slideSegs(residentPos.clone(),toPos,spot.rotY);
    if(mugGrip)state.segs.unshift(mugSeg('putmug',here,residentPos));
    if(bookT>0)state.segs.unshift(bookSeg(residentPos));
    state.segI=0;state.phase='slide';state.seg=null;
    return;
  }
  state.pending=id;
  /* currently on furniture or on the floor seat: get off first; what is in the hands is put back before that */
  var back=state.phase==='action'?putBackSeg(id):null;
  if(state.phase==='action'&&state.spot&&(state.spot.mode||back)){
    state.segs=state.spot.mode?mountSegs(state.spot,true):[];
    if(back)state.segs.unshift(back);
    if(putBall)state.segs.unshift(mkSeg('putball',residentPos,residentPos,.7,{}));
    if(bagInHand)state.segs.unshift(mkSeg('putbag',residentPos,residentPos,.9,{}));
    if(mugGrip){
      /* going to drink at the other place: the cup stays in the hand */
      if(!(T&&T!==here))state.segs.unshift(mugSeg('putmug',here,residentPos));
    }else if(T&&here&&T!==here&&mugAt===here){
      /* take the cup along; from the napping place only after sliding back to where the sofa arm is in reach */
      if(state.spotKey==='sofaNap')state.segs.splice(3,0,mugSeg('takemug',here,seatVec('sofa')));
      else state.segs.unshift(mugSeg('takemug',here,residentPos));
    }
    if(bookT>0)state.segs.unshift(bookSeg(residentPos));
    state.segI=0;state.phase='exit';state.seg=null;
    actionTitle.textContent='移動しています';
    actionText.textContent=(state.spot.mode?'降りて、':'')+'次の場所へ歩きます。';
    return;
  }
  beginWalk(id);
}
function beginWalk(id){
  var act=ACTIONS[id],spot=spotFor(id);
  var er=errandFor(id,spot),key=er||act.spot;
  if(er)spot=SPOTS[er];
  if(mugGrip)spot=carrySpot(spot);
  state.action=id;state.spot=spot;state.spotKey=key;state.errand=er;state.pending=null;
  state.dur=rand(act.dur[0],act.dur[1]);state.lampToggled=false;
  routeToSpot();
  state.bagKeep=false;
  state.pathI=0;state.phase='walk';state.walkT=0;state.stallT=0;state.stallAt=null;state.blockT=0;state.retreated=false;
  state.walkSpeed=0;state.strideA=.07;state.walkTurnGap=0;
  actionTitle.textContent='移動しています';
  actionText.textContent=walkText();
  if(id!=='wander'&&state.moveLogged!==id&&!task.on){addLog(act.title+'（移動中）');state.moveLogged=id;}
  taskUI();
}
var PLACES={desk:'机',sofa:'ソファ',sofaNap:'ソファ',window:'窓際',sun:'窓際の日だまり',shelf:'本棚',plant:'植物のそば',lamp:'ランプのそば',bed:'ベッド',bedSit:'ベッド',rug:'ラグの上',cushion:'クッション',play:'子犬のそば',feed:'餌の器のそば',pet:'子犬のそば',
  fridge:'冷蔵庫',sink:'流し',cook:'調理台',eat:'食卓',clear:'食卓',here:'今いる所',robot0:'ルンバの置き場',robot1:'ルンバの置き場',robot2:'ルンバの置き場',catplay:'猫のそば',watch:'ルンバの見える所'};
function walkText(){
  var f=state.action==='wander'?resFloor:spotFloor(state.spot);
  return(f+1)+'階の'+(PLACES[state.spotKey]||'次の場所')+'へ歩いています。';
}
function arrive(){
  var id=state.action,act=ACTIONS[id];
  state.phase='action';state.actionT=0;state.seg=null;state.gaitUse=false;
  if(state.spot.carried)state.spot=SPOTS[state.spotKey];
  state.mugIn=mugGrip;state.moveLogged=null;
  state.prevSpot=state.spot;state.prevSpotKey=state.spotKey;state.bagKeep=false;
  if(state.spot.mode)residentPos.set(state.spot.pos[0],state.spot.pos[1],state.spot.pos[2]);
  else residentPos.y=standY(residentPos.x,residentPos.z); /* standing spots keep the x/z the walk ended on */
  setActionUI(id);
  addLog(act.logs[Math.floor(Math.random()*act.logs.length)]);
  if(act.joint){
    joint.kind=act.joint;joint.t=0;joint.cycles=0;joint.done=false;joint.logged={};joint.ballBack=false;
    joint.phase=act.joint==='play'?'pick':act.joint==='feed'?'pour':'settle';
    joint.bagFromFloor=bagFloor.on;joint.grabT=0;joint.left=kibble.scale.x;
    state.lastJointAt=state.clock;
    joint.waitDog=!!dogCommand;joint.waitT=0; /* starts when the puppy has arrived on this floor */
  }
  kitArrive(id);
  if(id==='playCat'){state.lastJointAt=state.clock;callCat();}
  if(state.queued){var qn=state.queued;state.queued=null;startAction(qn,false);}
}
function finishAction(){
  var id=state.action,band=bandIndex(displayHour());
  if(task.on){
    if(KIT.hold==='basket')startAction('cook',false,true);
    else if(KIT.hold==='plate')startAction('setdown',false,true);
    else if(id==='typing'){state.actionT=0;state.dur=rand(14,22);}
    else state.dur=state.actionT+1; /* taskDrive takes it from here */
    return;
  }
  /* a job in several steps goes on to its next one, also when a state is chosen by hand */
  var step=id==='wash'?KIT.after:ACTIONS[id].next;
  if(id==='cleanPlace'&&manualMode==='clean')step='cleanWatch';
  if(step){if(id==='wash')KIT.after=null;startAction(step,false,true);return;}
  if(manualMode!=='auto'&&MANUAL_ACTIONS[manualMode]!==id){startAction(MANUAL_ACTIONS[manualMode],false);return;}
  if(manualMode!=='auto'&&MANUAL_ACTIONS[manualMode]===id){
    /* stay in the manually chosen state until switched back to auto */
    if(id==='sleep'){state.rollFlip*=-1;state.actionT=0;state.dur=rand(30,45);return;}
    if(isJoint(id)||id==='playCat'){state.dur=rand(ACTIONS[id].dur[0],ACTIONS[id].dur[1]);arrive();return;}
    state.actionT=0;state.dur=rand(ACTIONS[id].dur[0],ACTIONS[id].dur[1]);
    return;
  }
  var next=null;
  if(state.chain){next=state.chain;state.chain=null;}
  else if(id==='sleep'){
    state.sleepCycles++;
    if(band!==0&&band!==6){next='yawn';state.chain=Math.random()<.5?'window':'coffeeSofa';}
    else if(state.sleepCycles>=3&&Math.random()<.5){next='yawn';state.chain='sleep';state.sleepCycles=0;}
    else{ /* roll over and keep sleeping */
      state.rollFlip*=-1;state.actionT=0;state.dur=rand(30,45);
      addLog('寝返りを打ちました');return;
    }
  }
  else if(id==='yawn'){
    if(band===0||band===6)next='sleep';
    else next=Math.random()<.55?'window':(Math.random()<.5?'coffeeSofa':'stretch');
  }
  else if(id==='bookshelf'&&Math.random()<.72)next='reading';
  else if(id==='lamp'&&Math.random()<.6)next='reading';
  else if(id==='wander'&&state.wanderLeft>0){state.wanderLeft--;next='wander';}
  else if(band===0)next='sleep';
  else if(band===6&&Math.random()<.45)next='sleep';
  if(!next&&band!==0&&!isJoint(id)&&state.clock-state.lastJointAt>75){
    next=JOINT_KINDS[state.jointCycle++%JOINT_KINDS.length];
  }
  if(!next){
    next=pickWeighted(id);
    if(next==='wander')state.wanderLeft=Math.floor(rand(1,3));
    if(next==='sleep'&&band!==0&&band!==6)next='reading';
  }
  startAction(next,false);
}
var booting=true;
function checkSleepMismatch(force){
  if(booting)return;
  var band=bandIndex(displayHour());
  if(manualMode!=='auto'||task.on)return;
  if(state.phase!=='action')return;
  if(!force&&band===state.lastBand)return;
  state.lastBand=band;
  if(band===0&&state.action!=='sleep'&&state.action!=='yawn'){
    addLog('夜更けです。そろそろ寝ます');
    state.chain=null;startAction('sleep',false);
  }else if(band!==0&&band!==6&&state.action==='sleep'){
    addLog('朝になりました。起きます');
    state.chain=null;startAction('yawn',false);
  }
}

/* ---------- pose animation ---------- */
/* Poses are defined by hand + elbow targets in body space and the two arm
   segments are aimed at them, so hands land where the action needs them:
   on the keyboard, on top of the head, on the book corners, on the can. */
function V(x,y,z){return new THREE.Vector3(x,y,z);}
var pose={look:0,
  leanX:0,leanZ:0,lieX:0,eye:1,yawn:0,squash:1,footZ:.03,footY:-.43,footPitch:0,bob:0,
  xFootZ:0,xFootY:0,sip:0,stL:0,stR:0,aL:{w:0,v:V(0,0,0)},aR:{w:0,v:V(0,0,0)},
  handL:V(-.325,-.2,.035),elbowL:V(-.38,-.14,-.16),
  handR:V(.325,-.2,.035),elbowR:V(.38,-.14,-.16)
};
var blinkT=rand(1.5,4),blinking=0;
var pupilTarget={x:0,y:0};
function basePose(){
  return{leanX:0,leanZ:0,lieX:0,eye:1,yawn:0,squash:1,footZ:.03,footY:-.43,footPitch:0,bob:0,
    handL:V(-.325,-.2,.035),elbowL:V(-.38,-.14,-.16),
    handR:V(.325,-.2,.035),elbowR:V(.38,-.14,-.16),
    xFootZ:0,xFootY:0,hwL:null,hwR:null,sip:0,stL:0,stR:0,
    bagHand:V(.17,-.05,.24),bagRotX:0,bagPut:0,look:0};
}
/* One gait cycle for a foot, phase-driven by distance travelled.
   The cycle length is 4A (A = half the fore-aft foot travel), so during
   the stance half the foot moves +A -> -A at exactly body speed and
   stays planted on the floor; during the swing half it lifts (sin^2,
   zero vertical velocity at liftoff/touchdown) and returns -A -> +A
   with matching end velocities, so there is no skating or popping.
   pitch rolls heel-strike -> flat -> toe-off, toe-up while swinging. */
function gaitFoot(phase,A,toe){
  var u=((phase/(Math.PI*2))%1+1)%1;
  if(u<.5){
    var v=u*2;
    /* toe: the resident's foot rolls onto the toes and kicks off at the end
       of the stance; the puppy's legs keep the gentler roll */
    var p1=toe?lerp(-.12,.2,smoothstep(.1,.7,v))+.3*smoothstep(.72,1,v):lerp(-.12,.22,smoothstep(.15,.95,v));
    return{z:A*(1-2*v),lift:.1*smoothstep(.72,1,v)+.03*(1-smoothstep(0,.22,v)),
      pitch:p1,stance:true};
  }
  var w=(u-.5)*2,s=Math.sin(Math.PI*w);
  return{z:A*(-8*w*w*w+12*w*w-2*w-1),lift:s*s,
    pitch:lerp(toe?.5:.22,-.12,smoothstep(.1,.9,w)),stance:false};
}
function footContact(top){return (top-residentPos.y)/RESIDENT_SCALE;}
var DESK_HAND={x:-3.585,y:1.18,zL:-1.31,zR:-.97,zC:-1.14};
/* the right hand's place (body space) while the cup is carried and at the sip; at the sip the near rim touches the mouth */
var MUG_HAND0=V(.212,-.08,.299),MUG_HAND1=V(.082,.155,.272);
/* carried at chest height: above the desk top, the laptop and the low table */
var MUG_CARRY=V(.212,.14,.299),MUG_ELBOW_CARRY=V(.36,-.05,.08),MUG_ELBOW0=V(.36,-.16,-.02);
var MUG_TILT=.3,MUG_YAW0=.5,MUG_YAW1=.9;
var _hv=new THREE.Vector3();
/* a point above the puppy's head, on Jolly's side of it, with a small stroking motion */
function dogPetTarget(t){
  dogHead.getWorldPosition(_hv);
  var px=residentPos.x-_hv.x,pz=residentPos.z-_hv.z,pl=Math.hypot(px,pz)||1;
  var fd=joint.kind==='feed',near=fd?.09:.08,up=fd?.07:.13;
  return V(_hv.x+px/pl*near+Math.sin(t*3.2)*.03,_hv.y+up,_hv.z+pz/pl*near+Math.cos(t*3.2)*.03);
}
/* an arm hanging straight, a little out from the round body; ph = fore-aft swing (rad, + forward) */
function hangArm(d,side,ph){
  var b=(side<0?armL:armR).base,l=ARM_L1+ARM_L2,co=l*Math.cos(.42);
  (side<0?d.handL:d.handR).set(b.x+side*l*Math.sin(.42),b.y-co*Math.cos(ph),b.z+co*Math.sin(ph));
  (side<0?d.elbowL:d.elbowR).set(side*.38,-.14,-.16);
  if(side<0)d.stL=1;else d.stR=1;
}
/* how far the body turns toward the puppy's head; side = stroking hand (-1 left, +1 right) */
function dogLook(side){
  dogHead.getWorldPosition(_hv);
  var b=angleDiff(residentRotY,Math.atan2(_hv.x-residentPos.x,_hv.z-residentPos.z));
  return clamp(b-side*(joint.kind==='feed'?.3:joint.kind==='play'?.2:.15),-.8,.8);
}
function setArms(d,x,y,z){
  d.stL=d.stR=0;
  d.handL.set(-x,y,z);d.handR.set(x,y,z);
  d.elbowL.set(-x-.06,y+.1,z-.25);d.elbowR.set(x+.06,y+.1,z-.25);
}
/* reaching out to the cup, gripping it and lifting it straight up before drawing it in (u = seconds) */
function mugTake(d,u,place){
  var rch=smoothstep(0,.35,u)*(1-smoothstep(.85,1.3,u));
  d.leanX+=.1*rch;d.leanZ-=.1*rch;
  if(u<.95)d.hwR=mugRestHand(place,.12*smoothstep(.62,.88,u));
}
/* taking up / setting down the book (from bookT): lean to its side, then sit over the open pages;
   the hands that hold it are put on it in updateBook */
function bookPose(d){
  var rch=smoothstep(0,.45,bookT)*(1-smoothstep(.75,1.4,bookT)),op=smoothstep(BOOK_LAP-.2,BOOK_T,bookT);
  d.leanX=lerp(.05,.15,op)+.08*rch;d.leanZ=.14*rch;
  d.elbowL.set(-.37,-.16,-.02);d.elbowR.set(.37,-.16,-.02);
  d.handL.set(-.21,-.13,.2);d.handR.set(.21,-.13,.2);
  if(bookT>=BOOK_LAP){d.handL.set(-.245,-.004,.337);d.handR.set(.245,-.004,.337);}
  pupilTarget.y=-.03;pupilTarget.x=-.024*rch;
}
/* taking up / using / putting back the phone, the can and the book of the shelf; the hands on them are placed in updateHeld */
function heldPose(d,k,t){
  var T=HELD[k].t,rch=smoothstep(0,.45,T)*(1-smoothstep(.75,1.4,T)),op;
  if(k==='phone'){
    op=smoothstep(.6,HELD.phone.end,T);
    d.leanX=lerp(.08,.19,op);d.leanZ=.2*rch;
    hangArm(d,1,.2);
    d.elbowL.set(-.36,-.15,-.02);d.handL.set(-.21,-.13,.2);
    pupilTarget.y=-.028;pupilTarget.x=-.024*rch;
    if(op>=1&&Math.sin(t*.8)>.92)d.bob=Math.abs(Math.sin(t*12))*.012;
  }else if(k==='can'){
    rch=smoothstep(0,.6,T)*(1-smoothstep(.9,1.55,T));
    d.leanX=.02+.06*rch;d.leanZ=.1*rch;
    d.elbowL.set(-.4,-.06,-.02);d.elbowR.set(.4,-.06,-.02);
    if(T<.8){hangArm(d,-1,.09);hangArm(d,1,.09);}
    pupilTarget.y=-.022;pupilTarget.x=-.024*rch;
  }else{
    rch=smoothstep(0,.45,T)*(1-smoothstep(SHELF_OUT-.6,SHELF_OUT,T));op=smoothstep(SHELF_LAP-.2,HELD.shelf.end,T);
    d.leanX=lerp(.07,.15,op)+.03*rch;d.leanZ=-.08*rch;
    d.elbowL.set(-.37,-.16,-.02);d.elbowR.set(lerp(.42,.37,op),lerp(-.04,-.16,op),lerp(-.16,-.02,op));
    d.handL.set(-.21,-.13,.2);d.handR.set(.21,-.13,.2);
    pupilTarget.y=lerp(.016,-.03,op);
  }
}
/* Pose for the movement segments: crouch, hop, land and so on. */
function mvPose(d,seg,spot,top){
  var sp=clamp(seg.t,0,1),e=easeInOut(sp),sc=Math.sin(sp*Math.PI),k=seg.kind;
  var feet=seg.feet||(k==='hop'?'air':(k==='step'||k==='turn'||k==='crouch')?'floor':'seat');
  if(feet==='seat'&&spot){
    if(spot.foot==='sit'){d.footZ=spot.footZ||.27;d.footPitch=-.5;d.footY=footContact(top);}
    else if(spot.foot==='sitfloor'){d.footZ=.3;d.footPitch=-.15;d.footY=footContact(top);}
  }else if(feet==='air'){d.footZ=.12;d.footY=-.37;d.footPitch=-.35;}
  switch(k){
    case 'crouch':
      d.squash=1-.14*e;
      if(seg.mode==='back'){d.leanX=.05;setArms(d,.31,.17,-.12);}
      else{d.leanX=.28;setArms(d,.3,.2,.22);}
      break;
    case 'hop':
      d.squash=1+.07*sc;d.leanX=seg.mode==='back'?-.04:.12;setArms(d,.38,.13,.06);
      break;
    case 'land':
      d.squash=1-.2*(1-smoothstep(0,1,sp));d.leanX=.1*(1-sp);setArms(d,.34,-.18,0);
      break;
    case 'push':
      d.squash=1-.1*e;d.leanX=.12;setArms(d,.34,-.24,0);
      break;
    case 'sitdown':case 'standup':
      d.squash=1-.1*sc;d.leanX=.15*sc;
      if(sc>.15)setArms(d,.35,-.24,.1);
      break;
    case 'bedsit':case 'bedstand':
      if(k==='bedstand')e=1-e;
      d.squash=1-.08*sc;d.leanX=.12*sc;d.footZ=lerp(.03,.27,e);d.footPitch=-.3*e;d.footY=lerp(-.43,-.36,e);
      setArms(d,.33,-.15,.12);
      break;
    case 'lie':case 'rise':{
      /* lie: q goes from 0 (sitting) to 1 (lying) */
      var q=k==='lie'?smoothstep(.22,1,sp):1-smoothstep(.03,.9,sp);
      d.lieX=-LIE_X*q;d.footZ=lerp(.27,.03,q);d.footPitch=lerp(-.3,.1,q);d.footY=lerp(-.36,-.43,q);
      d.squash=1-.04*sc;d.leanX=0;
      setArms(d,.24,-.1,.22);
      break;}
    case 'cover':case 'uncover':
      d.lieX=-LIE_X;d.footZ=.03;d.footY=-.43;d.footPitch=.1;d.leanX=0;
      d.eye=k==='cover'?1-smoothstep(.75,1,sp):smoothstep(0,.25,sp);
      /* the arms go from the fold to where they rest under the duvet */
      e=k==='cover'?smoothstep(.7,.98,sp):1-smoothstep(0,.3,sp);
      setArms(d,lerp(.24,.25,e),lerp(.02,-.15,e),lerp(.2,.13,e));
      break;
    case 'swivel':
      d.leanX=.05;setArms(d,.33,-.15,.06);
      break;
    case 'takemug':
      d.leanX=.06;d.leanZ=0;
      d.handR.copy(MUG_CARRY);d.elbowR.copy(MUG_ELBOW_CARRY);
      mugTake(d,sp*1.5,seg.place);
      break;
    case 'putmug':{
      var u=sp*1.6,rh=smoothstep(0,.45,u)*(1-smoothstep(1.15,1.5,u));
      d.leanX=.05+.07*rh;d.leanZ=-.1*rh;
      d.handR.copy(MUG_CARRY);d.elbowR.copy(MUG_ELBOW_CARRY);
      /* lowered onto its place from above, then let go */
      if(u<1.2)d.hwR=mugRestHand(seg.place,.12*(1-smoothstep(.60,.88,u)));
      break;}
    case 'putbook':
      bookPose(d);
      break;
    case 'putback':
      heldPose(d,seg.held,0);
      break;
    case 'putbag':
      d.leanX=.12+.12*sc;d.bagPut=smoothstep(.1,.9,sp);
      d.handL.set(-.24,-.13,.19);d.handR.set(.24,-.13,.19);
      break;
    case 'putball':
      d.leanX=.05+.2*sc;d.leanZ=.1*sc;
      d.handR.set(.24,-.13,.19);d.elbowL.set(-.44,-.2,.06);
      d.hwL=V(BALL_HOME.x,BALL_HOME.y+.03,BALL_HOME.z);
      break;
  }
}
function desiredPose(t){
  var d=basePose();
  var spot=state.spot,foot=spot?spot.foot:'stand';
  var top=spot?(spot.seatTop!==undefined?spot.seatTop:FLOOR_TOP+rugLift(spot.pos[0],spot.pos[2])):FLOOR_TOP;
  if(foot==='sit'){d.footZ=spot.footZ||.27;d.footY=footContact(top);d.footPitch=-.5;}
  if(foot==='sitfloor'){d.footZ=.3;d.footY=footContact(top);d.footPitch=-.15;}
  pupilTarget.x=0;pupilTarget.y=0;
  d.squash=1+Math.sin(t*1.35)*.004;
  var ph=state.phase;
  if(ph==='walk'||ph==='stairs'||ph==='exit'||ph==='mount'||ph==='slide'){
    /* Arms swing opposite to the same-side leg (left leg forward while
       the left arm is back); bob, sway, squash and yaw are applied in
       applyPose, synced to the gait. */
    var sws=Math.sin(state.walkPhase),swc=Math.cos(state.walkPhase),amp=state.gaitAmp;
    var swing=rushing()?1.55:1;
    d.handL.set(-.325,-.2+Math.abs(sws)*.01*amp,.035-swc*.08*swing*amp);
    d.handR.set(.325,-.2+Math.abs(sws)*.01*amp,.035+swc*.08*swing*amp);
    d.elbowL.set(-.38,-.14,-.16-swc*.04*amp);
    d.elbowR.set(.38,-.14,-.16+swc*.04*amp);
    var sg=ph==='walk'||ph==='stairs'?null:(state.seg||state.segs[state.segI]);
    if(!sg||sg.kind==='step'||sg.kind==='turn'){hangArm(d,-1,.06-swc*.38*swing*amp);hangArm(d,1,.06+swc*.38*swing*amp);}
    d.leanX=rushing()?.21:.045;d.leanZ=sws*.04*amp;d.bob=0;
    d.footZ=.04;d.footY=-.43;d.footPitch=0;
    if(sg)mvPose(d,sg,spot,top);
    /* the cup in the hand: the right arm holds it still while the rest of the body walks, hops and lands */
    if(mugGrip&&!(sg&&(sg.kind==='takemug'||sg.kind==='putmug'))){d.handR.copy(MUG_CARRY);d.elbowR.copy(MUG_ELBOW_CARRY);d.stR=0;}
    return taskPose(d);
  }
  var id=state.action,at=state.actionT;
  switch(id){
    case 'typing':{
      /* hands rest on the palm-rest strip in front of the laptop and tap
         with alternating lifts, pause now and then, and the right hand
         sometimes strokes the touchpad. Targets are world points on the
         laptop, so the hands stay on it while the body moves. */
      var active=smoothstep(-.55,-.1,Math.sin(t*.5));
      var pad=smoothstep(.8,.93,Math.sin(t*.37+1.3));
      var tapL=Math.max(0,Math.sin(t*10.5+task.tap))*.025*active*(1-pad*.7);
      var tapR=Math.max(0,Math.sin(t*10.5+task.tap+Math.PI))*.025*active*(1-pad);
      var drift=Math.sin(t*.8)*.025*active;
      d.leanX=.11;d.bob=Math.sin(t*2.2)*.004;
      d.elbowL.set(-.36+Math.sin(t*.9)*.03,-.15,-.04);
      d.elbowR.set(.36+Math.sin(t*.9+1)*.03,-.15,-.04);
      d.handL.set(-.2,-.05,.26);d.handR.set(.2,-.05,.26);
      d.hwL=V(DESK_HAND.x,DESK_HAND.y+tapL,DESK_HAND.zL+drift);
      d.hwR=V(DESK_HAND.x,DESK_HAND.y+tapR,lerp(DESK_HAND.zR-drift,DESK_HAND.zC+Math.sin(t*2.1)*.035,pad));
      pupilTarget.y=-.02;pupilTarget.x=Math.sin(t*.7)*.014;
      break;}
    case 'thinking':
      /* right hand on top-side of the head, scratching in small strokes;
         left hand rests on the laptop's palm rest. Hands never cross. */
      d.leanX=.08;d.leanZ=-.07;
      d.elbowL.set(-.36,-.15,-.02);d.handL.set(-.2,-.05,.26);
      d.hwL=V(DESK_HAND.x,DESK_HAND.y,DESK_HAND.zL);
      d.elbowR.set(.4,.08,-.06);
      d.handR.set(.265,.25+Math.sin(t*6.2)*.008,.09+Math.sin(t*6.2)*.018);
      pupilTarget.y=.024;pupilTarget.x=.02;
      d.bob=Math.sin(t*1.8)*.005;
      break;
    case 'coffeeDesk':case 'coffeeSofa':{
      /* the handle is turned toward the body at an angle; at the sip the rim reaches the mouth
         (the arm reaches up with the shoulder, and the body leans back) */
      var mk=id==='coffeeDesk'?'desk':'sofa',held=mugGrip;
      var cyc=(Math.max(at-1.0,0)%4.6)/4.6;
      var sip=(held&&at>1.0)?smoothstep(.52,.66,cyc)*(1-smoothstep(.8,.94,cyc)):0;
      /* between sips the cup is kept above the desk top; on the sofa it rests low over the lap */
      var h0=mk==='desk'?MUG_CARRY:MUG_HAND0,e0=mk==='desk'?MUG_ELBOW_CARRY:MUG_ELBOW0;
      d.leanX=.06-sip*.18;d.leanZ=0;
      d.elbowL.set(-.36,-.15,-.02);
      if(id==='coffeeDesk'){d.handL.set(-.2,-.05,.26);d.hwL=V(DESK_HAND.x,DESK_HAND.y,DESK_HAND.zL);}
      else d.handL.set(-.21,-.13,.2);
      d.elbowR.set(.36,lerp(e0.y,-.03,sip),lerp(e0.z,.1,sip));
      d.handR.set(lerp(h0.x,MUG_HAND1.x,sip),lerp(h0.y,MUG_HAND1.y,sip),lerp(h0.z,MUG_HAND1.z,sip));
      /* first the right hand reaches out to the cup standing on the desk / sofa arm and takes it */
      if(!state.mugIn)mugTake(d,at,mk);
      d.eye=1-sip*.8;d.sip=sip;
      pupilTarget.y=-.01;
      break;}
    case 'reading':{
      /* the book is taken up from the seat, opened, and held with both hands at its outer edges, gaze on the pages */
      bookPose(d);
      if(bookT<BOOK_T)break;
      d.leanZ=Math.sin(t*.7)*.018;
      var pc=(at%5.2)/5.2;
      bookFlip=pc<.05?0:smoothstep(.84,.98,pc);
      if(bookFlip>.02&&bookFlip<.98){
        var fa=Math.sin(bookFlip*Math.PI);
        d.handR.set(lerp(.245,.12,bookFlip),-.004+fa*.09,.337+fa*.01);
        d.elbowR.set(.38,-.08,0);
      }
      pupilTarget.x=Math.sin(t*1.4)*.022;
      break;}
    case 'sofaNap':
      d.leanZ=.34;d.leanX=.04;d.eye=0;
      d.elbowL.set(-.36,-.14,-.02);d.handL.set(-.27,-.15,.16);
      d.elbowR.set(.36,-.14,-.02);d.handR.set(.27,-.15,.16);
      d.squash=1+Math.sin(t*1.5)*.016;
      break;
    case 'sun':
      d.leanX=-.09;d.eye=0;
      d.elbowL.set(-.4,-.12,-.06);d.handL.set(-.35,-.15,.05);
      d.elbowR.set(.4,-.12,-.06);d.handR.set(.35,-.15,.05);
      d.leanZ=Math.sin(t*.6)*.03;d.squash=1+Math.sin(t*1.6)*.012;
      break;
    case 'window':
      /* right palm toward the glass, gazing outside */
      d.leanX=.06;
      hangArm(d,-1,.09);
      d.elbowR.set(.37,-.08,0);
      d.handR.set(.15,.1+Math.sin(t*1.6)*.008,.24);
      d.leanZ=Math.sin(t*.5)*.02;
      pupilTarget.x=Math.sin(t*.45)*.024;pupilTarget.y=.012;
      break;
    case 'wander':
      d.leanZ=Math.sin(t*.8)*.03;
      hangArm(d,-1,.05+Math.sin(t*1.5)*.1);hangArm(d,1,.05-Math.sin(t*1.5)*.1);
      pupilTarget.x=Math.sin(t*.7)*.028;
      break;
    case 'bookshelf':{
      /* browse along the row, settle on one spine, pull that book out past the right side, turn to the room and open it
         (updateHeld); it is shut and pushed back into its place before the next action */
      if(HELD.shelf.t>0){heldPose(d,'shelf',t);break;}
      var s1=Math.max(1.4,state.dur*.16),scan=1-smoothstep(s1,s1+.8,at),sr=HELD.shelf.rest;
      d.leanX=.07;
      d.elbowL.set(-.36,-.15,-.02);d.handL.set(-.21,-.13,.2);
      d.elbowR.set(.37,-.06,0);d.handR.set(.17,0,.23);
      d.hwR=V(sr.x+SHELF_HAND.z*RESIDENT_SCALE+.05*scan,sr.y+SHELF_HAND.y*RESIDENT_SCALE+Math.sin(at*2.3)*.04*scan,lerp(sr.z,.70,scan)+Math.sin(at*1.7)*.2*scan);
      pupilTarget.y=.016;pupilTarget.x=Math.sin(at*1.7)*.02*scan;
      break;}
    case 'water':
      heldPose(d,'can',t);
      break;
    case 'lamp':{
      /* the lamp is switched by stepping on the edge of its base: the
         right foot reaches out, lifts, and presses down */
      var rch=smoothstep(.5,1.4,at)*(1-smoothstep(2.7,3.5,at));
      var prs=smoothstep(1.6,2.2,at)*(1-smoothstep(2.35,2.9,at));
      d.leanX=.05;d.leanZ=-.13*rch;
      hangArm(d,-1,.09);
      hangArm(d,1,.09);
      d.xFootZ=rch*.316; /* the foot reaches out to the edge of the lamp base */
      d.xFootY=rch*(.0254+(1-prs)*.07);
      if(at>=2.2&&!state.lampToggled){
        state.lampToggled=true;
        var eff=lampEffective(displayHour());
        state.lampOverride=!eff;
        addLog(state.lampOverride?'ランプを点けました':'ランプを消しました');
      }
      break;}
    case 'sleep':
      d.lieX=-LIE_X;d.eye=0;d.footZ=.03;d.footY=-.43;d.footPitch=.1;
      d.elbowL.set(-.36,-.13,-.02);d.handL.set(-.25,-.15,.13);
      d.elbowR.set(.36,-.13,-.02);d.handR.set(.25,-.15,.13);
      d.leanZ=.1*state.rollFlip+Math.sin(t*.5)*.02;
      d.squash=1+Math.sin(t*1.35)*.02;
      break;
    case 'yawn':{
      var yc=(at%3.6)/3.6;
      var up=smoothstep(.08,.32,yc)*(1-smoothstep(.72,.95,yc));
      d.elbowL.set(lerp(-.36,-.4,up),lerp(-.14,.1,up),-.04);
      d.elbowR.set(lerp(.36,.4,up),lerp(-.14,.1,up),-.04);
      d.handL.set(lerp(-.27,-.25,up),lerp(-.16,.29,up),.04);
      d.handR.set(lerp(.27,.25,up),lerp(-.16,.29,up),.04);
      d.leanX=lerp(.05,-.1,up);d.yawn=up;d.eye=1-up*.9;
      d.squash=1+up*.035;
      break;}
    case 'stretch':{
      var sc=(at%5.6)/5.6;
      if(sc<.5){var s1=Math.sin(sc*2*Math.PI);
        d.leanZ=s1*.19;d.leanX=-.03;
        d.elbowL.set(-.4,.08,-.04);d.elbowR.set(.4,.08,-.04);
        d.handL.set(-.25,.29,.03);d.handR.set(.25,.29,.03);}
      else{var s2=Math.sin((sc-.5)*2*Math.PI);
        d.leanX=.12+s2*.26;
        d.elbowL.set(-.36,-.15,-.02);d.elbowR.set(.36,-.15,-.02);
        d.handL.set(-.26,-.18,.14);d.handR.set(.26,-.18,.14);}
      d.eye=.6;
      break;}
    case 'dance':{
      var beat=Math.sin(t*4.6);
      d.bob=Math.abs(Math.sin(t*4.6))*.045;
      d.leanZ=Math.sin(t*2.3)*.09;d.leanX=.04;
      d.elbowL.set(-.4,.04+beat*.04,-.04);d.elbowR.set(.4,.04-beat*.04,-.04);
      d.handL.set(-.27,.25+beat*.06,.04);
      d.handR.set(.27,.25-beat*.06,.04);
      d.squash=1+Math.abs(beat)*.02;
      break;}
    case 'phone':
      heldPose(d,'phone',t);
      break;
    case 'playDog':{
      /* seated on the floor facing the puppy; the ball is handled with the left hand; phases driven by joint */
      d.leanX=.1;
      d.elbowL.set(-.36,-.15,-.02);d.handL.set(-.24,-.13,.19);
      d.elbowR.set(.36,-.15,-.02);d.handR.set(.24,-.13,.19);
      pupilTarget.y=-.012;
      if(joint.phase==='call'){
        /* ball held up in the left hand, right hand pats the knee */
        d.handL.set(-.22,.06+Math.sin(t*2.4)*.018,.31);
        d.elbowL.set(-.4,-.02,.06);
        d.handR.set(.24,-.13+Math.abs(Math.sin(t*3.2))*.04,.19);
        d.leanX=.12;d.bob=Math.abs(Math.sin(t*3.2))*.008;
      }else if(joint.phase==='throw'){
        var tt=clamp(joint.t/.95,0,1);
        var wind=smoothstep(0,.45,tt),rel=smoothstep(.45,.62,tt);
        d.leanX=lerp(.04,.2,rel);d.leanZ=lerp(.06,-.05,rel);
        d.elbowL.set(-.42,.06,-.08);
        /* the hand carrying the ball swings out to the side and back first, then forward, so the ball never passes through the body */
        var wx=lerp(-.22,-.44,smoothstep(0,.5,wind)),wz=lerp(.31,.02,smoothstep(.3,1,wind)),wy=lerp(.06,.24,wind);
        d.handL.set(lerp(wx,-.2,smoothstep(.6,1,rel)),lerp(wy,.03,rel)+Math.sin(rel*Math.PI)*.05,lerp(wz,.3,rel));
      }else if(joint.phase==='pick'&&joint.t<=1e-6){d.leanX=-.12;}else if(joint.phase==='pick'){
        /* lean toward the ball on the floor, left hand on it, then lift it */
        var pk=smoothstep(0,.45,joint.t)*(joint.ball==='held'?1-smoothstep(.6,1.2,joint.t):1); /* the body stays down on the ball until the hand is on it */
        /* a ball lying farther away is reached by leaning further forward */
        var bdx=ballProp.position.x-residentPos.x,bdz=ballProp.position.z-residentPos.z;
        d.leanX=.1+(.2+clamp((Math.hypot(bdx,bdz)-.45)*1.6,0,.3)+(joint.ball==='held'?0:clamp((joint.t-1)*.3,0,.3)))*pk;d.leanZ=.12*pk; /* a ball that is still out of reach: bend down deeper */
        d.elbowL.set(-.44,-.2,.06);
        d.handL.set(-.22,.05,.31);
        if(joint.ball!=='held'||((joint.heldT||0)<.4&&joint.t<1.6))d.hwL=V(ballProp.position.x,ballProp.position.y+.02,ballProp.position.z);
        d.handR.set(.24,-.13,.19);
        pupilTarget.y=-.04;
      }else if(joint.phase==='chase'||joint.phase==='return'){
        d.leanX=.14;d.leanZ=Math.sin(t*1.8)*.035;
        d.bob=Math.abs(Math.sin(t*3.6))*.01;
        pupilTarget.x=Math.sin(t*1.1)*.02;
      }else if(joint.phase==='pet'){
        /* left hand strokes the head of the puppy sitting in front */
        d.leanX=.3;d.leanZ=.1;d.look=dogLook(-1);
        d.elbowL.set(-.42,-.05,.04);
        d.handL.set(-.4,-.05,.15);
        d.hwL=dogPetTarget(t);
        d.eye=.8;pupilTarget.x=-.028;pupilTarget.y=-.03;
      }
      break;}
    case 'feedDog':{
      d.bagPut=1;
      d.leanX=.16;
      d.elbowL.set(-.36,-.15,-.02);d.handL.set(-.24,-.13,.19);
      d.elbowR.set(.36,-.15,-.02);d.handR.set(.24,-.13,.19);
      pupilTarget.y=-.02;
      if(joint.phase==='pour'){
        /* both hands tip the food bag over the bowl */
        var pp=smoothstep(.15,.4,joint.t/3.2)*(1-smoothstep(.82,1,joint.t/3.2));
        d.leanX=.16+pp*.14;
        d.handL.set(lerp(-.24,-.16,pp),lerp(-.13,-.12,pp),lerp(.19,.19,pp));
        d.elbowL.set(-.36,-.14,-.02);
        d.handL.set(lerp(-.24,-.11,pp),lerp(-.13,-.04,pp),lerp(.19,.3,pp));
        var ho=joint.bagFromFloor?smoothstep(.45,1.3,joint.t):1;
        d.bagHo=ho;
        var r0x,r0y,r0z;
        if(joint.bagFromFloor){
          /* the right hand comes across to the bag while it is still in the left hand, and takes hold on the right side of it */
          var rk=smoothstep(.2,.8,ho),cbx=lerp(-.29,0,ho);
          r0x=lerp(.24,cbx+.12,rk);r0y=lerp(-.13,-.1,rk);r0z=lerp(.19,lerp(.26,.34,ho),rk);
        }else{r0x=.2;r0y=-.09;r0z=.23;}
        d.handR.set(lerp(r0x,.12,pp),lerp(r0y,0,pp),lerp(r0z,.3,pp));
        d.elbowR.set(.37,-.12,0);
        d.bagHand.set(lerp(joint.bagFromFloor?0:.17,0,pp),lerp(-.05,-.04,pp),lerp(joint.bagFromFloor?.34:.24,.34,pp));
        d.bagRotX=pp*1.0;
        /* once the bag is empty it is set down on the floor at the right side */
        var bLift=joint.bagFromFloor?1-smoothstep(0,.55,joint.t):0;
        d.bagPut=Math.max(bLift,smoothstep(.84,1,joint.t/3.2));
        if(bLift>.4&&bagFloor.on){d.hwL=V(bagFloor.x,FY[0]+FLOOR_TOP+rugLift(bagFloor.x,bagFloor.z)+.14,bagFloor.z);d.leanX+=.1;d.leanZ=.14*bLift;}
        /* setting the empty bag down: the left hand carries it to the floor spot at the left side (it never crosses the lap) */
        var pe=smoothstep(.8,.96,joint.t/3.2);
        if(pe>.001){var pb=bagFloor.on?[bagFloor.x,bagFloor.z]:bagBeside();
          var hc=d.handL.clone();body.localToWorld(hc);
          d.hwL=hc.lerp(V(pb[0],FY[0]+FLOOR_TOP+rugLift(pb[0],pb[1])+.14,pb[1]),pe);d.leanX+=.1*pe;d.leanZ=.14*pe;}
      }else if(joint.phase==='eat'){
        d.bagPut=1;
        d.leanX=.12;d.leanZ=Math.sin(t*.9)*.025;d.eye=.7;
      }else if(joint.phase==='pet'){
        if(!joint.petOn){ /* the puppy has not sat down yet */
          d.bagPut=1;d.leanX=.12;d.eye=.7;
        }else{
        /* the puppy sits in front, a little to the left: strokes with the left hand */
        d.leanX=.3;d.leanZ=.1;d.look=dogLook(-1);
        d.elbowL.set(-.42,-.05,.04);
        d.handL.set(-.4,-.05,.15);
        d.hwL=dogPetTarget(t);
        d.eye=.8;pupilTarget.x=-.028;pupilTarget.y=-.03;
        }
      }
      break;}
    case 'petDog':{
      /* seated, puppy lying in front, a little to the right; slow strokes */
      d.elbowL.set(-.36,-.15,-.02);d.handL.set(-.24,-.13,.19);
      d.elbowR.set(.36,-.15,-.02);d.handR.set(.24,-.13,.19);
      d.leanX=.13;
      if(!(joint.kind==='pet'&&joint.phase==='settle'&&!dogState.arrived)){ /* no reaching while the puppy is still on its way */
        d.leanX=.3;d.leanZ=-.1;d.look=dogLook(1);
        d.elbowR.set(.42,-.05,.04);
        d.handR.set(.4,-.05,.15);
        d.hwR=dogPetTarget(t*.65);
        d.eye=.8;pupilTarget.x=.028;pupilTarget.y=-.03;
      }
      d.squash=1+Math.sin(t*1.4)*.01;
      break;}
    case 'playCat':{
      /* leans a little to the cat while stroking it */
      if(CATPLAY.petting){
        var sp=smoothstep(29.4,30.2,state.actionT)*(1-smoothstep(33,34,state.actionT));
        d.leanX+=.12*sp;d.leanZ-=.08*sp; /* toward the side the cat sits on */
      }
      break;}
  }
  return taskPose(d);
}
var ANCHOR_OUT=4.5,ANCHOR_IN=4.5;
function updateAnchor(a,target,dt){
  /* the weight eases in and out at a limited speed so a hand never jumps toward / away from its target */
  var dw=0;
  if(target){
    if(a.w<.02)a.v.copy(target);else a.v.lerp(target,1-Math.exp(-dt*14));
    dw=(1-a.w)*(1-Math.exp(-dt*8));
  }else dw=(0-a.w)*(1-Math.exp(-dt*8));
  a.w+=clamp(dw,-dt*ANCHOR_OUT,dt*ANCHOR_IN);
}
var _awl=new THREE.Vector3(),_ah=new THREE.Vector3(),_bw=new THREE.Vector3(),swayYaw=0;
/* Aims one arm. A hand target pinned to a world point is converted into
   body space after the body has been posed; if the hand is out of reach
   the shoulder slides toward it (up to 15.5 cm) instead of the hand
   floating short of the object. */
function applyArm(arm,elbow,hand,anchor,st){
  st=smoothstep(0,1,st)*(1-anchor.w);if(st>.999)st=1;
  _ah.copy(hand);
  if(anchor.w>.002){
    _awl.copy(anchor.v);body.worldToLocal(_awl);
    _ah.lerp(_awl,anchor.w);
  }
  _awl.copy(_ah).sub(arm.base);
  var len=_awl.length(),ex=clamp(len-(ARM_L1+ARM_L2-.01),0,.155)*(1-st);
  if(ex>.0005){_awl.multiplyScalar(ex/len);arm.shoulder.copy(arm.base).add(_awl);}
  else arm.shoulder.copy(arm.base);
  arm.upper.position.copy(arm.shoulder);
  aimArm(arm,elbow,_ah,st);
}
var _bq=new THREE.Quaternion(),_mq=new THREE.Quaternion(),_mq2=new THREE.Quaternion(),_mq3=new THREE.Quaternion(),
    _me=new THREE.Euler(),_me2=new THREE.Euler(),_mv=new THREE.Vector3(),bagCur={p:new THREE.Vector3(),rx:0,rz:0,init:false};
/* the food bag: in the hands while pouring, then standing on the floor beside Jolly where it stays
   (a fixed world position) until the next feeding picks it up again */
function bagBeside(){
  /* the left side, a hand's width behind the shoulder line: the right side is the water bowl's side and the puppy drinks there */
  var c=Math.cos(residentRotY),sn=Math.sin(residentRotY);
  return [residentPos.x-.53*c-.05*sn,residentPos.z+.53*sn-.05*c];
}
function updateBag(d,dt){
  var sg=state.seg;
  var hand=state.action==='feedDog'&&(state.phase==='action'||(state.phase==='exit'&&sg&&sg.kind==='putbag'))&&!(bagFloor.on&&joint.phase!=='pour');
  /* in the hands (or about to be) it is worked out in body coordinates */
  if((hand||!bagFloor.on)&&bagProp.parent!==body){body.add(bagProp);bagProp.scale.setScalar(.9);}
  if(!hand&&!bagFloor.on&&state.action==='feedDog'){
    var bb=bagBeside();bagFloor.on=true;bagFloor.x=bb[0];bagFloor.z=bb[1];
  }
  if(hand){
    var put=d.bagPut,fx,fz;
    var G1=.22,liftOn=joint.bagFromFloor&&state.phase==='action'&&joint.phase==='pour'&&joint.t>=G1&&armL.handPos;
    if(liftOn)put=smoothstep(.84,1,joint.t/3.2);
    else bagCur.hold=null;
    if(bagFloor.on){fx=bagFloor.x;fz=bagFloor.z;}else{var b2=bagBeside();fx=b2[0];fz=b2[1];}
    _bw.set(fx,FY[0]+FLOOR_TOP+rugLift(fx,fz)+.16,fz);body.worldToLocal(_bw);
    var bx=d.bagHand.x,by=d.bagHand.y,bz=d.bagHand.z;
    if(liftOn){
      /* the bag stays in the left hand from the grab on; it only moves on to the middle once the right hand has come to it */
      if(!bagCur.hold){bagCur.hold=new THREE.Vector3(bagCur.p.x-armL.handPos.x,bagCur.p.y-armL.handPos.y,bagCur.p.z-armL.handPos.z);}
      var hk=1-smoothstep(0,.3,joint.t-G1),hoo=d.bagHo===undefined?1:d.bagHo;
      /* held beside the palm, out in front of the belly, not inside it */
      var hx0=armL.handPos.x+bagCur.hold.x*hk-.05*(1-hk),hy0=armL.handPos.y+bagCur.hold.y*hk,hz0=armL.handPos.z+bagCur.hold.z*hk+.07*(1-hk);
      bx=lerp(hx0,bx,hoo);by=lerp(hy0,by,hoo);bz=lerp(hz0,bz,hoo);
    }
    var rput=liftOn?Math.max(put,1-smoothstep(0,.6,joint.t-G1)):put;
    var pu=joint.t/3.2;
    if(state.phase==='action'&&joint.phase==='pour'&&pu>.78&&armL.handPos){
      /* put-down: from the middle into the left hand, which carries it down to the floor; only the last bit settles it onto the spot */
      var a2=smoothstep(.78,.91,pu);
      bx=lerp(bx,armL.handPos.x-.05,a2);by=lerp(by,armL.handPos.y,a2);bz=lerp(bz,armL.handPos.z+.07,a2);
      put=smoothstep(.95,1,pu);rput=put;
    }
    var tx=lerp(bx,_bw.x,put),ty=lerp(by,_bw.y,put),tz=lerp(bz,_bw.z,put);
    var trx=lerp(d.bagRotX,-body.rotation.x,rput),trz=lerp(0,-body.rotation.z,rput);
    if(!bagCur.init){bagCur.p.set(tx,ty,tz);bagCur.rx=trx;bagCur.rz=trz;bagCur.init=true;}
    else{
      var kb=liftOn?1:1-Math.exp(-dt*14);
      bagCur.p.x+=(tx-bagCur.p.x)*kb;bagCur.p.y+=(ty-bagCur.p.y)*kb;bagCur.p.z+=(tz-bagCur.p.z)*kb;
      bagCur.rx+=(trx-bagCur.rx)*kb;bagCur.rz+=(trz-bagCur.rz)*kb;
    }
    bagProp.position.copy(bagCur.p);bagProp.rotation.set(bagCur.rx,0,bagCur.rz);
    if(put>.999&&!bagFloor.on){var b3=bagBeside();bagFloor.on=true;bagFloor.x=b3[0];bagFloor.z=b3[1];}
    if(put<.001&&bagFloor.on&&state.phase==='action'&&joint.phase==='pour'&&joint.t>.34)bagFloor.on=false;
  }else if(bagFloor.on){
    var up=FLOOR_TOP+rugOn(0,bagFloor.x,bagFloor.z)+.16;
    if(bagProp.parent!==floorG[0]){floorG[0].add(bagProp);bagProp.scale.setScalar(.9*RESIDENT_SCALE);}
    bagProp.position.set(bagFloor.x,up,bagFloor.z);bagProp.rotation.set(0,0,0);
    _bw.set(bagFloor.x,FY[0]+up,bagFloor.z);body.worldToLocal(_bw);
    bagCur.p.copy(_bw);bagCur.rx=-body.rotation.x;bagCur.rz=-body.rotation.z;bagCur.init=true;
  }else{
    bagProp.rotation.set(0,0,0);bagProp.position.set(.17,-.05,.24);bagCur.init=false;
  }
}
/* the one cup: it stands at its place (mugAt) until the right hand takes it, and stays in the hand until it is set down */
function mugRestHand(k,lift){
  var r=MUG_REST[k],c=Math.cos(r.yaw),sn=Math.sin(r.yaw),gx=MUG_GRIP_X*RESIDENT_SCALE;
  return V(r.x+gx*c,r.y+(lift||0),r.z-gx*sn);
}
var _mqa=new THREE.Quaternion(),_mqb=new THREE.Quaternion(),_mqc=new THREE.Quaternion(),_mXa=new THREE.Vector3(1,0,0),_mYa=new THREE.Vector3(0,1,0),_mg=new THREE.Vector3();
function updateMugs(){
  var sg=(state.phase==='exit'||state.phase==='mount'||state.phase==='slide')?(state.seg||state.segs[state.segI]):null;
  var coffee=!!mugPlaceOf(state.action)&&state.phase==='action';
  var place=mugAt,g=0;
  if(mugGrip){
    g=1;
    if(sg&&sg.kind==='putmug'){
      place=sg.place;g=1-smoothstep(.98,1.12,sg.t*1.6);
      if(g<=.0005){mugAt=place;mugGrip=false;g=0;}
    }
  }else if(coffee&&!state.mugIn){g=smoothstep(.5,.62,state.actionT);if(g>=.9995)mugGrip=true;}
  else if(sg&&sg.kind==='takemug'){g=smoothstep(.5,.62,sg.t*1.5);if(g>=.9995)mugGrip=true;}
  var m=mugObj,r=MUG_REST[place];
  if(g<=.0005){m.position.set(r.x,r.y,r.z);m.rotation.set(0,r.yaw,0);return;}
  /* the hand holds the handle: the cup hangs from the grip point and turns about it */
  var sp=pose.sip,hp=armR.handPos,ov=clamp(1-pose.aR.w,0,1);
  resident.updateMatrixWorld(true);
  _mv.copy(hp);body.localToWorld(_mv);
  body.getWorldQuaternion(_mq);
  var held=lerp(MUG_YAW0,MUG_YAW1,sp),face=resident.rotation.y+body.rotation.y;
  _mqa.setFromAxisAngle(_mYa,held);
  _mqb.setFromAxisAngle(_mXa,-MUG_TILT*sp);
  _mq.multiply(_mqb.multiply(_mqa));                 /* body * tilt * yaw */
  _mqa.setFromAxisAngle(_mYa,-(face+held));
  _mq.multiply(_mqa);                                /* what is left is the lean and the sip tilt */
  _mqc.set(0,0,0,1).slerp(_mq,ov);
  /* the heading of the handle goes from its own at the place to the one in the hand, always the way that keeps the cup outside the body */
  var turn=((r.yaw-face-held+.8)%(Math.PI*2)+Math.PI*2)%(Math.PI*2)-.8;
  _mqa.setFromAxisAngle(_mYa,face+held+turn*(1-ov));
  _mqc.multiply(_mqa);
  _mg.set(MUG_GRIP_X*RESIDENT_SCALE,0,0).applyQuaternion(_mqc);
  _mv.sub(_mg);
  m.position.set(lerp(r.x,_mv.x,g),lerp(r.y,_mv.y,g),lerp(r.z,_mv.z,g));
  m.quaternion.copy(_mqc);
}
/* Places the book of the sofa and puts the hands on it. Up to BOOK_GRIP it lies on the seat while the left hand comes to its near
   edge; then it hangs from that hand and swings over to the lap, where the right hand takes the other cover (BOOK_LAP) and both
   hands open it. Runs after the body has been posed and before the arms are aimed. */
var _kq=new THREE.Quaternion(),_kq2=new THREE.Quaternion(),_kr=new THREE.Vector3(),_kc=new THREE.Vector3(),_ko=new THREE.Vector3(),
    _kL=new THREE.Vector3(),_kR=new THREE.Vector3(),bookOffL=new THREE.Vector3(),bookOffR=new THREE.Vector3();
var BOOK_LAP_O=new THREE.Vector3(0,-.12,.565),BOOK_LAP_RX=.45,BOOK_OPEN_O=new THREE.Vector3(0,0,.39),BOOK_OPEN_RX=.6,
    BOOK_VIA=new THREE.Vector3(-.44,.16,.36);
/* where a hand holds a cover: the middle of its outer edge (book space, a = angle of the covers) */
function bookGrip(v,side,a){
  var c=Math.cos(a),s=Math.sin(a)*side,x=side*.31,z=lerp(.01,.075,(a-BOOK_OPEN)/(BOOK_SHUT-BOOK_OPEN));
  return v.set(x*c+z*s,-.042,-x*s+z*c).multiplyScalar(BOOK_SIZE);
}
function updateBook(dt){
  if(state.action==='reading'&&state.phase==='action')bookT=Math.min(BOOK_T,bookT+dt);
  if(bookT<BOOK_LAP)bookFlip=0;
  var op=smoothstep(BOOK_LAP,BOOK_T,bookT),a=lerp(BOOK_SHUT,BOOK_OPEN,op),b=sofaBook;
  b.userData.set(a,bookFlip);
  if(bookT<=BOOK_GRIP){
    b.position.set(BOOK_REST.x,BOOK_REST.y,BOOK_REST.z);b.quaternion.copy(BOOK_REST.q);
    if(bookT<=0)return;
  }
  body.getWorldQuaternion(_bq);
  /* the edge of the shut book as it lies on the seat, in body space */
  bookGrip(_kr,-1,BOOK_SHUT).multiplyScalar(RESIDENT_SCALE).applyQuaternion(BOOK_REST.q);
  _kr.x+=BOOK_REST.x;_kr.y+=BOOK_REST.y;_kr.z+=BOOK_REST.z;body.worldToLocal(_kr);
  _kq2.setFromAxisAngle(_mXa,lerp(BOOK_LAP_RX,BOOK_OPEN_RX,op));
  if(bookT>=BOOK_LAP){
    _kq.copy(_kq2);
    /* drawn in as it opens, so the covers swing past the belly */
    _ko.lerpVectors(BOOK_LAP_O,BOOK_OPEN_O,op);
    _ko.z=lerp(BOOK_OPEN_O.z,BOOK_LAP_O.z,(Math.sin(a)-Math.sin(BOOK_OPEN))/(1-Math.sin(BOOK_OPEN)));
    bookGrip(_kL,-1,a).applyQuaternion(_kq).add(_ko);
  }else{
    _kq.copy(_bq).invert().multiply(BOOK_REST.q).slerp(_kq2,smoothstep(BOOK_GRIP+.05,BOOK_LAP-.1,bookT));
    var w=smoothstep(BOOK_GRIP,BOOK_LAP,bookT);
    bookGrip(_kc,-1,BOOK_SHUT).applyQuaternion(_kq2).add(BOOK_LAP_O);
    _kL.set(bez(_kr.x,BOOK_VIA.x,_kc.x,w),bez(_kr.y,BOOK_VIA.y,_kc.y,w),bez(_kr.z,BOOK_VIA.z,_kc.z,w));
    _ko.copy(_kL).sub(bookGrip(_kc,-1,BOOK_SHUT).applyQuaternion(_kq));
  }
  bookGrip(_kR,1,a).applyQuaternion(_kq).add(_ko);
  if(bookT>BOOK_GRIP){
    b.position.copy(_ko);body.localToWorld(b.position);
    b.quaternion.copy(_bq).multiply(_kq);
  }
  if(bookSnap){bookSnap=false;pose.handL.copy(_kL);pose.handR.copy(_kR);pose.aL.w=pose.aR.w=0;}
  if(bookT>=BOOK_T){ /* open: the hands follow the pose (the right one turns the pages) */
    bookOffL.copy(pose.handL).sub(_kL);bookOffR.copy(pose.handR).sub(_kR);
    return;
  }
  var dec=Math.exp(-dt*(rushing()?10:7));bookOffL.multiplyScalar(dec);bookOffR.multiplyScalar(dec);
  pose.handL.lerp(_kL.add(bookOffL),smoothstep(.05,BOOK_GRIP-.05,bookT));
  pose.handR.lerp(_kR.add(bookOffR),smoothstep(BOOK_LAP-.75,BOOK_LAP-.03,bookT));
}
/* Places the phone, the can and the book of the shelf and puts the hands on them (the way updateBook does for the book of the sofa):
   up to `grip` the thing stays at its place while the hand comes to it, from then on it goes with the hands. */
var SHELF_OUT=1.5,SHELF_TURN=2.9,SHELF_LAP=4.3, /* pulled clear of the shelf / turned to the room / shut on the lap */
    SHELF_HAND=new THREE.Vector3(0,.048,.056),SHELF_SIDE=new THREE.Vector3(.36,-.13,.054),SHELF_VIA=new THREE.Vector3(.22,-.06,.46);
var CAN_FRONT=1.6,CAN_LIFT=2.0,CAN_UP=2.6, /* in front of the body / in both hands / above the rim of the pot */
    CAN_VIA=new THREE.Vector3(-.40,-.08,.40),CAN_C1=new THREE.Vector3(-.13,-.03,.365),CAN_C2=new THREE.Vector3(-.02,.23,.40),
    CAN_YAW1=-.9,CAN_TILT=.38;
var PHONE_VIA=new THREE.Vector3(-.36,.02,.36),PHONE_HOLD=new THREE.Vector3(-.10,0,.32);
var _hq=new THREE.Quaternion(),_hq2=new THREE.Quaternion(),_ho=new THREE.Vector3(),_hL=new THREE.Vector3(),_hR=new THREE.Vector3(),_hv2=new THREE.Vector3(),
    _he=new THREE.Euler(0,0,0,'YXZ');
function bez3(v,a,c,b,u){return v.set(bez(a.x,c.x,b.x,u),bez(a.y,c.y,b.y,u),bez(a.z,c.z,b.z,u));}
/* with the book of the shelf in the hand Jolly turns from the shelf to the room, stepping on the spot */
function shelfFace(dt){
  var r0=residentRotY;
  residentRotY=turnToward(residentRotY,SPOTS.shelf.rotY+Math.PI/2*smoothstep(SHELF_OUT,SHELF_TURN,HELD.shelf.t),2.2*dt);
  var turned=Math.abs(residentRotY-r0);
  state.gaitUse=turned>1e-5;state.walkSpeed=0;state.walkTurnGap=turned>1e-5?.5:0;
  state.walkPhase+=turned*1.2;
}
function updateHeld(t,dt){
  for(var k in HELD){
    var h=HELD[k],T;
    if(state.phase==='action'&&state.action===h.act&&
       (h.t>0||(Math.abs(angleDiff(residentRotY,state.spot.rotY))<.02&&(k!=='shelf'||state.actionT>Math.max(1.4,state.dur*.16)+1.1))))h.t=Math.min(h.end,h.t+dt);
    T=h.t;
    if(k==='shelf')h.obj.userData.set(lerp(BOOK_SHUT,BOOK_OPEN,smoothstep(SHELF_LAP,h.end,T)),0);
    if(T<=h.grip){h.obj.position.copy(h.rest);h.obj.quaternion.copy(h.q);if(T<=0)continue;}
    body.getWorldQuaternion(_bq);
    /* its place in body space */
    _ho.copy(h.rest);_hq.copy(_bq).invert().multiply(h.q);
    var wL=0,wR=0,w,w2;
    if(k==='phone'){
      body.worldToLocal(_ho);
      w=smoothstep(h.grip,h.end,T);
      bez3(_ho,_ho,PHONE_VIA,PHONE_HOLD,w);
      _hq.slerp(_hq2.setFromEuler(_he.set(-.5,Math.PI,0)),w);
      _ho.y+=Math.sin(t*5.6)*.008*smoothstep(h.end-.3,h.end,T);
      /* the hand comes onto the outer edge from above and goes round to the back of the phone */
      _hL.set(lerp(-.07,-.05,w)-.05*Math.sin(w*Math.PI),lerp(.05,-.07,w),lerp(0,.03,w)).add(_ho);
      wL=smoothstep(.05,h.grip-.05,T);
    }else if(k==='can'){
      body.worldToLocal(_ho);
      w=smoothstep(h.grip,CAN_FRONT,T);w2=smoothstep(CAN_LIFT,CAN_UP,T);
      bez3(_ho,_ho,CAN_VIA,CAN_C1,w).lerp(CAN_C2,w2);
      _hq.slerp(_hq2.setFromEuler(_he.set(CAN_TILT*smoothstep(CAN_UP+.15,h.end,T),CAN_YAW1*(1-smoothstep(CAN_LIFT+.35,CAN_UP+.4,T)),0)),w);
      _ho.y+=Math.sin(t*1.5)*.008*smoothstep(h.end-.3,h.end,T);
      /* lifted by the handle; in front of the body the right hand takes the side of the can and the left one goes from the handle to the other side */
      _hL.set(0,.183,-.017).applyQuaternion(_hq).add(_ho);
      w2=smoothstep(CAN_FRONT+.15,CAN_FRONT+.6,T);
      _hv2.set(-.13-.05*Math.sin(w2*Math.PI),-.03,-.05).add(_ho);_hL.lerp(_hv2,w2);
      _hR.set(.13,-.03,-.05).add(_ho);
      wL=smoothstep(.05,h.grip-.05,T);wR=smoothstep(.85,CAN_FRONT+.25,T);
    }else{
      var a=lerp(BOOK_SHUT,BOOK_OPEN,smoothstep(SHELF_LAP,h.end,T)),op=smoothstep(SHELF_LAP,h.end,T);
      w=smoothstep(SHELF_TURN,SHELF_LAP,T);
      if(T>=SHELF_LAP){
        _hq.setFromAxisAngle(_mXa,lerp(BOOK_LAP_RX,BOOK_OPEN_RX,op));
        _ho.lerpVectors(BOOK_LAP_O,BOOK_OPEN_O,op);
        _ho.z=lerp(BOOK_OPEN_O.z,BOOK_LAP_O.z,(Math.sin(a)-Math.sin(BOOK_OPEN))/(1-Math.sin(BOOK_OPEN)));
      }else if(T>=SHELF_OUT){
        /* at the right side with the spine to the back; then round to the lap with the spine to the front */
        bez3(_ho,SHELF_SIDE,SHELF_VIA,BOOK_LAP_O,w);
        _hq.setFromAxisAngle(_mXa,BOOK_LAP_RX*w).multiply(_hq2.setFromAxisAngle(_mYa,Math.PI*(1-w)));
      }else{
        /* straight out of the row */
        _ho.x+=.42*smoothstep(h.grip,SHELF_OUT,T);_ho.y+=.015*smoothstep(h.grip,h.grip+.3,T);
        body.worldToLocal(_ho);
        w2=smoothstep(SHELF_OUT-.25,SHELF_OUT,T);
        _ho.lerp(SHELF_SIDE,w2);_hq.slerp(_hq2.setFromAxisAngle(_mYa,Math.PI),w2);
      }
      bookGrip(_hL,-1,a).applyQuaternion(_hq).add(_ho);
      /* the right hand goes from the spine along the cover to its outer edge once the left one has the book */
      w2=smoothstep(.45,1,w);
      bookGrip(_hR,1,a);
      bez3(_hR,SHELF_HAND,_hv2.set(.09,.01,-.06),_hR,w2).applyQuaternion(_hq).add(_ho);
      wL=smoothstep(SHELF_TURN+.1,SHELF_TURN+1,T);wR=smoothstep(.05,h.grip-.05,T);
    }
    if(T>h.grip){
      h.obj.position.copy(_ho);body.localToWorld(h.obj.position);
      h.obj.quaternion.copy(_bq).multiply(_hq);
    }
    if(heldSnap){if(wL>0)pose.handL.copy(_hL);if(wR>0)pose.handR.copy(_hR);pose.stL=wL>0?0:1;pose.stR=wR>0?0:1;pose.aL.w=pose.aR.w=0;heldSnap=false;}
    pose.handL.lerp(_hL,wL);pose.handR.lerp(_hR,wR);
    if(wL>0)pose.stL*=1-wL;if(wR>0)pose.stR*=1-wR;
  }
}
/* the duvet: one thick piece of cloth that lies turned down at the head end (the made bed, with room on the sheet to get in) and is
   drawn up over the sleeper by hand. It is a surface made from a profile that runs along the bed (inside of the lower layer - half turn
   round the fold line zf - turned-down flap - its free end - top of the lower layer - foot end) and is swept across the bed; the sides
   and the foot end hang over the edge of the mattress. What lies under it lifts it (duvetLift), so it follows the body and never cuts it. */
var DUVET={y:.734,t:.062,open:.02,mid:-.2,up:-.385,flap:.56,foot:1.30,nx:51,nz:52,x0:-1,z0:-.72,step:.04,zf:.02,cover:0,busy:true,grip:0};
var LIE_X=1.4; /* how far the body leans back when it lies */
var duvetLining=mat(0xfaf1e0,.97,0,{side:THREE.DoubleSide,shadowSide:THREE.BackSide}),
    duvetMat=new THREE.MeshStandardMaterial({map:blanketTex.texture,roughness:.97,side:THREE.DoubleSide,shadowSide:THREE.BackSide});
var duvetCols=(function(){
  /* across: [x, drop of the side, share of the thickness, tilt of the thickness outward] */
  var a=[],i,th;
  for(i=0;i<=30;i++){var x=-.84+1.68*i/30;a.push([x,0,1-.35*smoothstep(.62,.84,Math.abs(x)),0]);}
  for(i=1;i<=5;i++){th=Math.PI/2*i/5;var q=[.84+.1*Math.sin(th),.1*(1-Math.cos(th)),lerp(.65,.42,i/5),th];a.push(q);a.unshift([-q[0],q[1],q[2],-th]);}
  [[.13,.42],[.165,.38],[.185,.26],[.192,0]].forEach(function(r){a.push([.94,r[0],r[1],Math.PI/2]);a.unshift([-.94,r[0],r[1],-Math.PI/2]);});
  return a;
})();
var DV_IN=7,DV_BEND=13,DV_FLAP=16,DV_END=8,DV_LOW=30,DV_FOOT=8,duvetNC=duvetCols.length,duvetNR=DV_IN+DV_BEND+DV_FLAP+DV_END+DV_LOW+DV_FOOT;
var duvetGeo=(function(){
  var g=new THREE.BufferGeometry(),idx=[],r,c,cut=DV_IN+DV_BEND+DV_FLAP+3;
  g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(duvetNR*duvetNC*3),3));
  g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(duvetNR*duvetNC*2),2));
  for(r=0;r<duvetNR-1;r++)for(c=0;c<duvetNC-1;c++){var a=r*duvetNC+c,b=a+1,d=a+duvetNC;idx.push(a,d,b,b,d,d+1);}
  g.setIndex(idx);
  g.addGroup(0,cut*(duvetNC-1)*6,0);g.addGroup(cut*(duvetNC-1)*6,(duvetNR-1-cut)*(duvetNC-1)*6,1);
  return g;
})();
var quilt=new THREE.Mesh(duvetGeo,[duvetLining,duvetMat]);quilt.castShadow=true;quilt.receiveShadow=true;quilt.frustumCulled=false;bed.add(quilt);
/* how much the cloth is lifted at each cell of a grid over the bed */
var dvLift=new Float32Array(DUVET.nx*DUVET.nz),dvBody=new Float32Array(DUVET.nx*DUVET.nz),dvTmp=new Float32Array(DUVET.nx*DUVET.nz),
    _dm=new THREE.Matrix4(),_dv=new THREE.Vector3(),_dv2=new THREE.Vector3();
function bodyRad(y){ /* radius of the pear at height y */
  if(y<=-.36||y>=.5)return -.01;
  var lo=0,hi=lathePts.length-1,m;
  while(hi-lo>1){m=(lo+hi)>>1;if(lathePts[m].y<=y)lo=m;else hi=m;}
  var a=lathePts[lo],b=lathePts[hi];
  return a.x+(b.x-a.x)*clamp((y-a.y)/((b.y-a.y)||1),0,1);
}
/* zl: head side of the fold, lie: how far the body leans back (0 upright - 1 lying), feet: how far the feet are in the bed */
function duvetLift(zl,lie,feet){
  var D=DUVET,nx=D.nx,nz=D.nz,i,j,k,s,any=false,most=1.2*smoothstep(0,.45,lie), /* an upright body stands in front of the fold, it does not lift it */
      GAP=.028,SLOPE=1.35,cut=8;
  dvBody.fill(0);
  body.updateWorldMatrix(true,true);bed.updateWorldMatrix(true,false);
  _dm.copy(body.matrixWorld).invert().multiply(bed.matrixWorld);
  var e=_dm.elements;
  _dv.set(0,0,0);body.localToWorld(_dv);bed.worldToLocal(_dv);
  var bx=_dv.x,bz=_dv.z,Y1=2.0;
  function inBody(x,y,z){
    var px=e[0]*x+e[4]*y+e[8]*z+e[12],py=e[1]*x+e[5]*y+e[9]*z+e[13],pz=e[2]*x+e[6]*y+e[10]*z+e[14],r=bodyRad(py);
    return r>0&&Math.hypot(px/1.06,pz/.88)<r;
  }
  for(j=0;j<nz;j++){
    var z=D.z0+j*D.step,less=cut*Math.max(0,zl-z);
    if(D.y+less>Y1||Math.abs(z-bz)>.72)continue;
    for(i=0;i<nx;i++){
      var x=D.x0+i*D.step;if(Math.abs(x-bx)>.5)continue;
      var top=0,y0=D.y,y=Y1,st=.075;
      for(;y>y0;y-=st)if(inBody(x,y,z)){var a=y,b=y+st;for(s=0;s<6;s++){var m=(a+b)/2;if(inBody(x,m,z))a=m;else b=m;}top=a;break;}
      if(top>0)dvBody[j*nx+i]=clamp(top+GAP-y0-less,0,most);
    }
  }
  /* the feet and the arms as balls, each with a skirt of the slope of the cloth, so nothing jumps from one cell to the next */
  var S2=Math.sqrt(1+SLOPE*SLOPE);
  function ball(o,lx,ly,lz,r,lim,sink){
    if(lim<=0)return;
    _dv.set(lx,ly,lz);o.localToWorld(_dv);bed.worldToLocal(_dv);
    var R=r*RESIDENT_SCALE/.97+GAP,h0=_dv.y-D.y-sink,W=(h0+R*S2)/SLOPE;
    if(W<=0)return;
    var i0=Math.max(0,Math.ceil((_dv.x-W-D.x0)/D.step)),i1=Math.min(nx-1,Math.floor((_dv.x+W-D.x0)/D.step)),
        j0=Math.max(0,Math.ceil((_dv.z-W-D.z0)/D.step)),j1=Math.min(nz-1,Math.floor((_dv.z+W-D.z0)/D.step));
    for(var jj=j0;jj<=j1;jj++)for(var ii=i0;ii<=i1;ii++){
      var zz=D.z0+jj*D.step,d=Math.hypot(D.x0+ii*D.step-_dv.x,zz-_dv.z),
          h=Math.min(h0+(d<R*SLOPE/S2?Math.sqrt(R*R-d*d):R*S2-SLOPE*d)-2.5*Math.max(0,zl-zz),lim);
      if(h>dvBody[jj*nx+ii])dvBody[jj*nx+ii]=h;
    }
  }
  [footL,footR].forEach(function(f){ball(f.group,0,.07,.02,.105,.5*feet,0);ball(f.group,0,.13,0,.08,.5*feet,0);ball(f.group,-.07*f.side,.07,.02,.105,.5*feet,0);ball(f.group,-.14*f.side,.065,.02,.105,.5*feet,0);});
  [armL,armR].forEach(function(m){ball(m.fore,0,0,0,.075,most,D.grip*.32);ball(m.fore,0,-ARM_L2*.5,0,.065,most,D.grip*.32);ball(m.fore,0,-ARM_L2+.05,0,.06,most,D.grip*.32);});
  /* the cloth hangs down from what lifts it with a limited slope */
  for(k=0;k<nx*nz;k++){dvLift[k]=dvBody[k];if(dvBody[k]>0)any=true;}
  if(!any)return false;
  var d1=SLOPE*D.step,d2=d1*1.4142,d3=d1*2.2361,v;
  function sweep(j0,dj,i0,di){
    for(var jj=j0;jj>=0&&jj<nz;jj+=dj)for(var ii=i0;ii>=0&&ii<nx;ii+=di){
      var o=jj*nx+ii;v=dvLift[o];
      var pi=ii-di>=0&&ii-di<nx,pj=jj-dj>=0&&jj-dj<nz,ni=ii+di>=0&&ii+di<nx,pp=jj-2*dj>=0&&jj-2*dj<nz,qi=ii-2*di>=0&&ii-2*di<nx;
      if(pi)v=Math.max(v,dvLift[o-di]-d1);
      if(pj){v=Math.max(v,dvLift[o-dj*nx]-d1);if(pi)v=Math.max(v,dvLift[o-dj*nx-di]-d2);if(ni)v=Math.max(v,dvLift[o-dj*nx+di]-d2);if(qi)v=Math.max(v,dvLift[o-dj*nx-2*di]-d3);}
      if(pp){if(pi)v=Math.max(v,dvLift[o-2*dj*nx-di]-d3);if(ni)v=Math.max(v,dvLift[o-2*dj*nx+di]-d3);}
      dvLift[o]=v;
    }
  }
  sweep(0,1,0,1);sweep(0,1,nx-1,-1);sweep(nz-1,-1,0,1);sweep(nz-1,-1,nx-1,-1);
  /* rounded off like padded cloth, but never below what lies under it */
  for(s=0;s<4;s++){
    for(j=0;j<nz;j++)for(i=0;i<nx;i++){var o1=j*nx+i;dvTmp[o1]=(dvLift[j*nx+Math.max(0,i-1)]+2*dvLift[o1]+dvLift[j*nx+Math.min(nx-1,i+1)])/4;}
    for(j=0;j<nz;j++)for(i=0;i<nx;i++){var o2=j*nx+i;dvLift[o2]=Math.max(dvBody[o2],(dvTmp[Math.max(0,j-1)*nx+i]+2*dvTmp[o2]+dvTmp[Math.min(nz-1,j+1)*nx+i])/4);}
  }
  return true;
}
function liftAt(x,z){
  var D=DUVET,u=clamp((x-D.x0)/D.step,0,D.nx-1.001),w=clamp((z-D.z0)/D.step,0,D.nz-1.001),i=Math.floor(u),j=Math.floor(w),k=j*D.nx+i;u-=i;w-=j;
  return ((dvLift[k]*(1-u)+dvLift[k+1]*u)*(1-w)+(dvLift[k+D.nx]*(1-u)+dvLift[k+D.nx+1]*u)*w);
}
/* where a hand takes hold of the fold: on the roll, on its head side (bed space) */
function duvetGrip(v,side){
  var D=DUVET,x=.235*side,z=D.zf-D.t*.95;
  return v.set(x,D.y+liftAt(x,D.zf-D.t*.5)+D.t*1.25,z);
}
function shapeDuvet(){
  var D=DUVET,zf=D.zf,T=D.t,Lf=D.flap-(D.open-zf),zE=zf+Lf,pa=duvetGeo.attributes.position,ua=duvetGeo.attributes.uv,row=0,i;
  function put(z,oz,off,drop,zu,thin){
    /* z: place along the bed, oz: extra shift scaled by the thickness, off: height above the underside in layers, drop: hang of the foot end */
    for(var c=0;c<duvetNC;c++){
      var q=duvetCols[c],k=q[2]*(thin===undefined?1:thin),ax=Math.abs(q[0]),zz=z+oz*T*k;
      var up=liftAt(q[0],zz)*(1-smoothstep(.8,.94,ax))*(1-smoothstep(0,.12,drop)),o=row*duvetNC+c;
      pa.setXYZ(o,q[0]+Math.sin(q[3])*off*T*k,Math.max(D.y-.205,D.y+up-q[1]-drop+Math.cos(q[3])*off*T*k),zz);
      ua.setXY(o,(q[0]+(q[0]<0?-1:1)*q[1]+1.1)/1.94,(zu+.375)/1.75);
    }
    row++;
  }
  for(i=0;i<DV_IN;i++)put(zf+.6*(1-i/DV_IN),0,0,0,zf);
  for(i=0;i<DV_BEND;i++){var ph=-Math.PI/2+Math.PI*i/(DV_BEND-1);put(zf,-Math.cos(ph),1+Math.sin(ph),0,zf);}
  for(i=1;i<=DV_FLAP;i++)put(zf+Lf*i/DV_FLAP,0,2,0,zf);
  for(i=1;i<=DV_END;i++){var ps=Math.PI/2-Math.PI*i/DV_END;put(zE,.5*Math.cos(ps),1.5+.5*Math.sin(ps),0,zE+.03*Math.cos(ps));}
  for(i=1;i<=DV_LOW;i++){var z2=lerp(zE,D.foot,i/DV_LOW);put(z2,0,1,0,z2);}
  for(i=1;i<=DV_FOOT;i++){
    if(i<=5){var a=Math.PI/2*i/5;put(D.foot+.09*Math.sin(a),.42*Math.sin(a),lerp(1,0,i/5),.1*(1-Math.cos(a)),D.foot+.12*i/5,1);}
    else{var u=(i-5)/3;put(D.foot+.09,.42*Math.sqrt(1-u*u),0,.1+.09*u,D.foot+.12+.09*u,1);}
  }
  pa.needsUpdate=true;ua.needsUpdate=true;duvetGeo.computeVertexNormals();
}
/* once per frame, after the body has been posed and before the arms are aimed: how far the duvet is drawn up, its shape, and the hands on it */
function updateDuvet(dt){
  var D=DUVET,sg=(state.phase==='mount'||state.phase==='exit'||state.phase==='slide')?(state.seg||state.segs[state.segI]):null,k=sg?sg.kind:'';
  var lie=clamp(-pose.lieX/LIE_X,0,1),near=resFloor===2&&Math.hypot(residentPos.x-bed.position.x,residentPos.z-bed.position.z)<1.6,g=0,c=0,t=sg?clamp(sg.t,0,1):0;
  if(state.action==='sleep'&&state.phase==='action')c=1;
  else if(k==='cover'){c=easeInOut(clamp(t/.74,0,1));g=1-smoothstep(.7,1,t);}
  else if(k==='uncover'){c=1-easeInOut(clamp((t-.35)/.65,0,1));g=smoothstep(.0,.33,t);}
  else if(k==='lie')g=smoothstep(.0,.2,t);
  else if(k==='rise')g=1-smoothstep(.78,1,t);
  D.cover=c;
  var zf=lerp(lerp(D.open,D.mid,smoothstep(.1,1,lie)),D.up,Math.min(c,smoothstep(.75,.98,lie)));
  if(!near){if(!D.busy&&zf===D.zf)return;}
  D.zf=zf;D.grip=g;
  D.busy=near&&duvetLift(zf-D.t,lie,c>0||k==='lie'||k==='rise'||k==='cover'||k==='uncover'?1:k==='bedsit'?smoothstep(.1,.5,t):k==='bedstand'?1-smoothstep(.5,.95,t):0);
  if(!D.busy)dvLift.fill(0);
  shapeDuvet();
  if(g>0){
    [[pose.handL,-1],[pose.handR,1]].forEach(function(h){duvetGrip(_dv,h[1]);bed.localToWorld(_dv);body.worldToLocal(_dv);h[0].lerp(_dv,g);});
    pose.stL*=1-g;pose.stR*=1-g;
  }
}
shapeDuvet();
/* height of the body on the bed when it leans back by a: its lowest point stays a little below the top of the mattress */
function bedRestY(a){
  var c=Math.cos(a),n=Math.sin(a),lo=9,i;
  for(i=0;i<lathePts.length;i+=2)lo=Math.min(lo,c*lathePts[i].y-n*lathePts[i].x*.88);
  return .708-.03-lo*RESIDENT_SCALE;
}
var bedSnap=false; /* start lying down at once */
function applyPose(t,dt){
  var d=desiredPose(t);
  var mv=state.phase==='mount'||state.phase==='exit'||state.phase==='slide';
  var sk=mv?((state.seg||state.segs[state.segI]||{}).kind):null;
  var mugLift=mugGrip&&((state.phase==='action'&&state.actionT<1.7&&!!mugPlaceOf(state.action))||sk==='takemug');
  /* pose tracking speeds up with the segment clock, so hands and lean
     keep up with the faster getting-up / putting-down motion */
  var rushPose=rushing()?1.45:1;
  ANCHOR_OUT=(mugLift?1.7:4.5)*rushPose;
  ANCHOR_IN=(sk==='putmug'?1.5:4.5)*rushPose;
  var k=1-Math.exp(-dt*(mv?9*rushPose:3.1)),
      kSq=1-Math.exp(-dt*(mv?16*rushPose:3.1)),
      kHand=1-Math.exp(-dt*(state.phase==='walk'||state.phase==='stairs'?16:(mugLift?4*rushPose:(mv?(sk==='putmug'?6:11)*rushPose:7.5))));
  var snap=bedSnap;bedSnap=false;if(snap)k=kSq=kHand=1;
  ['leanX','leanZ','lieX','eye','yawn','footZ','footY','footPitch'].forEach(function(key){
    pose[key]=lerp(pose[key],d[key],k);
  });
  pose.squash=lerp(pose.squash,d.squash,kSq);pose.look=lerp(pose.look,d.look,k);
  pose.bob=lerp(pose.bob,d.bob,1-Math.exp(-dt*(state.phase==='walk'||state.phase==='stairs'?6:7.5)));
  pose.sip=lerp(pose.sip,d.sip||0,kHand);
  pose.xFootZ=lerp(pose.xFootZ,d.xFootZ,kHand);
  pose.xFootY=lerp(pose.xFootY,d.xFootY,kHand);
  pose.handL.lerp(d.handL,kHand);pose.elbowL.lerp(d.elbowL,kHand);
  pose.handR.lerp(d.handR,kHand);pose.elbowR.lerp(d.elbowR,kHand);
  pose.stL+=clamp(d.stL-pose.stL,-dt*8,dt*4);pose.stR+=clamp(d.stR-pose.stR,-dt*8,dt*4);
  updateAnchor(pose.aL,d.hwL,dt);updateAnchor(pose.aR,d.hwR,dt);
  /* blink */
  blinkT-=dt;
  if(blinkT<=0){blinking=.16;blinkT=rand(1.8,4.6);}
  var blink=1;
  if(blinking>0){blinking-=dt;blink=clamp(Math.abs(blinking-.08)/.08,0,1);}
  var eyeScale=Math.max(.06,pose.eye)*blink;
  eyeL.g.scale.y=eyeScale;eyeR.g.scale.y=eyeScale;
  eyeL.pupil.position.x=pupilTarget.x*.38;eyeR.pupil.position.x=pupilTarget.x*.38;
  eyeL.pupil.position.y=pupilTarget.y*.38;eyeR.pupil.position.y=pupilTarget.y*.38;
  /* the smile closes up while the yawning mouth opens in its place */
  yawnShown+=clamp(pose.yawn-yawnShown,-2.5*dt,2.5*dt);
  var smile=1-smoothstep(0,.5,yawnShown),open=smoothstep(0,.5,yawnShown);
  mouth.visible=smile>.01;mouth.scale.setScalar(Math.max(smile,.01));
  yawnMouth.visible=open>.01;
  yawnMouth.scale.set((.85*yawnShown+.2)*open,(1.15*yawnShown+.2)*open,.35*open);
  /* gait envelope: ramps in as walking speed builds, decays after
     stopping so the feet settle together instead of snapping */
  var gaitTarget=0;
  if(state.phase==='walk'||state.phase==='stairs'||state.gaitUse)
    gaitTarget=Math.max(clamp(state.walkSpeed/.1,0,1),
      state.walkTurnGap>.3?.55:0);
  state.gaitAmp+=clamp(gaitTarget-state.gaitAmp,-dt*3.4,dt*(rushing()?7:4.6));
  var amp=state.gaitAmp,phi=state.walkPhase;
  /* bob (lowest at double support), body squash at double support and
     stretch at single support, weight shift toward the stance foot, and
     a slight shoulder counter-yaw, all on the cycle */
  var gaitBob=amp*(rushing()?1.35:1)*(.015+.03*(.5-.5*Math.cos(2*phi)));
  var swayX=-amp*.03*Math.sin(phi);
  var gaitYaw=amp*.055*Math.sin(phi);
  var sq=pose.squash*(1-amp*.03*Math.cos(2*phi));
  var sxz=1/Math.sqrt(sq);
  /* squash is anchored at the underside of the body so a seated body
     stays on the seat instead of sinking into it */
  body.position.set(swayX,.36*(sq-1),0);
  body.rotation.order='YXZ';gaitYaw+=pose.look; /* the body turns to the puppy; the feet stay */
  body.rotation.set(pose.lieX+pose.leanX,gaitYaw,pose.leanZ);
  body.scale.set(sxz,sq,sxz);
  resident.position.set(residentPos.x,
    FY[resFloor]+lerp(residentPos.y,bedRestY(-pose.lieX),smoothstep(0,.15,-pose.lieX))+pose.bob*(1-amp)+gaitBob+taskHop(),residentPos.z);
  /* the dance / wander sway of the heading eases in and out (about .35 s) so it never snaps away */
  var swayTarget=0;
  if(state.action==='dance'&&state.phase==='action')
    swayTarget=Math.sin(t*1.15)*.2*smoothstep(0,1.2,state.actionT);
  if(state.action==='wander'&&state.phase==='action')
    swayTarget=Math.sin(t*.45)*.16*smoothstep(0,1.2,state.actionT);
  swayYaw+=(swayTarget-swayYaw)*(1-Math.exp(-dt*8.5));
  var rotY=residentRotY+swayYaw;
  resident.rotation.y=rotY;
  resident.updateMatrixWorld(true);
  updateBook(dt);
  updateHeld(t,dt);
  updateDuvet(dt);
  updateKitchen(dt);
  updateRoombaHands(dt);
  updateCatHands(dt);
  applyArm(armL,pose.elbowL,pose.handL,pose.aL,pose.stL);
  applyArm(armR,pose.elbowR,pose.handR,pose.aR,pose.stR);
  var fl=gaitFoot(phi,state.strideA,true),fr=gaitFoot(phi+Math.PI,state.strideA,true);
  /* foot targets are compensated for sway/yaw/roll/bob/squash so a stance
     foot stays exactly where it planted while the body moves over it,
     and the lowest point of the sole sits on the footY plane */
  var cy=Math.cos(gaitYaw),sy=Math.sin(gaitYaw);
  function placeFoot(foot,traj,side){
    var dx=.14*side-swayX-.43*pose.leanZ;
    var dz=pose.footZ+traj.z*amp/RESIDENT_SCALE+(side>0?pose.xFootZ:0);
    var pitch=traj.pitch*amp+pose.footPitch;
    var wy=pose.footY+traj.lift*.10*amp-gaitBob/RESIDENT_SCALE-dx*pose.leanZ+
      (side>0?pose.xFootY:0)+.075*Math.abs(Math.sin(pitch))+.003;
    var lyy=(wy-body.position.y)/sq,lzz=(dx*sy+dz*cy)/sxz;
    /* undo the forward/back lean of the body for the feet so they stay on the surface */
    var la=pose.leanX,ca=Math.cos(la),sa=Math.sin(la);
    foot.group.position.set((dx*cy-dz*sy)/sxz,lyy*ca+lzz*sa,-lyy*sa+lzz*ca);
    foot.group.rotation.set(pitch-la,-.05*side-pose.look,0);
  }
  placeFoot(footL,fl,-1);
  placeFoot(footR,fr,1);
  if(snap)updateDuvet(dt); /* once more with the arms and feet in place */
  updateBag(d,dt);
  if(joint.ball==='held'&&armL.handPos){
    resident.updateMatrixWorld(true);heldBallWorld(_hbw);
    /* the ball starts its time in the hand where it lay; the small gap to the palm closes within 0.4 s */
    if(!joint.heldOff){joint.heldOff=ballProp.position.clone().sub(_hbw);joint.heldT=0;}
    joint.heldT+=dt;
    ballProp.position.copy(_hbw).addScaledVector(joint.heldOff,1-smoothstep(0,.4,joint.heldT));
  }else{joint.heldOff=null;joint.heldT=0;}
  updateMugs();
}

/* ---------- environment by hour ---------- */
var nightBg=new THREE.Color(0x1c2440),dayBg=new THREE.Color(0xe8dcc4),duskBg=new THREE.Color(0xdfae7e);
var tempColor=new THREE.Color();
function lampEffective(hour){
  if(state.lampOverride!==null)return state.lampOverride;
  return hour>=17.3||hour<6.6;
}
/* the floating signs (Zzz, hearts, notes) fade in and out over .6 s and stay with the place where they began */
var floatZ={g:0,at:new THREE.Vector3()},floatH={g:0,at:new THREE.Vector3()},floatN={g:0,at:new THREE.Vector3()},floatLast=0;
var _fl=new THREE.Vector3();
function floatFade(f,on,dt){
  _fl.copy(residentPos);_fl.y+=FY[resFloor];
  if(on&&f.g<=0)f.at.copy(_fl);
  f.g=clamp(f.g+(on&&f.at.distanceTo(_fl)<.05?dt:-dt)/.6,0,1);
}
var lastSkyAt=-99,lastScreenAt=-99,skyDrift=0;
function updateEnvironment(hour,t){
  var day=smoothstep(5.6,8,hour)*(1-smoothstep(16.9,19.3,hour));
  var dusk=clamp(Math.exp(-Math.pow(hour-18.1,2)/1.15)+Math.exp(-Math.pow(hour-6.1,2)/.75)*.65,0,1);
  var dark=1-day;
  tempColor.copy(nightBg).lerp(dayBg,day).lerp(duskBg,dusk*.5);
  scene.background.copy(tempColor);scene.fog.color.copy(tempColor);
  ground.material.color.copy(tempColor).multiplyScalar(.8);
  var weatherDim=WEATHER.condition==='clear'?1:.55;
  hemi.intensity=(.3+day*.75)*(WEATHER.condition==='clear'?1:.85);
  hemi.color.setHex(0xfff2dc).lerp(new THREE.Color(0xffb877),dusk*.7);
  sun.intensity=(.1+day*1.3)*weatherDim;
  sun.color.setHex(0xfff0d0).lerp(new THREE.Color(0xff9d68),dusk*.75);
  var sa=clamp((hour-6)/12.4,0,1)*Math.PI;
  sun.position.set(-5+Math.cos(sa)*-3,2.6+Math.sin(sa)*6.5+camFloorY,4.2);
  sun.target.position.y=camFloorY;
  fill.intensity=.14+day*.3;
  var lampOn=lampEffective(hour);
  var sleeping=state.action==='sleep';
  var lampLevel=lampOn?(sleeping?.22:1):0;
  lampLight.intensity=floorShown(1)?lampLevel*1.9:0;
  pendantLight.intensity=floorShown(0)?.25+lampLevel*1.5:0;
  pendantShadeMat.emissiveIntensity=.2+lampLevel*.7;
  bedLights.forEach(function(l){l.intensity=floorShown(2)?lampLevel*.8:0;});
  floorShadeMat.emissiveIntensity=.16+lampLevel*.8;
  sconceLight.intensity=floorShown(1)?.4+lampLevel*.55:0;
  sconceShadeMat.emissiveIntensity=.7+lampLevel*.5;
  bedShadeMat.emissiveIntensity=.03+(lampOn&&sleeping?.3:lampLevel*.25);
  var atDesk=state.action==='typing'||state.action==='thinking'||state.action==='coffeeDesk';
  deskLight.intensity=!floorShown(1)?0:(dark>.35&&atDesk)?.95:dark*.12;
  deskShadeMat.emissiveIntensity=.04+(dark>.35&&atDesk?.9:dark*.15);
  sunPatches.forEach(function(p){p.material.opacity=(day*.3+dusk*.3)*weatherDim;p.position.x=2.85+Math.cos(sa)*.7;});
  if(precipOn){
    var fall=WEATHER.condition==='snow'?.22:.9;
    for(var ppi=0;ppi<precipCount;ppi++){
      precipPos[ppi*3+1]-=fall*.016;
      if(WEATHER.condition==='snow')
        precipPos[ppi*3]+=Math.sin(t*1.4+ppi)*.0009;
      if(precipPos[ppi*3+1]<.6)precipPos[ppi*3+1]=3.65;
    }
    precipGeo.attributes.position.needsUpdate=true;
  }
  motes.material.opacity=.06+day*.32;
  if(t-lastSkyAt>18||Math.abs(hour-(updateEnvironment._h||-9))>.03){
    lastSkyAt=t;updateEnvironment._h=hour;skyDrift+=.35;
    drawSky(hour,skyDrift);
  }
  hourHand.rotation.z=-((hour%12)/12)*Math.PI*2;
  minuteHand.rotation.z=-(hour%1)*Math.PI*2;
  secondHand.rotation.z=-(((hour*60)%1))*Math.PI*2;
  /* laptop screen */
  if(t-lastScreenAt>.5){
    lastScreenAt=t;
    var band=bandIndex(hour);
    if(task.on&&atDesk&&state.phase==='action')drawScreen('code',t);
    else if(sleeping||band===0)drawScreen('off',t);
    else if(atDesk)drawScreen('code',t);
    else drawScreen(band>=5?'warm':'code',t);
  }
  /* steam over the cup: while it is held, while coffee is drunk, and while reading beside it */
  var steamOn=(mugGrip||(!!mugPlaceOf(state.action)&&state.phase==='action')||(state.action==='reading'&&mugAt==='sofa'))?.3:0;
  /* gone before the rim reaches the mouth */
  var steamTarget=steamOn*(1-smoothstep(.12,.45,mugGrip?pose.sip:0));
  steamMat.opacity+=(steamTarget-steamMat.opacity)*(steamTarget<steamMat.opacity?.35:.05);
  _mg.set(0,.09*RESIDENT_SCALE,0).applyQuaternion(mugObj.quaternion).add(mugObj.position);
  steam.forEach(function(ball,i){
    var ph=(t*.4+i/steam.length)%1;
    ball.position.set(_mg.x+Math.sin(t*2+i*1.7)*.025*ph,_mg.y+.02+ph*.4,_mg.z+Math.cos(t*1.7+i*2.1)*.02*ph);
    var s=Math.max(.001,(.65+ph*1.15)*smoothstep(0,.2,ph)*(1-smoothstep(.65,1,ph)));ball.scale.set(s,s*1.35,s); /* one material for all puffs: they come and go by size */
  });
  leaves.rotation.z=Math.sin(t*.75)*.02;
  leaves.rotation.x=Math.cos(t*.58)*.014;
  /* Zzz / notes */
  var showZ=(state.action==='sleep'||state.action==='sofaNap')&&state.phase==='action';
  var fdt=clamp(t-floatLast,0,.1);floatLast=t;
  floatFade(floatZ,showZ,fdt);
  if(task.phase!=='none')floatZ.g=0; /* gone at once when a task wakes Jolly */
  zzz.forEach(function(s,i){
    var ph=(t*.22+i/zzz.length)%1;
    s.position.set(floatZ.at.x+.35+ph*.3,floatZ.at.y+.55+ph*.75,floatZ.at.z+.15);
    s.material.opacity=Math.sin(ph*Math.PI)*.9*floatZ.g;
  });
  var showHeart=state.phase==='action'&&
    ((state.action==='petDog')||(state.action==='playCat'&&CATPLAY.petting)||(joint.kind&&joint.phase==='pet'));
  floatFade(floatH,showHeart,fdt);
  hearts.forEach(function(s,i){
    var ph=(t*.3+i/hearts.length)%1;
    s.position.set(floatH.at.x+.3+Math.sin(t*2+i*2.2)*.18,
      floatH.at.y+.45+ph*.55,floatH.at.z+.25);
    s.material.opacity=Math.sin(ph*Math.PI)*.95*floatH.g;
  });
  var showN=state.action==='dance'&&state.phase==='action';
  floatFade(floatN,showN,fdt);
  notes.forEach(function(s,i){
    var ph=(t*.35+i/notes.length)%1;
    s.position.set(floatN.at.x+Math.sin(t*2+i*2.1)*.5,floatN.at.y+.6+ph*.8,floatN.at.z+.2);
    s.material.opacity=Math.sin(ph*Math.PI)*.95*floatN.g;
  });
  /* watering droplets */
  var pouring=HELD.can.t>=HELD.can.end-.1,anyDrop=false,spout=_mg;
  if(pouring)canTip.getWorldPosition(spout);
  var fx=Math.sin(residentRotY),fz=Math.cos(residentRotY);
  for(var i=0;i<dropCount;i++){
    if(dropPos[i*3+1]<.7){ /* in the soil: it starts again at the spout */
      dropPos[i*3+1]=-10;
      if(!pouring||Math.random()>.12)continue;
      dropPos[i*3]=spout.x+rand(-.03,.03);
      dropPos[i*3+1]=spout.y+rand(-.02,.03);
      dropPos[i*3+2]=spout.z+rand(-.03,.03);
      var sp=rand(.25,.5);
      dropVel[i]=[fx*sp,rand(-.05,.12),fz*sp];
    }else{
      dropVel[i][1]-=3.4*.016;
      dropPos[i*3]+=dropVel[i][0]*.016;
      dropPos[i*3+1]+=dropVel[i][1]*.016;
      dropPos[i*3+2]+=dropVel[i][2]*.016;
    }
    anyDrop=true;
  }
  drops.visible=anyDrop;
  dropGeo.attributes.position.needsUpdate=true;
}

/* ---------- camera views and floors ---------- */
/* places: positions are measured from the floor the place is on */
var CAMERA_VIEWS={
  kitchen:{f:0,pos:[1.9,2.9,3.6],target:[-3.0,.8,.2]},
  dining:{f:0,pos:[4.6,2.4,4.8],target:[.9,.7,1.7]},
  desk:{f:1,pos:[-0.9,3.0,1.9],target:[-3.6,1.15,-1.0]},
  sofa:{f:1,pos:[1.5,2.6,1.2],target:[-2.2,1.1,1.5]},
  window:{f:1,pos:[-0.9,2.8,1.9],target:[2.9,1.7,-3.0]},
  tower:{f:1,pos:[.4,2.7,4.6],target:[-4.0,1.1,2.4]},
  bed:{f:2,pos:[-.55,3.6,5.32],target:[-3.4,.85,1.22]}
};
var cameraMove=null,camFloorY=0,floorShift=null;
scene.add(sun.target);
function viewedFloor(){return viewMode==='all'?null:viewMode==='follow'?resFloor:viewMode;}
/* the floor being looked at and the one under it are drawn; nothing above */
function floorShown(f){var v=viewedFloor();return v===null||f===v||f===v-1;}
function allFraming(){
  /* aimed a little low, so the house sits between the panels above and below */
  var t=new THREE.Vector3(0,1.4,0),p=new THREE.Vector3(12.5,7,22);
  p.sub(t).multiplyScalar(window.innerWidth<window.innerHeight?1.62:1.25).add(t);
  return{pos:p,target:t};
}
function moveCamera(pos,target,far){
  if(controls)controls.maxDistance=52; /* narrowed again when the camera has arrived */
  floorShift=null;
  cameraMove={fromPos:camera.position.clone(),toPos:pos,
    fromTarget:controls?controls.target.clone():defaultCameraTarget(),toTarget:target,
    start:performance.now(),duration:reducedMotion?200:1500,maxDistance:far?52:22};
}
function lift(v,y){v.y+=y;return v;}
function syncFloorUI(){
  var v=viewedFloor();
  document.querySelectorAll('[data-floor]').forEach(function(b){b.classList.toggle('active',b.dataset.floor===String(viewMode));});
  if(syncFloorUI.f===v)return;
  syncFloorUI.f=v;
  document.getElementById('placeRow').hidden=v===null;
  document.querySelectorAll('[data-view]').forEach(function(b){b.hidden=Number(b.dataset.f)!==v;});
}
function setView(mode){
  viewMode=mode;
  if(mode==='all'){
    var a=allFraming();camera.far=120;camera.updateProjectionMatrix();
    moveCamera(a.pos,a.target,true);camFloorY=0;
  }else{
    var y=FY[viewedFloor()];
    moveCamera(lift(defaultCameraPosition(),y),lift(defaultCameraTarget(),y));camFloorY=y;
  }
  syncFloorUI();
}
function setPlace(key){
  var v=CAMERA_VIEWS[key];if(!v)return;
  viewMode=v.f;camFloorY=FY[v.f];
  moveCamera(new THREE.Vector3(v.pos[0],v.pos[1]+camFloorY,v.pos[2]),new THREE.Vector3(v.target[0],v.target[1]+camFloorY,v.target[2]));
  syncFloorUI();
}
/* following: the camera rides up or down with Jolly, keeping its angle and distance */
function updateCameraFloor(nowMs){
  if(viewMode!=='follow'){floorShift=null;return;}
  var to=FY[resFloor];
  if(!floorShift&&camFloorY!==to)floorShift={from:camFloorY,to:to,start:nowMs};
  if(floorShift){
    if(floorShift.to!==to)floorShift={from:camFloorY,to:to,start:nowMs};
    var u=clamp((nowMs-floorShift.start)/900,0,1),y=lerp(floorShift.from,floorShift.to,easeInOut(u)),d=y-camFloorY;
    camFloorY=y;
    camera.position.y+=d;
    if(controls)controls.target.y+=d;
    if(cameraMove){lift(cameraMove.fromPos,d);lift(cameraMove.toPos,d);lift(cameraMove.fromTarget,d);lift(cameraMove.toTarget,d);}
    if(u>=1)floorShift=null;
  }
  syncFloorUI();
}
/* the stretch of stair someone is on (its lower floor), or null */
function stairLow(a){return a.stair?a.stair.lower:a.wy===null?null:clamp(Math.floor((a.wy-FY[0]-FLOOR_TOP-.01)/FLOOR_H),0,1);}
function actorShown(f,low){return floorShown(f)||(low!==null&&floorShown(low));}
function jollyShown(){return actorShown(resFloor,state.phase==='stairs'&&state.stair&&state.stair.on?state.stair.lower:null);}
function updateVisibility(){
  floorG.forEach(function(g,f){g.visible=floorShown(f);});
  resident.visible=jollyShown();
  updateTaskMarks();
  dog.visible=actorShown(dogState.floor,stairLow(dogState));
  cat.visible=actorShown(catState.floor,stairLow(catState));
  [[zzz,floatZ],[hearts,floatH],[notes,floatN]].forEach(function(p){
    var v=viewedFloor(),f=clamp(Math.floor((p[1].at.y+FLOOR_H+.3)/FLOOR_H),0,2);
    p[0].forEach(function(s){s.visible=v===null||f===v||f===v-1;});
  });
}
if(introFrom){
  var introTarget=controls?controls.target.clone():defaultCameraTarget();
  cameraMove={fromPos:introFrom.clone(),toPos:defaultCameraPosition(),
    fromTarget:introTarget.clone(),toTarget:introTarget,
    start:performance.now()+250,duration:2600};
}
document.querySelectorAll('[data-view]').forEach(function(btn){
  btn.addEventListener('click',function(){setPlace(btn.dataset.view);});
});
document.querySelectorAll('[data-floor]').forEach(function(btn){
  btn.addEventListener('click',function(){
    var m=btn.dataset.floor;
    setView(m==='follow'||m==='all'?m:Number(m));
  });
});
document.querySelectorAll('[data-state]').forEach(function(btn){
  btn.addEventListener('click',function(){
    var mode=btn.dataset.state,was=task.on;
    KIT.pending=null;state.queued=null; /* the newest press wins over one still waiting */
    if(!task.on)task.prevMode=manualMode;
    manualMode=mode;
    syncStateButtons();
    state.chain=null;
    if(mode==='work'){addLog('手動で「仕事」に切り替えました');muse.hand=true;museApply(false);return;}
    muse.hand=false;
    /* a running task of Muse wins over the hand-picked state: the
       pick is remembered and resumes when the task ends */
    if(muse.on){
      addLog('Museのタスク中のため、終わったら「'+btn.textContent+'」に切り替えます');
      muse.want=false;museApply(true);return;
    }
    addLog(mode==='auto'?'自動の生活リズムに戻りました':'手動で「'+btn.textContent+'」に切り替えました');
    muse.want=false;
    if(was)taskClear(); /* the pressed state wins at once */
    if(mode!=='auto')startAction(MANUAL_ACTIONS[mode],false);
    else if(was){task.prevMode='auto';taskNext();}
    else if(state.phase==='action')state.actionT=Math.min(state.actionT,state.dur-1);
  });
});
canvas.addEventListener('pointerdown',function(){cameraMove=null;if(controls)controls.maxDistance=viewMode==='all'?52:22;});
function resize(){
  renderer.setSize(window.innerWidth,window.innerHeight,false);
  camera.aspect=window.innerWidth/window.innerHeight;
  camera.fov=window.innerWidth<window.innerHeight?50:39;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);resize();

/* ---------- movement update ---------- */
/* The puppy is treated as a long shape along its facing (half length .30),
   not a circle: the resident keeps .40 m from that line and .62 m from the
   puppy's centre. */
var DOG_HALF_LEN=.30,DOG_KEEP_SEG=.43,DOG_KEEP_C=.70; /* centre distance = half length + keep-out of the long shape, so a puppy turning on the spot never brings its body line nearer than .40 */
function dogSegPoint(x,z){
  var fx=Math.sin(dogState.rotY),fz=Math.cos(dogState.rotY);
  var u=clamp((x-dogState.x)*fx+(z-dogState.z)*fz,-DOG_HALF_LEN,DOG_HALF_LEN);
  return[dogState.x+fx*u,dogState.z+fz*u];
}
function dogDist(x,z){if(dogState.floor!==resFloor)return 99;var q=dogSegPoint(x,z);return Math.hypot(x-q[0],z-q[1]);}
/* the route the resident still has to walk (starting a little ahead of the body), cut at `look` metres (0 = all of it) */
function walkPoly(look){
  var pts=[],P=state.path,i=state.pathI;
  if(!P||i>=P.length)return pts;
  var px=residentPos.x,pz=residentPos.z,fx=P[i][0]-px,fz=P[i][1]-pz,fl=Math.hypot(fx,fz)||1,k=Math.min(.25,fl);
  var lx=px+fx/fl*k,lz=pz+fz/fl*k,acc=0;
  pts.push([lx,lz]);
  for(;i<P.length;i++){
    var sl=Math.hypot(P[i][0]-lx,P[i][1]-lz);
    if(look&&acc+sl>look){var u=(look-acc)/(sl||1);pts.push([lx+(P[i][0]-lx)*u,lz+(P[i][1]-lz)*u]);break;}
    acc+=sl;pts.push([P[i][0],P[i][1]]);lx=P[i][0];lz=P[i][1];
  }
  return pts;
}
function polyDist(x,z,pts){
  if(pts.length===1)return Math.hypot(x-pts[0][0],z-pts[0][1]);
  var best=1e9;
  for(var i=1;i<pts.length;i++){
    var ax=pts[i-1][0],az=pts[i-1][1],dx=pts[i][0]-ax,dz=pts[i][1]-az,L2=dx*dx+dz*dz;
    var u=L2>1e-9?clamp(((x-ax)*dx+(z-az)*dz)/L2,0,1):0;
    var d=Math.hypot(x-(ax+dx*u),z-(az+dz*u));
    if(d<best)best=d;
  }
  return best;
}
/* nearest approach of the puppy's body line to that route */
function dogLinePolyDist(pts){
  var fx=Math.sin(dogState.rotY),fz=Math.cos(dogState.rotY),m=1e9;
  for(var k=-1;k<=1.01;k+=.5){var d=polyDist(dogState.x+fx*DOG_HALF_LEN*k,dogState.z+fz*DOG_HALF_LEN*k,pts);if(d<m)m=d;}
  return m;
}
/* true while the resident is walking and the puppy is out ahead, on or near the route */
function dogAheadOnRoute(){
  if(dogState.floor!==resFloor||state.phase!=='walk'||!state.path||state.pathI>=state.path.length)return false;
  var full=walkPoly(0);
  if(!full.length)return false;
  var hx=state.path[state.pathI][0]-residentPos.x,hz=state.path[state.pathI][1]-residentPos.z,hl=Math.hypot(hx,hz)||1;
  var vx=dogState.x-residentPos.x,vz=dogState.z-residentPos.z;
  return (vx*hx+vz*hz)/hl>.2&&Math.hypot(vx,vz)<7&&polyDist(dogState.x,dogState.z,full)<1.6;
}
/* true while the puppy is already on its way to a place off the resident's route */
function dogHasAsideDest(){
  var ds=dogState;
  if(!ds.dest||ds.arrived||ds.gaveUp||polyDist(ds.dest.x,ds.dest.z,walkPoly(0))<.75)return false;
  if(ds.mode!=='follow')return true;
  var way=[[ds.x,ds.z]].concat((ds.path||[]).slice(ds.pathI)),here=Math.hypot(ds.x-residentPos.x,ds.z-residentPos.z);
  return way.length<2||polyDist(residentPos.x,residentPos.z,way)>=Math.min(here,.8)-.02;
}
/* The puppy leaves the resident's route before the resident gets there: it walks (faster than the resident) to a free
   place off the route, and where there is none it goes round to the back of the resident. Returns true when it was sent. */
function dogMoveAside(){
  var ds=dogState,full=walkPoly(0);
  if(ds.floor!==resFloor||!full.length||ds.asideT>0)return false;
  ds.asideT=.4;
  var gx=full.length>1?full[1][0]-residentPos.x:Math.sin(residentRotY),gz=full.length>1?full[1][1]-residentPos.z:Math.cos(residentRotY),gl=Math.hypot(gx,gz)||1;
  var onward=function(x,z){return((x-residentPos.x)*gx+(z-residentPos.z)*gz)/gl>1.2?4:0;}; /* further on ahead is worse than to a side */
  var endp=full[full.length-1],cands=[],radii=[.7,1.1,1.6,2.2,3.0,3.8],na=16,ri,ai;
  for(ri=0;ri<radii.length;ri++)for(ai=0;ai<na;ai++){
    var a=ai*2*Math.PI/na,cx=ds.x+Math.sin(a)*radii[ri],cz=ds.z+Math.cos(a)*radii[ri];
    if(polyDist(cx,cz,full)<.95||Math.hypot(cx-endp[0],cz-endp[1])<1.15)continue;
    if(Math.hypot(cx-residentPos.x,cz-residentPos.z)<1.0)continue;
    if(!dogFree(cx,cz,null))continue;
    var sc=radii[ri]+.5*Math.abs(angleDiff(ds.rotY,a))+onward(cx,cz);
    /* a way that swings past the resident is worse than one that leads away */
    var qx=cx-ds.x,qz=cz-ds.z,ql=Math.hypot(qx,qz)||1,t=clamp(((residentPos.x-ds.x)*qx+(residentPos.z-ds.z)*qz)/(ql*ql),0,1);
    if(Math.hypot(ds.x+qx*t-residentPos.x,ds.z+qz*t-residentPos.z)<.8)sc+=3;
    cands.push([sc,cx,cz]);
  }
  cands.sort(function(p,q){return p[0]-q[0];});
  var behind=[],hx=full.length>1?full[1][0]-residentPos.x:Math.sin(residentRotY),hz=full.length>1?full[1][1]-residentPos.z:Math.cos(residentRotY),hl=Math.hypot(hx,hz)||1;
  hx/=hl;hz/=hl;
  [[1.25,0],[1.25,.55],[1.25,-.55],[1.6,0]].forEach(function(b){
    behind.push([0,residentPos.x-hx*b[0]-hz*b[1],residentPos.z-hz*b[0]+hx*b[1]]);
  });
  /* judge the real walking route of the best few places: short, no big turn, and not past the resident */
  var scored=[];
  cands.slice(0,28).forEach(function(c){
    var pth=findPath([ds.x,ds.z],[c[1],c[2]],.26),le=pth.length?pth[pth.length-1]:null;
    if(!le||Math.hypot(le[0]-c[1],le[1]-c[2])>.3)return;
    var len=0,px=ds.x,pz=ds.z,near=9,first=pth[0];
    pth.forEach(function(q){len+=Math.hypot(q[0]-px,q[1]-pz);near=Math.min(near,polyDist(residentPos.x,residentPos.z,[[px,pz],[q[0],q[1]]]));px=q[0];pz=q[1];});
    var turn=Math.abs(angleDiff(ds.rotY,Math.atan2(first[0]-ds.x,first[1]-ds.z)));
    /* a way that leads past the resident cannot be walked (the puppy keeps its distance from the resident): it is the last choice */
    scored.push([len+.6*turn+(near<1.1?12:0)+(near<.8?30:0)+onward(c[1],c[2]),c[1],c[2]]);
  });
  scored.sort(function(p,q){return p[0]-q[0];});
  var tries=scored.concat(behind.filter(function(c){return dogFree(c[1],c[2],null);}));
  for(var ci=0;ci<tries.length;ci++){
    var c=tries[ci];
    var pth2=findPath([ds.x,ds.z],[c[1],c[2]],.26),le2=pth2.length?pth2[pth2.length-1]:null;
    if(!le2||Math.hypot(le2[0]-c[1],le2[1]-c[2])>.3)continue;
    ds.mode='sit';ds.t=0;ds.dur=rand(8,14);setDogDest(c[1],c[2],null);
    return true;
  }
  return false;
}
/* a free place a step or two away from the resident, reached without passing close to the resident; the way ahead is preferred */
function dogStepAway(){
  var ds=dogState,best=null,bs=1e9,fx=Math.sin(ds.rotY),fz=Math.cos(ds.rotY),ax=residentPos.x,az=residentPos.z,here=Math.hypot(ds.x-ax,ds.z-az);
  [.7,1.0,1.4,1.9].forEach(function(r){
    for(var k=0;k<16;k++){
      var a=ds.rotY+k*Math.PI/8,x=ds.x+Math.sin(a)*r,z=ds.z+Math.cos(a)*r;
      if(Math.hypot(x-ax,z-az)<1.0||!dogFree(x,z,null))continue;
      if(polyDist(ax,az,[[ds.x,ds.z],[x,z]])<Math.min(here,.75)-.02||!segmentClear([ds.x,ds.z],[x,z],.26))continue;
      var sc=r+1.2*Math.abs(angleDiff(ds.rotY,a))-1.5*(Math.hypot(x-ax,z-az)-1.0); /* leading away from Jolly is better */
      if(sc<bs){bs=sc;best=[x,z];}
    }
  });
  if(!best)return false;
  setDogDest(best[0],best[1],null);
  return true;
}
/* the nearest way off a corner: a short straight walk to a free spot, the closer to the way to the destination the better, then on to the destination */
function dogGetClear(dest){
  var ds=dogState,want=Math.atan2(dest.x-ds.x,dest.z-ds.z),out=null,bs=1e9;
  for(var k=0;k<16;k++){
    var a=k*Math.PI/8,sx=Math.sin(a),sz=Math.cos(a);
    if(!dogFree(ds.x+sx*.02,ds.z+sz*.02,dest.ignore,dest,true)||!dogFree(ds.x+sx*.35,ds.z+sz*.35,dest.ignore))continue;
    var sc=Math.abs(angleDiff(want,a))+.5*Math.abs(angleDiff(ds.rotY,a));
    if(sc<bs){bs=sc;out=[ds.x+sx*.35,ds.z+sz*.35];}
  }
  var rest=dogPlan(out||[ds.x,ds.z],dest);
  ds.path=out?[out].concat(rest):rest;ds.pathI=0;
}
function dogAtStart(){return state.phase==='walk'&&(state.walkT||0)<1&&dogDist(residentPos.x,residentPos.z)<DOG_KEEP_SEG+.02&&(state.walkSpeed||0)<.001;}
function pushOutOfDog(){
  if(dogState.floor!==resFloor||state.ghostT>0)return;
  var ox=residentPos.x,oz=residentPos.z;
  for(var pass=0;pass<2;pass++){
    var q=dogSegPoint(residentPos.x,residentPos.z);
    var dx=residentPos.x-q[0],dz=residentPos.z-q[1],d=Math.hypot(dx,dz);
    if(d<DOG_KEEP_SEG){
      if(d<.0001){dx=Math.cos(dogState.rotY);dz=-Math.sin(dogState.rotY);d=1;}
      residentPos.x=q[0]+dx/d*(DOG_KEEP_SEG+.001);residentPos.z=q[1]+dz/d*(DOG_KEEP_SEG+.001);
    }
  }
  /* the correction is spread over a few frames so the body glides clear */
  if(dogAtStart()){residentPos.x=ox;residentPos.z=oz;return;}
  var cx=residentPos.x-ox,cz=residentPos.z-oz,cl=Math.hypot(cx,cz);
  if(cl>.02){residentPos.x=ox+cx/cl*.02;residentPos.z=oz+cz/cl*.02;}
}
/* when choosing the walking route, go around the puppy instead of into it */
function avoidDogPath(path,from){
  var out=[],prev=from;
  for(var i=0;i<path.length;i++){
    var q=path[i],dx=q[0]-prev[0],dz=q[1]-prev[1];
    if(Math.hypot(dx,dz)>.05){
      var best=null,bd=1e9;
      for(var si=1;si<=12;si++){
        var u=si/12,px=prev[0]+dx*u,pz=prev[1]+dz*u,dd=dogDist(px,pz);
        if(dd<bd){bd=dd;best=[px,pz];}
      }
      if(bd<.66&&Math.hypot(prev[0]-dogState.x,prev[1]-dogState.z)>.9&&Math.hypot(q[0]-dogState.x,q[1]-dogState.z)>.8){
        var cq=dogSegPoint(best[0],best[1]),nx=best[0]-cq[0],nz=best[1]-cq[1],nl=Math.hypot(nx,nz);
        if(nl<.01){nx=-dz;nz=dx;nl=Math.hypot(nx,nz)||1;}
        var cands=[[cq[0]+nx/nl*.95,cq[1]+nz/nl*.95],[cq[0]-nx/nl*.95,cq[1]-nz/nl*.95]];
        for(var ci=0;ci<2;ci++)if(isFree(cands[ci][0],cands[ci][1],BODY_R+.01)){out.push(cands[ci]);break;}
      }
    }
    out.push(q);prev=q;
  }
  return out;
}
function pushOutOfColliders(px,pz){
  /* hard guarantee while walking: never inside an inflated collider */
  residentPos.x=clamp(residentPos.x,WALK_BOUNDS.x1,WALK_BOUNDS.x2);
  residentPos.z=clamp(residentPos.z,WALK_BOUNDS.z1,WALK_BOUNDS.z2);
  /* the puppy is a solid body too: never walk through it */
  pushOutOfDog();
  for(var i=0;i<COLLIDERS.length;i++){
    var c=COLLIDERS[i];
    /* while the office chair is swung away from the desk its colliders
       describe the wrong shape, so they are skipped */
    if(c.tag==='chair'&&chairAway())continue;
    var nx=clamp(residentPos.x,c[0],c[2]),nz=clamp(residentPos.z,c[1],c[3]);
    var dx=residentPos.x-nx,dz=residentPos.z-nz;
    var d=Math.hypot(dx,dz);
    /* the floor lamp is switched with a foot on its low base, so the body may
       stand closer to it while that action is under way */
    var rr=(c.tag==='lamp'&&state.spotKey==='lamp')?.14:.34;
    if(d<rr){
      if(d<.0001){residentPos.x=c[2]+BODY_R;continue;}
      /* leaving the lamp spot: glide clear instead of snapping out */
      var pushTo=(c.tag==='lamp'&&d>.14)?Math.min(rr,d+.012):rr;
      if(state.spot&&state.spot.snug&&Math.hypot(residentPos.x-state.spot.approach[0],residentPos.z-state.spot.approach[1])<.3)pushTo=Math.min(pushTo,.34);
      residentPos.x=nx+dx/d*pushTo;
      residentPos.z=nz+dz/d*pushTo;
    }
  }
  /* the ball and the food bag lie on the floor: the feet never step through them */
  if(curF===1&&(joint.ball==='rest'||joint.ball==='home')&&BALL_PROP.r>0)pushFromCircle(ballProp.position.x,ballProp.position.z,BALL_PROP.r-.03,px,pz);
  if(curF===0&&bagFloor.on)pushFromCircle(bagFloor.x,bagFloor.z,.46,px,pz);
  if(curF===1)pushFromCircle(HELD.can.rest.x,HELD.can.rest.z,.55,px,pz,true);
}
function pushFromCircle(cx,cz,r,px,pz,always){
  if(px!==undefined)r=Math.min(r,Math.hypot(px-cx,pz-cz));
  var tg=state.path[state.path.length-1];
  if(!always&&tg&&Math.hypot(tg[0]-cx,tg[1]-cz)<r+.04)return; /* a destination right beside it is allowed */
  var dx=residentPos.x-cx,dz=residentPos.z-cz,d=Math.hypot(dx,dz);
  if(d<r&&d>.0001){residentPos.x=cx+dx/d*r;residentPos.z=cz+dz/d*r;}
}
function bez(a,c,b,u){var m=1-u;return m*m*a+2*m*u*c+u*u*b;}
function updateSegs(dt){
  var seg=state.segs[state.segI];
  if(!seg){state.gaitUse=false;state.seg=null;return true;}
  state.seg=seg;
  /* the hand is down at the floor: it lets go of the ball there */
  if(seg.kind==='putball'&&seg.t>=.7&&joint.ball==='held'){ballPhys.vy=0;joint.ball='phys';}
  if(!seg.started){
    seg.started=true;seg.f0=residentRotY;
    /* start from where the body really is (the walk stops a few cm short of its point) */
    if(Math.hypot(residentPos.x-seg.from.x,residentPos.z-seg.from.z)<.08&&Math.abs(residentPos.y-seg.from.y)<.1)
      seg.from.copy(residentPos);
    seg.f1=seg.face1!==undefined?seg.f0+angleDiff(seg.f0,seg.face1):seg.f0;
    /* a turn takes as long as its angle needs (about 2.2 rad/s), stepping on the spot */
    if(seg.rate)seg.dur=clamp(Math.abs(seg.f1-seg.f0)/seg.rate,.06,3.2);
    if(seg.chair){seg.c0=seg.chair[0]===null?chairAngle:seg.chair[0];seg.c1=seg.chair[1];}
  }
  seg.t+=dt/seg.dur;
  var t=clamp(seg.t,0,1),e=easeInOut(t);
  var ox=residentPos.x,oz=residentPos.z,r0=residentRotY;
  /* 'late': rise first and travel sideways afterwards (descend at the end
     when coming off), so the body is above low furniture before it crosses it */
  var u=seg.late?(seg.down?1-(1-e)*(1-e):e*e):e;
  var gx=lerp(seg.from.x,seg.to.x,u),gz=lerp(seg.from.z,seg.to.z,u);
  if(seg.ctrl){gx=bez(seg.from.x,seg.ctrl[0],seg.to.x,u);gz=bez(seg.from.z,seg.ctrl[1],seg.to.z,u);}
  var gy=lerp(seg.from.y,seg.to.y,e)+Math.sin(t*Math.PI)*seg.arc;
  if(seg.kind==='step')gy=standY(gx,gz);
  residentPos.set(gx,gy,gz);
  if(seg.kind==='step'){
    if(Math.hypot(seg.to.x-seg.from.x,seg.to.z-seg.from.z)>.05)
      residentRotY=turnToward(residentRotY,faceTo(seg.from,seg.to),3.2*dt);
  }else if(seg.f1!==seg.f0)residentRotY=seg.f0+(seg.f1-seg.f0)*e;
  if(seg.chair)setChair(lerp(seg.c0,seg.c1,e));
  var moved=Math.hypot(residentPos.x-ox,residentPos.z-oz);
  if(seg.kind==='step'){
    state.gaitUse=true;state.walkSpeed=dt>0?moved/dt:0;state.walkTurnGap=0;
    var tA=clamp(.05+state.walkSpeed*.28,.05,rushing()?.19:.16);
    state.strideA=lerp(state.strideA,tA,1-Math.exp(-dt*3));
    state.walkPhase+=moved*Math.PI/(2*state.strideA);
  }else if(seg.kind==='turn'){
    state.gaitUse=true;state.walkSpeed=0;
    state.walkTurnGap=Math.abs(angleDiff(residentRotY,seg.f1));
    state.walkPhase+=Math.abs(residentRotY-r0)*1.2;
  }else{state.gaitUse=false;state.walkSpeed=0;state.walkTurnGap=0;}
  if(seg.kind==='putbook')bookT=seg.t0*(1-t);
  if(seg.kind==='putback'){HELD[seg.held].t=seg.t0*(1-t);if(seg.held==='shelf')shelfFace(dt);}
  if(seg.t>=1){
    if(seg.kind==='takemug')mugGrip=true;
    else if(seg.kind==='putmug'){mugAt=seg.place;mugGrip=false;}
    state.segI++;return state.segI>=state.segs.length;
  }
  return false;
}
/* a walking route from here to the end of the present route that keeps clear of the puppy's body line (the keep-out plus a margin all along it);
   null when there is none that gets there with a small turn and no long way round */
function pathAroundDog(){
  var P=state.path,tg=P[P.length-1],ds=dogState,fx=Math.sin(ds.rotY),fz=Math.cos(ds.rotY),n0=FLOOR_PROPS.length,sg=gridBlocked,k,res=null;
  for(k=-2;k<=2;k++)FLOOR_PROPS.push({x:ds.x+fx*DOG_HALF_LEN*k/2,z:ds.z+fz*DOG_HALF_LEN*k/2,r:DOG_KEEP_SEG+.1,rd:0});
  gridBlocked=buildGrid(BODY_R+.02);
  var pth=findPath([residentPos.x,residentPos.z],tg);
  gridBlocked=sg;FLOOR_PROPS.length=n0;
  if(!pth.length)return null;
  var le=pth[pth.length-1];
  if(Math.hypot(le[0]-tg[0],le[1]-tg[1])>.05)return null;
  /* judge the way: a short way, and no turn of more than about 100 degrees to set off */
  var len=0,px=residentPos.x,pz=residentPos.z,cur=[px,pz];
  pth.forEach(function(q){len+=Math.hypot(q[0]-px,q[1]-pz);px=q[0];pz=q[1];});
  var rem=Math.hypot(P[state.pathI][0]-cur[0],P[state.pathI][1]-cur[1]);
  for(k=state.pathI+1;k<P.length;k++)rem+=Math.hypot(P[k][0]-P[k-1][0],P[k][1]-P[k-1][1]);
  if(len>rem+3.5)return null;
  var first=pth[0],turn=Math.abs(angleDiff(residentRotY,Math.atan2(first[0]-cur[0],first[1]-cur[1])));
  if(turn>1.75&&state.blockT<2)return null; /* after two seconds of waiting any way out will do */
  return pth;
}
/* Jolly on the stair: half a metre a second; the floor changes half way round */
function updateStairs(dt){
  var st=state.stair;
  if(!st.on){
    var riding=onSection(dogState,st.lower)||onSection(catState,st.lower);
    if(petsOnStairs()&&st.wait<(rushing()?(riding?2:1.4):(riding?8:5))){st.wait+=dt;state.walkSpeed=0;return;}
    st.on=true;st.s=st.dir>0?0:STAIR_LEN;
  }
  var p=stairPos(st.s),head=st.dir>0?p.h:p.h+Math.PI,gap=angleDiff(residentRotY,head),turn=rushing()?6.2:3.2,dRot=clamp(gap,-turn*dt,turn*dt),pace=rushing()?RUSH.stair:.5;
  residentRotY+=dRot;state.walkTurnGap=Math.abs(gap);state.strideA=.1;
  var go=Math.abs(gap)<.8;
  state.walkSpeed=go?pace:0;
  if(go)st.s+=st.dir*pace*dt;
  p=stairPos(st.s);
  residentPos.x=p.x;residentPos.z=p.z;
  var f=p.y>2.4?st.lower+1:st.lower;
  if(f!==resFloor){resFloor=f;useFloor(f);}
  residentPos.y=.565+p.y-FLOOR_H*(resFloor-st.lower);
  state.walkPhase+=(go?pace*dt:Math.abs(dRot)*.24)*Math.PI/(2*state.strideA);
  if(st.dir>0?st.s>=STAIR_LEN:st.s<=0){
    residentPos.y=.565;state.stair=null;state.walkSpeed=0;
    state.phase='walk';state.walkT=1;state.blockT=0;
    if(state.queued){var q=state.queued;state.queued=null;startAction(q,false);return;}
    routeToSpot();
    actionText.textContent=walkText();
  }
}
/* in a hurry, getting on and off and putting things back goes quicker (out of bed quickest) */
function segDt(dt){
  var seg=state.segs[state.segI];
  if(!rushing()||!seg)return dt;
  return dt*(seg.kind==='uncover'||seg.kind==='rise'||seg.kind==='bedstand'?RUSH.bedSeg:RUSH.seg);
}
function updateMovement(dt){
  if(state.phase==='stairs'){updateStairs(dt);return;}
  if(state.phase==='exit'){
    if(updateSegs(segDt(dt))){
      residentPos.y=standY(residentPos.x,residentPos.z);
      state.gaitUse=false;state.seg=null;
      var next=state.pending;state.pending=null;
      beginWalk(next);
    }
    return;
  }
  if(state.phase==='mount'||state.phase==='slide'){
    if(updateSegs(segDt(dt))){if(state.errand)errandDone();else arrive();}
    return;
  }
  if(state.phase!=='walk')return;
  if(state.stallT>5&&!(state.ghostT>0))state.ghostT=2;
  state.ghostT=Math.max(0,(state.ghostT||0)-dt);
  /* advance past waypoints already reached (generous radius mid-path
     so corners are rounded, tight at the final approach point) */
  while(state.pathI<state.path.length){
    var wp=state.path[state.pathI];
    var wd=Math.hypot(wp[0]-residentPos.x,wp[1]-residentPos.z);
    var last=state.pathI>=state.path.length-1;
    if(wd<(last?.028:.17)){
      state.pathI++;
    }else break;
  }
  var target=state.path[state.pathI];
  if(!target){ /* reached the approach point */
    state.walkSpeed=0;
    var goalF=state.action==='wander'?resFloor:spotFloor(state.spot);
    if(goalF!==resFloor){
      var up=goalF>resFloor;
      state.stair={dir:up?1:-1,lower:up?resFloor:resFloor-1,s:0,wait:0,on:false};
      state.phase='stairs';
      return;
    }
    if(state.spot.mode){
      state.segs=mountSegs(state.spot,false);
      /* arriving with the cup at a seat where nothing is drunk: set it down on the desk / sofa arm */
      if(mugGrip&&!state.errand&&!mugPlaceOf(state.action)&&mugSeatOf(state.spotKey)){
        var seat=mugSeatOf(state.spotKey),ps=mugSeg('putmug',seat,seatVec(seat));
        if(state.spotKey==='sofaNap')state.segs.splice(state.segs.length-3,0,ps);else state.segs.push(ps);
      }
      state.segI=0;state.phase='mount';state.seg=null;
    }else arrive();
    return;
  }
  state.walkT=(state.walkT||0)+dt;
  var dx=target[0]-residentPos.x,dz=target[1]-residentPos.z;
  var dist=Math.hypot(dx,dz);
  var remaining=dist;
  for(var ri=state.pathI+1;ri<state.path.length;ri++)
    remaining+=Math.hypot(state.path[ri][0]-state.path[ri-1][0],
      state.path[ri][1]-state.path[ri-1][1]);
  /* Steering: the body turns gradually toward the heading and only
     ever translates along its own facing, so it never crab-walks
     sideways. Sharp turns slow to a stepping turn in place. */
  var heading=Math.atan2(dx,dz);
  var turnGap=angleDiff(residentRotY,heading);
  state.walkTurnGap=Math.abs(turnGap);
  var hurry=rushing(),turnRate=hurry?4.2:1.45;
  var dRot=clamp(turnGap,-turnRate*dt,turnRate*dt);
  residentRotY+=dRot;
  var align=clamp(Math.cos(turnGap),0,1);
  align=align*align*(3-2*align);
  var targetSpeed=(hurry?RUSH.speed:.44)*align;
  /* decelerate into the destination so the last steps shorten */
  targetSpeed=Math.min(targetSpeed,
    .09+Math.sqrt(2*(hurry?2.8:.55)*Math.max(remaining-.03,0)));
  /* the puppy stands in the way ahead: stop short (a breath) instead of pushing against it. It was asked to leave the whole route when the walk began;
     if it has not got out of the way (it cannot get past, or is still getting up), the route bulges round it instead of waiting for it or walking back */
  var ahd=Math.min(.5,remaining+.03); /* a little more than the braking distance; never further than the end of the route */
  var ahx=residentPos.x+Math.sin(residentRotY)*ahd,ahz=residentPos.z+Math.cos(residentRotY)*ahd,blockedAhead=false;
  state.detourT=Math.max(0,(state.detourT||0)-dt);
  if(!(state.ghostT>0)&&avatarOnFloor()&&dogDist(ahx,ahz)<DOG_KEEP_SEG+.04&&dogDist(ahx,ahz)<dogDist(residentPos.x,residentPos.z)+.02&&state.blockT<6){
    blockedAhead=true;targetSpeed=0;
    state.blockT=(state.blockT||0)+dt;
    if(state.blockT>(hurry?.05:.1)&&state.detourT<=0&&(dogState.speed<.3||state.blockT>(hurry?.35:(dogHasAsideDest()?.9:.5)))){
      state.detourT=.15;
      var dpath=pathAroundDog();
      if(dpath){state.path=dpath;state.pathI=0;state.blockT=0;blockedAhead=false;}
    }
  }else if(!blockedAhead&&state.blockT<6)state.blockT=0;
  if(dogAtStart())targetSpeed=0;
  state.walkSpeed+=clamp(targetSpeed-state.walkSpeed,-(hurry?3.8:1.4)*dt,(hurry?3.2:.42)*dt);
  var stepDist=Math.max(state.walkSpeed,0)*dt;
  var oldX=residentPos.x,oldZ=residentPos.z;
  residentPos.x+=Math.sin(residentRotY)*stepDist;
  residentPos.z+=Math.cos(residentRotY)*stepDist;
  residentPos.y+=(standY(residentPos.x,residentPos.z)-residentPos.y)*Math.min(1,dt*8);
  pushOutOfColliders(oldX,oldZ);
  var moved=Math.hypot(residentPos.x-oldX,residentPos.z-oldZ);
  /* stride length grows with speed; phase advances by actual distance
     over the cycle length (4A), keeping stance feet planted */
  /* stride lengthens with the jog (capped at .19) and tracks speed
     faster, so the stance foot stays planted at the higher pace */
  var targetA=clamp(.05+state.walkSpeed*.28,.05,hurry?.19:.16);
  state.strideA=lerp(state.strideA,targetA,1-Math.exp(-dt*(hurry?6:3)));
  state.walkPhase+=moved*Math.PI/(2*state.strideA);
  /* standing still on a walk with the puppy close by: it is in the way (see dogTravel) */
  var held=state.stallAt;
  if(!held||dogState.floor!==resFloor||(!(state.blockT>0)&&Math.hypot(dogState.x-residentPos.x,dogState.z-residentPos.z)>=.9)||Math.hypot(residentPos.x-held[0],residentPos.z-held[1])>.1){
    state.stallAt=[residentPos.x,residentPos.z];state.stallT=0;
  }else if(Math.abs(turnGap)<.5||state.blockT>0)state.stallT=(state.stallT||0)+dt; /* turning round with nobody in the way is not being held up */
  if(state.walkSpeed<.12) /* stepping around while turning in place */
    state.walkPhase+=Math.abs(dRot)*1.2*(1-state.walkSpeed/.12);
}
/* the chair swings back to face the desk once the resident is away from it */
function updateChair(dt){
  var onChair=state.phase==='mount'||state.phase==='exit'||
    (state.phase==='action'&&state.spotKey==='desk');
  if(onChair||!chairAway())return;
  if(resFloor!==1||Math.hypot(residentPos.x+3.25,residentPos.z+1.15)>1.15){
    var ca=turnToward(chairAngle,CHAIR_HOME,2.2*dt);
    setChair(Math.abs(ca-CHAIR_HOME)<.05?CHAIR_HOME:ca);
  }
}

/* ---------- draggable / collapsible panels ---------- */
/* On phones the log and control windows can be dragged by their title bar
   so Jolly is never hidden behind them, and folded away with the − button.
   Slider/buttons inside keep their own gestures; dragging never rotates
   the 3D view because the panel captures the pointer. */
function clampPanelIntoView(panel){
  if(!panel.dataset.moved)return;
  var r=panel.getBoundingClientRect();
  var maxX=Math.max(4,window.innerWidth-r.width-4);
  var maxY=Math.max(4,window.innerHeight-r.height-4);
  var x=clamp(parseFloat(panel.style.left)||r.left,4,maxX);
  var y=clamp(parseFloat(panel.style.top)||r.top,4,maxY);
  panel.style.left=x+'px';
  panel.style.top=y+'px';
}
document.querySelectorAll('.panel').forEach(function(panel){
  var handle=panel.querySelector('[data-drag-handle]');
  if(!handle)return;
  var drag=null;
  handle.addEventListener('pointerdown',function(e){
    if(e.target.closest('button,input,a,select,textarea'))return;
    var r=panel.getBoundingClientRect();
    drag={id:e.pointerId,dx:e.clientX-r.left,dy:e.clientY-r.top,w:r.width};
    panel.dataset.moved='1';
    panel.style.width=r.width+'px';
    panel.style.left=r.left+'px';
    panel.style.top=r.top+'px';
    panel.style.right='auto';panel.style.bottom='auto';
    panel.classList.add('dragging');
    try{handle.setPointerCapture(e.pointerId);}catch(err){}
    e.preventDefault();e.stopPropagation();
  });
  handle.addEventListener('pointermove',function(e){
    if(!drag||e.pointerId!==drag.id)return;
    var h=panel.getBoundingClientRect().height;
    var x=clamp(e.clientX-drag.dx,4,Math.max(4,window.innerWidth-drag.w-4));
    var y=clamp(e.clientY-drag.dy,4,Math.max(4,window.innerHeight-h-4));
    panel.style.left=x+'px';panel.style.top=y+'px';
    e.preventDefault();e.stopPropagation();
  });
  function endDrag(e){
    if(!drag||e.pointerId!==drag.id)return;
    drag=null;panel.classList.remove('dragging');
    clampPanelIntoView(panel);
  }
  handle.addEventListener('pointerup',endDrag);
  handle.addEventListener('pointercancel',endDrag);
  var expandBtn=panel.querySelector('[data-expand]');
  if(expandBtn)expandBtn.addEventListener('click',function(){
    var expanded=panel.classList.toggle('expanded');
    expandBtn.textContent=expanded?'閉じる':'履歴';
    expandBtn.setAttribute('aria-expanded',expanded?'true':'false');
    if(expanded)logList.scrollTop=logList.scrollHeight;
    clampPanelIntoView(panel);
  });
  var btn=panel.querySelector('[data-collapse]');
  if(btn)btn.addEventListener('click',function(){
    var collapsed=panel.classList.toggle('collapsed');
    btn.textContent=collapsed?'＋':'−';
    btn.setAttribute('aria-expanded',collapsed?'false':'true');
    btn.setAttribute('aria-label',btn.getAttribute('aria-label').replace(collapsed?'折りたたむ':'開く',collapsed?'開く':'折りたたむ'));
    clampPanelIntoView(panel);
  });
});
window.addEventListener('resize',function(){
  document.querySelectorAll('.panel').forEach(clampPanelIntoView);
});
/* on phones the control panel starts folded so the resident and puppy
   are not hidden behind it; tap ＋ to open, drag the bar to move it */
if(window.innerWidth<=820){
  var cp=document.getElementById('controlPanel');
  cp.classList.add('collapsed');
  var cb=cp.querySelector('[data-collapse]');
  if(cb){cb.textContent='＋';cb.setAttribute('aria-expanded','false');
    cb.setAttribute('aria-label','視点・時刻プレビューを開く');}
}

/* ---------- kitchen: furniture, food and the steps of a meal ---------- */
var RECIPES=[
  {name:'野菜スープ',use:['carrot','tomato','onion'],food:'soup'},
  {name:'オムライス',use:['egg','tomato','rice'],food:'omurice'},
  {name:'パンケーキ',use:['egg','milk','flour'],food:'pancake'}
];
var KIT={hold:null,stage:null,plateAt:null,recipe:0,ct:0,food:1,mealAt:-999,after:null,pending:null,bites:0,door:0,said:false};
var fridgeLight=new THREE.PointLight(0xeaf6ff,0,2.2,1.8);fridgeLight.position.set(-4.3,-4.8+1.3,-2.78);scene.add(fridgeLight);
var steel=mat(0xc9ced2,.35,.6),enamel=mat(0xf4efe4,.45),counterTop=mat(0xb98a5c,.6),cupboard=mat(0x93a37e,.85);
var foodMats={carrot:mat(0xe8813a,.8),tomato:mat(0xd2402f,.55),onion:mat(0xd9a760,.7),egg:mat(0xf7eedd,.6),rice:mat(0xfbf8ef,.9),
  milk:mat(0xf5f7fa,.6),flour:mat(0xe9dcc0,.95),leaf:mat(0x5f8f45,.9),yolk:mat(0xf2c23c,.6),cake:mat(0xcf9447,.75),ketchup:mat(0xb92b22,.5),broth:mat(0xd9702f,.35)};
function ingredient(kind){
  var g=new THREE.Group(),m=foodMats[kind];
  if(kind==='carrot'){cyl(g,.045,.008,.2,0,.045,0,m,{rotation:[0,0,Math.PI/2]});sph(g,.028,-.11,.05,0,foodMats.leaf,{scale:[1.2,.8,.8]});}
  else if(kind==='tomato'){sph(g,.06,0,.055,0,m,{scale:[1,.88,1]});sph(g,.018,0,.105,0,foodMats.leaf,{scale:[1.5,.5,1.5]});}
  else if(kind==='onion'){sph(g,.06,0,.058,0,m);cyl(g,.004,.016,.05,0,.135,0,m);}
  else if(kind==='egg')sph(g,.042,0,.05,0,m,{scale:[1,1.28,1]});
  else if(kind==='rice'){cyl(g,.07,.045,.055,0,.028,0,enamel);sph(g,.062,0,.055,0,m,{scale:[1,.55,1]});}
  else if(kind==='milk'){box(g,.085,.15,.085,0,.075,0,m);box(g,.085,.04,.04,0,.165,0,m);box(g,.087,.045,.087,0,.07,0,mat(0x4a7fc0,.7));}
  else{box(g,.11,.13,.075,0,.065,0,m,{rounded:true,radius:.018});box(g,.112,.04,.077,0,.07,0,mat(0xb5553a,.8));}
  return g;
}
(function(){
  var g=floorG[0],i,j;
  /* fridge: open shell, three shelves with food, door on the north hinge */
  box(g,.06,1.95,.84,-4.84,.975+.06,-2.78,enamel);
  box(g,.92,1.95,.05,-4.41,1.035,-3.175,enamel);box(g,.92,1.95,.05,-4.41,1.035,-2.385,enamel);
  box(g,.92,.06,.84,-4.41,1.98,-2.78,enamel);box(g,.92,.2,.84,-4.41,.16,-2.78,enamel);
  [.62,1.02,1.42].forEach(function(y){box(g,.82,.02,.74,-4.42,y,-2.78,mat(0xdfeaf0,.2,0,{transparent:true,opacity:.75}),{cast:false});});
  [[-4.6,1.43,-3.0,'milk'],[-4.55,1.43,-2.86,'milk'],[-4.5,1.43,-2.55,'tomato'],[-4.62,1.03,-2.95,'onion'],[-4.6,1.03,-2.6,'egg'],[-4.5,1.03,-2.57,'egg'],
   [-4.58,.63,-2.98,'carrot'],[-4.6,.63,-2.62,'flour'],[-4.6,.26,-2.7,'onion']].forEach(function(p){
    var it=ingredient(p[3]);it.position.set(p[0],p[1],p[2]);g.add(it);
  });
  cyl(g,.05,.05,.14,-4.55,.71,-2.5,mat(0x9c4a5a,.4));cyl(g,.052,.052,.025,-4.55,.79,-2.5,steel);
  /* sink counter along the left wall */
  box(g,.66,.54,3.46,-4.54,.33,-.15,cupboard,{rounded:true,radius:.02});
  box(g,.72,.06,3.52,-4.53,.61,-.15,counterTop,{rounded:true,radius:.015});
  [-1.45,-.6,.25,1.1].forEach(function(z){box(g,.015,.4,.74,-4.2,.32,z,mat(0xa5b490,.85),{cast:false});sph(g,.022,-4.18,.44,z+.26,steel);});
  box(g,.46,.012,.56,-4.5,.645,-.2,steel,{cast:false});box(g,.38,.008,.48,-4.5,.652,-.2,mat(0x8d979e,.4,.6),{cast:false});
  cyl(g,.022,.028,.3,-4.76,.79,-.2,steel);cyl(g,.018,.018,.24,-4.64,.93,-.2,steel,{rotation:[0,0,Math.PI/2]});cyl(g,.016,.016,.06,-4.53,.9,-.2,steel);
  sph(g,.028,-4.76,.8,-.06,steel);
  /* dish rack */
  box(g,.4,.02,.44,-4.5,.65,.6,steel,{cast:false});
  for(i=0;i<5;i++)box(g,.34,.07,.012,-4.5,.69,.43+i*.085,steel);
  /* wall shelf with pots and jars */
  box(g,.3,.04,2.1,-4.76,1.62,.1,counterTop);
  [-.7,.1,.9].forEach(function(z,k){cyl(g,.11,.1,.14,-4.75,1.71,z,[mat(0xc96f3f,.5),steel,mat(0x4a7fc0,.5)][k]);cyl(g,.115,.115,.025,-4.75,1.79,z,steel);sph(g,.022,-4.75,1.82,z,P.black);});
  /* work counter: board, stove with pot, plates */
  box(g,.69,.54,1.94,-2.325,.33,1.1,cupboard,{rounded:true,radius:.02});
  box(g,.75,.06,2.0,-2.325,.61,1.1,counterTop,{rounded:true,radius:.015});
  [.6,1.6].forEach(function(z){box(g,.015,.4,.86,-2.675,.32,z,mat(0xa5b490,.85),{cast:false});sph(g,.022,-2.69,.44,z+.3,steel);});
  box(g,.42,.025,.34,-2.55,.653,.65,mat(0xdcb67f,.8),{rounded:true,radius:.008});
  box(g,.5,.03,.5,-2.45,.655,1.35,P.black,{rounded:true,radius:.01});
  [-.14,0,.14].forEach(function(d){sph(g,.022,-2.69,.56,1.35+d,steel);});
  for(i=0;i<3;i++)cyl(g,.13,.1,.015,-2.3,.65+i*.017,1.87,enamel);
  /* dining table, chair and stool */
  cyl(g,.55,.55,.045,1.2,.72,1.75,P.wood,{segments:40});cyl(g,.05,.07,.66,1.2,.38,1.75,P.woodDark);cyl(g,.28,.3,.035,1.2,.078,1.75,P.woodDark);
  cyl(g,.035,.028,.09,1.45,.79,1.42,mat(0x6f9fc4,.3));sph(g,.035,1.45,.87,1.42,mat(0xe58ba0,.8));sph(g,.02,1.42,.85,1.45,foodMats.leaf);
  box(g,.48,.05,.48,.33,.415,1.75,P.wood,{rounded:true,radius:.02});box(g,.44,.035,.44,.33,.445,1.75,mat(0xd98a52,.95),{rounded:true,radius:.015});
  [[.13,1.55],[.53,1.55],[.13,1.95],[.53,1.95]].forEach(function(p){cyl(g,.028,.022,.34,p[0],.23,p[1],P.woodDark);});
  [1.55,1.95].forEach(function(z){cyl(g,.028,.028,.52,.1,.69,z,P.woodDark);});
  box(g,.05,.18,.46,.1,.866,1.75,P.wood,{rounded:true,radius:.02});
  cyl(g,.2,.2,.06,2.07,.41,1.75,P.wood,{segments:28});
  [[-.11,-.11],[.11,-.11],[-.11,.11],[.11,.11]].forEach(function(p){cyl(g,.024,.02,.33,2.07+p[0],.225,1.75+p[1],P.woodDark);});
  /* shelf under the window: jars and a toaster */
  box(g,1.8,.06,.46,2.5,.57,-3.33,counterTop);box(g,1.8,.04,.42,2.5,.27,-3.33,counterTop);
  [1.64,3.36].forEach(function(x){box(g,.06,.52,.44,x,.32,-3.33,P.woodDark);});
  [[1.85,0xc9a15a],[2.1,0x8a5a3a],[2.35,0xd9c7a0]].forEach(function(p){cyl(g,.085,.085,.18,p[0],.69,-3.33,mat(p[1],.35));cyl(g,.07,.07,.035,p[0],.8,-3.33,P.woodDark);});
  box(g,.34,.22,.22,2.95,.71,-3.33,mat(0xc96f3f,.35,.2),{rounded:true,radius:.06});box(g,.22,.012,.04,2.95,.826,-3.36,P.black);box(g,.22,.012,.04,2.95,.826,-3.29,P.black);
  sph(g,.02,3.14,.72,-3.33,steel);
  for(j=0;j<3;j++)cyl(g,.07,.055,.09,2.1+j*.3,.335,-3.33,[enamel,mat(0x93a37e,.6),mat(0xd98a52,.6)][j]);
})();
function lineGroup(x,y,z){var g=new THREE.Group();g.position.set(x,y,z);floorG[0].add(g);return g;}
var fridgeDoor=lineGroup(-3.95,0,-3.18);
box(fridgeDoor,.06,1.9,.8,.035,1.05,.4,enamel,{rounded:true,radius:.02});
box(fridgeDoor,.035,.5,.035,.095,1.12,.71,steel);
box(fridgeDoor,.07,.05,.62,-.02,.7,.4,enamel);box(fridgeDoor,.07,.05,.62,-.02,1.25,.4,enamel);
[[.45,0xd9a760],[.62,0x6f9fc4]].forEach(function(p){cyl(fridgeDoor,.035,.035,.17,-.03,.8,p[0],mat(p[1],.35));});
box(fridgeDoor,.008,.16,.13,.07,1.42,.3,mat(0xf6d56a,.9),{cast:false});sph(fridgeDoor,.02,.075,1.5,.3,mat(0xd2402f,.5));
var fridgeLamp=addMesh(floorG[0],new THREE.PlaneGeometry(.6,1.2),new THREE.MeshBasicMaterial({color:0xfff6d8}),-4.805,1.15,-2.78,{rotation:[0,Math.PI/2,0],cast:false,receive:false});
/* basket */
var basket=lineGroup(-2.55,.64,.25);
cyl(basket,.15,.11,.1,0,.05,0,mat(0xb98a4c,.95),{segments:18});
addMesh(basket,new THREE.TorusGeometry(.15,.014,8,24),mat(0x9a6f38,.95),0,.1,0,{rotation:[Math.PI/2,0,0]});
addMesh(basket,new THREE.TorusGeometry(.14,.012,8,18,Math.PI),mat(0x9a6f38,.95),0,.1,0);
/* one group of every ingredient used by a recipe */
var ingr={};['carrot','tomato','onion','egg','rice','milk','flour'].forEach(function(k){ingr[k]=ingredient(k);floorG[0].add(ingr[k]);ingr[k].visible=false;});
var chopped=[];
(function(){
  var geo=new THREE.BoxGeometry(.038,.028,.038);
  for(var i=0;i<12;i++){var c=new THREE.Mesh(geo,foodMats.carrot);c.castShadow=true;floorG[0].add(c);c.visible=false;chopped.push(c);}
})();
var knife=lineGroup(-2.55,.67,.9);
box(knife,.045,.012,.16,0,0,.08,steel);box(knife,.036,.028,.1,0,0,-.05,P.black);
var pot=lineGroup(-2.45,.67,1.35);
addMesh(pot,new THREE.CylinderGeometry(.17,.15,.16,28,1,true),new THREE.MeshStandardMaterial({color:0xc96f3f,roughness:.35,metalness:.2,side:THREE.DoubleSide}),0,.08,0);
cyl(pot,.15,.15,.012,0,.006,0,P.black);
addMesh(pot,new THREE.TorusGeometry(.17,.01,8,32),steel,0,.16,0,{rotation:[Math.PI/2,0,0]});
[-.19,.19].forEach(function(z){box(pot,.07,.022,.035,0,.13,z,P.black);});
var potFill=cyl(pot,.155,.155,.01,0,.09,0,foodMats.broth,{segments:28});
var flame=lineGroup(-2.45,.672,1.35);
addMesh(flame,new THREE.TorusGeometry(.165,.012,6,32),new THREE.MeshBasicMaterial({color:0x6fb4ff}),0,.004,0,{rotation:[Math.PI/2,0,0],cast:false});
var bubbles=[];(function(){for(var i=0;i<6;i++)bubbles.push(sph(pot,.016,0,.1,0,foodMats.broth,{cast:false}));})();
var potSteamMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false}),potSteam=[];
(function(){var geo=new THREE.SphereGeometry(.035,8,6);for(var i=0;i<6;i++){var s=new THREE.Mesh(geo,potSteamMat);floorG[0].add(s);potSteam.push(s);}})();
var ladle=lineGroup(-2.45,.8,1.35);
cyl(ladle,.011,.011,.26,0,.07,0,P.woodDark);sph(ladle,.04,0,-.06,0,P.woodDark,{scale:[1,.6,1]});
var spoon=lineGroup(.7,.76,1.5);
cyl(spoon,.008,.008,.12,0,0,-.05,steel,{rotation:[Math.PI/2,0,0]});sph(spoon,.022,0,0,.03,steel,{scale:[1,.5,1.3]});
var waterStream=cyl(floorG[0],.012,.015,.2,-4.53,.77,-.2,new THREE.MeshBasicMaterial({color:0x9fd2f0,transparent:true,opacity:.7}),{cast:false});
var suds=[];(function(){for(var i=0;i<6;i++)suds.push(sph(floorG[0],.024,-4.5,.68,-.2,enamel,{cast:false}));})();
/* the plate and the three dishes it can carry */
var plate=lineGroup(-2.3,.7,1.87);
cyl(plate,.14,.1,.022,0,.011,0,enamel,{segments:32});
addMesh(plate,new THREE.TorusGeometry(.132,.008,6,32),mat(0x93a37e,.6),0,.024,0,{rotation:[Math.PI/2,0,0]});
var dishes={soup:new THREE.Group(),omurice:new THREE.Group(),pancake:new THREE.Group()};
Object.keys(dishes).forEach(function(k){plate.add(dishes[k]);dishes[k].position.y=.022;});
(function(){
  var s=dishes.soup;
  addMesh(s,new THREE.CylinderGeometry(.1,.07,.055,24,1,true),new THREE.MeshStandardMaterial({color:0xf4efe4,side:THREE.DoubleSide,roughness:.45}),0,.028,0);
  cyl(s,.09,.09,.008,0,.044,0,foodMats.broth);
  [[.03,.02,'carrot'],[-.035,.015,'tomato'],[0,-.04,'onion'],[.045,-.025,'leaf'],[-.02,.045,'carrot']].forEach(function(p){sph(s,.018,p[0],.052,p[1],foodMats[p[2]],{scale:[1,.6,1]});});
  var o=dishes.omurice;
  sph(o,.08,0,.035,0,foodMats.yolk,{scale:[1.25,.6,.85]});
  [-.05,-.017,.017,.05].forEach(function(x,i){sph(o,.018,x,.082,i%2?.018:-.018,foodMats.ketchup,{scale:[1.2,.35,.7]});});
  sph(o,.022,.09,.02,.07,foodMats.leaf,{scale:[1,.5,1]});
  var c=dishes.pancake;
  [0,1,2].forEach(function(i){cyl(c,.085,.088,.022,i*.004,.012+i*.024,0,foodMats.cake,{segments:28});});
  box(c,.035,.016,.035,0,.082,0,foodMats.yolk);sph(c,.02,.1,.015,.05,foodMats.tomato);sph(c,.018,.075,.013,.085,foodMats.tomato);
})();
function kv(x,y,z){return new THREE.Vector3(x,y,z);}
var BASKET_COUNTER=kv(-2.55,.64,.25),BOARD=kv(-2.55,.667,.65),PLATE_STACK=kv(-2.33,.7,1.87),PLATE_TABLE=kv(.78,.743,1.6),
    PLATE_SINK=kv(-4.45,.665,-.2),PLATE_RACK=kv(-4.5,.665,.6),HOLD_AT=kv(0,-.02,.36),BASKET_LEFT=kv(-.24,-.12,.3);
var _kh=new THREE.Vector3(),_kw=new THREE.Vector3(),_kq4=new THREE.Quaternion(),_kq5=new THREE.Quaternion(),_keu=new THREE.Euler();
/* a place on the body, in the ground floor's own coordinates */
function bodyPoint(local,out){out.copy(local);body.localToWorld(out);out.y-=FY[0];return out;}
/* bring a hand (-1 left, 1 right) to a point of the ground floor */
function reach(side,x,y,z,w){
  _kh.set(x,y+FY[0],z);body.worldToLocal(_kh);
  (side<0?pose.handL:pose.handR).lerp(_kh,w);
  if(side<0)pose.stL*=1-w;else pose.stR*=1-w;
}
/* an object on its way between its place and the hands (s: 0 at the place, 1 held); the hands take its sides */
function carryProp(obj,rest,holdLocal,s,width){
  bodyPoint(holdLocal,_kw);
  obj.position.copy(rest).lerp(_kw,s);
  obj.position.y+=Math.sin(s*Math.PI)*.08;
  _keu.set(0,residentRotY,0);_kq4.setFromEuler(_keu);_kq5.identity();
  obj.quaternion.copy(_kq5).slerp(_kq4,s);
}
function handsOn(obj,w,width){
  var c=Math.cos(residentRotY),n=Math.sin(residentRotY),a=width||.15,p=obj.position;
  reach(-1,p.x-c*a,p.y+.04,p.z+n*a,w);reach(1,p.x+c*a,p.y+.04,p.z-n*a,w);
}
function span(t,a,b){return smoothstep(a,b,t);}
function arcTo(obj,a,b,u,h){obj.position.copy(a).lerp(b,u);obj.position.y+=Math.sin(u*Math.PI)*h;}
/* walk a short way while busy (feet step, body faces 'face') */
function shuffle(x,z,dt){
  var dx=x-residentPos.x,dz=z-residentPos.z,d=Math.hypot(dx,dz);
  if(d<.012){state.gaitUse=false;state.walkSpeed=0;return true;}
  var step=Math.min(d,.5*dt);
  residentPos.x+=dx/d*step;residentPos.z+=dz/d*step;
  state.gaitUse=true;state.walkSpeed=.4;state.walkTurnGap=0;state.strideA=.09;
  state.walkPhase+=step*Math.PI/.18;
  return false;
}
function faceNow(rot){if(!state.spot.own){var o={own:true},k;for(k in state.spot)if(k!=='own')o[k]=state.spot[k];state.spot=o;}state.spot.rotY=rot;}
function newRecipe(){KIT.recipe=Math.floor(Math.random()*RECIPES.length);}
/* things that must already be there when an action is started straight away */
function kitSetUp(id){
  KIT.hold=null;KIT.after=null;KIT.pending=null;KIT.plateAt=null;KIT.stage=null;KIT.ct=0;KIT.food=1;KIT.door=0;
  if(id==='cook'){KIT.stage='prep';}
  else if(id==='eat'){KIT.plateAt='table';}
  else if(id==='clear'){KIT.plateAt='table';KIT.food=.5;}
  else if(id==='wash'){KIT.plateAt='held';KIT.hold='plate';KIT.food=0;}
}
function kitArrive(id){
  if(!ACTIONS[id]||spotFloor(SPOTS[ACTIONS[id].spot])!==0)return;
  KIT.bites=0;KIT.said=false;KIT.ate=false;
  if(id==='eat'&&KIT.food<1)KIT.bites=Math.round((1-KIT.food)*7); /* a meal taken up again goes on where it was left */
  if(id==='wash'){
    KIT.atSink=KIT.plateAt==='sink'&&KIT.hold!=='plate';
    if(KIT.atSink){KIT.hold='plate';KIT.plateAt='held';}
  }
  if(id==='fridge'){newRecipe();KIT.took=null;addLog(RECIPES[KIT.recipe].name+'の材料を出します');}
  else if(id==='cook'){
    if(!KIT.stage){KIT.stage='prep';KIT.ct=0;}
    if(KIT.hold!=='basket')KIT.ct=Math.max(KIT.ct,1.5);
    addLog(RECIPES[KIT.recipe].name+'を作っています');
  }else if(id==='eat'){
    if(KIT.hold!=='plate'){KIT.plateAt='table';}
    addLog(RECIPES[KIT.recipe].name+'を食べています');
  }
}
/* a task came in with the plate in the hands at the table: it goes back down (from = how far up it was) */
function putPlateBack(dt,from){
  if(KIT.back===null||KIT.back===undefined){KIT.back=0;KIT.backFrom=from;}
  if(task.phase!=='alert')KIT.back=Math.min(1,KIT.back+dt*handClock());
  var s=KIT.backFrom*(1-easeInOut(KIT.back));
  carryProp(plate,PLATE_TABLE,HOLD_AT,s);handsOn(plate,1-span(KIT.back,.85,1));
  if(KIT.back>=1){KIT.hold=null;KIT.plateAt='table';KIT.back=null;}
}
/* once per frame, after the body has been posed and before the arms are aimed */
function updateKitchen(dt){
  var on=state.phase==='action'?state.action:null,t=state.actionT,R=RECIPES[KIT.recipe],i,u,w;
  var doorWant=0,water=0,fire=false,stirring=false,knifeHeld=false,spoonAt=null;
  var basketShown=KIT.hold==='basket'||KIT.stage==='prep'||KIT.stage==='pot';
  if(on==='fridge'&&resFloor===0){
    if(task.on){
      /* nothing more is taken out: straight back and shut the door */
      if(KIT.hold==='basket'&&t<5.4){
        KIT.took=0;for(i=0;i<3;i++)if(t>=2.7+i*.9+.35)KIT.took=i+1;
        t=state.actionT=5.4;
      }
      if(t>=7.8)state.dur=t;
    }
    doorWant=easeInOut(span(t,1.0,1.8))*(1-easeInOut(span(t,6.2,7.0)));
    var a=doorWant*105*Math.PI/180,hx=-3.95+.71*Math.sin(a)+.1*Math.cos(a),hz=-3.18+.71*Math.cos(a)-.1*Math.sin(a);
    if(t<1.8){faceNow(-2.89);reach(1,hx,1.1,hz,span(t,0,.9));}
    else if(t<2.6){faceNow(-Math.PI/2);shuffle(-3.58,-2.78,dt);}
    else if(t<5.4){
      faceNow(-Math.PI/2);state.gaitUse=false;state.walkSpeed=0;KIT.hold='basket';KIT.stage=null;basketShown=true;
    }else if(t<6.2){faceNow(-2.89);shuffle(-3.56,-2.10,dt);}
    else if(t<7.0){faceNow(-2.89);state.gaitUse=false;reach(1,hx,1.1,hz,1-span(t,6.8,7.0));}
    else state.gaitUse=false;
    if(t>=9)state.dur=t;
  }else if(on==='cook'){
    var zAt=KIT.ct<10?.65:KIT.ct<22?1.35:1.6;
    /* half-made food: walk to where the work stopped before going on */
    var there=shuffle(-3.06,zAt,dt);
    if(there&&KIT.ct<26&&task.phase!=='alert')KIT.ct=Math.min(26,KIT.ct+dt*handClock());
    var c=KIT.ct;
    if(c<1.5){
      carryProp(basket,BASKET_COUNTER,HOLD_AT,1-easeInOut(c/1.5));handsOn(basket,1-span(c,1.2,1.5));
    }else if(KIT.hold==='basket'){KIT.hold=null;}
    if(c>=1.5&&c<4){u=(c-1.5)/2.5*3;i=Math.min(2,Math.floor(u));var p=ingr[R.use[i]].position;reach(1,p.x,p.y+.08,p.z,.9);}
    if(c>=4&&c<10){
      knifeHeld=true;knife.position.set(-2.62,.72+Math.abs(Math.sin(c*9))*.09,.6+Math.sin(c*1.3)*.07);
      reach(1,knife.position.x-.04,knife.position.y+.02,knife.position.z-.02,span(c,4,4.4)*(1-span(c,9.6,10)));
      reach(-1,-2.6,.73,.8,.8);
    }
    KIT.stage=c<11.5?'prep':c<23?'pot':c<26?'dish':KIT.stage;
    if(c>=13&&c<22){
      fire=true;stirring=true;
      var sa=c*5,sx=-2.45+Math.cos(sa)*.07,sz=1.35+Math.sin(sa)*.07;
      ladle.position.set(sx,.82,sz);ladle.rotation.set(Math.sin(sa)*.25,0,-Math.cos(sa)*.25);
      reach(1,sx-.04,.98,sz,span(c,13,13.4)*(1-span(c,21.6,22)));
    }
    if(c>=23&&c<25){KIT.plateAt='counter';KIT.food=span(c,23,24.6);reach(1,-2.42,.86+Math.sin(c*6)*.03,1.82,.9);}
    if(c>=25){
      KIT.plateAt='held';KIT.food=1;KIT.hold='plate';KIT.stage=null;
      carryProp(plate,PLATE_STACK,HOLD_AT,easeInOut(clamp(c-25,0,1)));handsOn(plate,span(c,25,25.4));
      if(c>=26){state.dur=t;KIT.ct=0;addLog(R.name+'ができました');}
    }
  }else if(on==='eat'){
    if(task.on&&KIT.hold==='plate'&&t>=1.2)putPlateBack(dt,easeInOut(span(t,16.2,17.6)));
    else if(KIT.hold==='plate'&&t<1.2){carryProp(plate,PLATE_TABLE,HOLD_AT,1-easeInOut(t/1.2));handsOn(plate,1-span(t,1.0,1.2));}
    else if(t<15.8){
      if(KIT.hold==='plate'){KIT.hold=null;KIT.plateAt='table';}
      var bt=(t-1.6)/2.0;
      if(bt>=0&&bt<7){
        var k=Math.floor(bt),f=bt-k;
        w=smoothstep(.15,.5,f)*(1-smoothstep(.7,1,f));
        if(f>.55&&KIT.bites===k){KIT.bites++;KIT.food=Math.max(0,1-KIT.bites/7);}
        bodyPoint(MUG_HAND1,_kw);
        var px=lerp(PLATE_TABLE.x-.05,_kw.x,w),py=lerp(PLATE_TABLE.y+.12,_kw.y,w),pz=lerp(PLATE_TABLE.z,_kw.z,w);
        reach(1,px,py,pz,1);
        spoonAt=[px,py+.02,pz];
      }
    }else if(!task.on){
      if(!KIT.said){KIT.said=true;KIT.mealAt=state.clock;KIT.food=0;addLog('ごちそうさまでした');actionText.textContent='ごちそうさまでした。';}
      KIT.hold='plate';KIT.plateAt='held';
      carryProp(plate,PLATE_TABLE,HOLD_AT,easeInOut(span(t,16.2,17.6)));handsOn(plate,span(t,15.8,16.2));
      if(t>=18)state.dur=t;
    }
  }else if(on==='clear'){
    if(t<1){shuffle(.56,1.22,dt);}
    else if(task.on){
      state.gaitUse=false;state.walkSpeed=0;
      if(KIT.hold==='plate')putPlateBack(dt,easeInOut(span(t,1.4,2.4)));
    }else{
      state.gaitUse=false;state.walkSpeed=0;
      KIT.hold='plate';KIT.plateAt='held';
      carryProp(plate,PLATE_TABLE,HOLD_AT,easeInOut(span(t,1.4,2.4)));handsOn(plate,span(t,1,1.4));
      if(t>=2.6)state.dur=t;
    }
  }else if(on==='setdown'){
    var sinkSide=ACTIONS.setdown.spot==='sink',rest=sinkSide?PLATE_SINK:PLATE_TABLE,lead=sinkSide?0:1;
    if(KIT.hold==='plate'){
      if(t<lead){shuffle(.56,1.22,dt);carryProp(plate,rest,HOLD_AT,1);handsOn(plate,1);}
      else{
        state.gaitUse=false;state.walkSpeed=0;
        u=clamp(t-lead,0,1);
        carryProp(plate,rest,HOLD_AT,1-easeInOut(u));handsOn(plate,1-span(u,.85,1));
        if(u>=1){KIT.hold=null;KIT.plateAt=sinkSide?'sink':'table';state.dur=t;}
      }
    }else state.dur=t;
  }else if(on==='wash'){
    if(task.on&&t>=1.2&&t<7.5)t=state.actionT=7.5; /* no washing now: water off, plate to the rack */
    if(t<9){
      KIT.hold='plate';KIT.plateAt='held';
      var down=KIT.atSink?1:easeInOut(span(t,0,1.2)),away=easeInOut(span(t,7.5,9));
      if(t<7.5){
        carryProp(plate,PLATE_SINK,HOLD_AT,1-down);
        var sc=t>1.2?Math.sin(t*7)*.05:0;
        handsOn(plate,1);if(t>1.2){reach(1,plate.position.x+sc,.74,plate.position.z-.08+Math.cos(t*7)*.05,.8);KIT.food=Math.max(0,KIT.food-dt);}
        water=span(t,1.0,1.5);
      }else{
        arcTo(plate,PLATE_SINK,PLATE_RACK,away,.14);plate.quaternion.identity();plate.rotation.z=-away*1.35;
        handsOn(plate,1-span(t,8.8,9));
        water=1-span(t,7.5,8);
      }
    }else{
      if(KIT.hold==='plate'){KIT.hold=null;KIT.plateAt='rack';KIT.food=0;}
      if(t>=10){state.dur=t;}
    }
  }
  /* what is carried while walking about */
  if(on!=='fridge'&&on!=='cook'&&on!=='eat'&&on!=='wash'&&on!=='clear'&&on!=='setdown'){
    if(KIT.hold==='basket'){carryProp(basket,BASKET_COUNTER,HOLD_AT,1);handsOn(basket,1);}
    else if(KIT.hold==='plate'){carryProp(plate,PLATE_STACK,HOLD_AT,1);handsOn(plate,1);}
  }
  /* basket in the left hand at the fridge, then in both hands */
  if(on==='fridge'&&KIT.hold==='basket'){
    var two=easeInOut(span(t,7.0,7.8));
    _kh.copy(BASKET_LEFT).lerp(HOLD_AT,two);
    carryProp(basket,BASKET_COUNTER,_kh,1);
    reach(-1,basket.position.x-Math.cos(residentRotY)*.15*two,basket.position.y+.08,basket.position.z+Math.sin(residentRotY)*.15*two,1);
    if(two>0)reach(1,basket.position.x+Math.cos(residentRotY)*.15,basket.position.y+.06,basket.position.z-Math.sin(residentRotY)*.15,two);
  }
  basketShown=basketShown||KIT.hold==='basket';
  if(on!=='cook'&&KIT.hold!=='basket'&&basketShown){basket.position.copy(BASKET_COUNTER);basket.quaternion.identity();}
  if(on==='cook'&&KIT.ct>=1.5){basket.position.copy(BASKET_COUNTER);basket.quaternion.identity();}
  basket.visible=basketShown;
  /* ingredients: in the fridge, the basket, on the board, then in pieces */
  var chopN=0;
  ['carrot','tomato','onion','egg','rice','milk','flour'].forEach(function(k){ingr[k].visible=false;});
  if(basketShown){
    for(i=0;i<3;i++){
      var it=ingr[R.use[i]],ix=(i-1)*.08;
      var inB=kv(basket.position.x+ix*.6,basket.position.y+.05,basket.position.z+(i-1)*.04),onB=kv(BOARD.x+(i-1)*.05,BOARD.y,BOARD.z+(i-1)*.1);
      it.position.copy(inB);it.visible=!(task.on&&KIT.took!==null&&i>=KIT.took&&KIT.hold==='basket');it.scale.setScalar(1);
      if(on==='fridge'){
        var st0=2.7+i*.9,m=clamp((t-st0)/.35,0,1),shelf=kv(-4.45,.63+.4*i,-2.78+(i-1)*.12);
        if(t<st0){it.visible=false;reach(1,shelf.x+.1,shelf.y+.08,shelf.z,i===0||t>st0-.55?span(t,st0-.55,st0):0);}
        else if(m<1){arcTo(it,shelf,inB,m,.12);reach(1,it.position.x,it.position.y+.05,it.position.z,1);}
      }else if(KIT.hold!=='basket'){
        var cc=KIT.stage==='pot'||KIT.stage==='dish'?99:KIT.ct,s0=1.5+i*.8,mm=clamp((cc-s0)/.8,0,1);
        if(mm>0)arcTo(it,inB,onB,mm,.16);
        if(cc>=4){it.scale.setScalar(Math.max(.2,1-span(cc,4+i*1.6,6+i*1.6)));it.visible=cc<6+i*1.6;}
      }
    }
  }
  var cut=KIT.stage==='prep'?KIT.ct:KIT.stage==='pot'?Math.max(KIT.ct,11.5):0;
  for(i=0;i<chopped.length;i++){
    var ch=chopped[i],born=4.6+i*.42,into=clamp((cut-11.5-i*.08)/.5,0,1);
    ch.visible=cut>born&&into<1;
    if(!ch.visible)continue;
    ch.material=foodMats[R.use[Math.min(2,Math.floor(i/4))]];
    var bx=-2.5+((i*7)%5-2)*.035,bz=.55+((i*3)%7)*.033;
    ch.position.set(lerp(bx,-2.45+((i%4)-1.5)*.04,into),.68+Math.sin(into*Math.PI)*.25+into*.04,lerp(bz,1.35+((i%3)-1)*.05,into));
    ch.rotation.y=i*1.3;
  }
  potFill.visible=KIT.stage==='pot'&&KIT.ct>=12;
  if(!knifeHeld){knife.position.set(-2.55,.672,.9);}
  if(!stirring){ladle.position.set(-2.18,.73,1.55);ladle.rotation.set(0,0,1.45);}
  flame.visible=fire;
  var el=state.clock;
  bubbles.forEach(function(b,i){
    var ph=(el*1.7+i/6)%1;b.visible=fire;
    b.position.set(Math.cos(i*2.4)*.09,.095+ph*.012,Math.sin(i*2.4)*.09);b.scale.setScalar(.4+ph);
  });
  potSteam.forEach(function(s,i){
    var ph=(el*.5+i/6)%1;s.visible=fire;
    s.position.set(-2.45+Math.sin(el*2+i*1.9)*.06*ph,.85+ph*.55,1.35+Math.cos(el*1.6+i*2.3)*.06*ph);
    s.scale.setScalar((.5+ph*1.4)*smoothstep(0,.2,ph)*(1-smoothstep(.6,1,ph))+.001);
  });
  /* the plate and its food */
  if(KIT.plateAt===null||KIT.plateAt==='counter'){plate.position.copy(PLATE_STACK);plate.quaternion.identity();}
  else if(KIT.plateAt==='table'){plate.position.copy(PLATE_TABLE);plate.quaternion.identity();}
  else if(KIT.plateAt==='sink'){plate.position.copy(PLATE_SINK);plate.quaternion.identity();}
  else if(KIT.plateAt==='rack'){plate.position.copy(PLATE_RACK);plate.rotation.set(0,0,-1.35);}
  plate.visible=KIT.plateAt!==null;
  Object.keys(dishes).forEach(function(k){
    dishes[k].visible=k===R.food&&KIT.food>.02&&KIT.plateAt!=='rack';
    var s=.35+.65*clamp(KIT.food,0,1);dishes[k].scale.set(s,s,s);
  });
  spoon.visible=KIT.plateAt==='table';
  if(spoonAt){spoon.position.set(spoonAt[0],spoonAt[1],spoonAt[2]);spoon.rotation.set(0,residentRotY,0);}
  else{spoon.position.set(.76,.748,1.42);spoon.rotation.set(0,Math.PI/2,0);}
  waterStream.visible=water>.05;waterStream.scale.set(water,1,water);
  suds.forEach(function(s,i){
    var live=water>.5&&t>2;s.visible=live;
    if(live){var ph=(t*.8+i/6)%1;s.position.set(-4.45+Math.cos(i*1.9)*.13,.69+ph*.07,-.2+Math.sin(i*1.9)*.15);s.scale.setScalar(.4+Math.sin(ph*Math.PI)*.8);}
  });
  if(state.phase!=='action'||on!=='fridge')doorWant=0;
  KIT.door+=clamp(doorWant-KIT.door,-dt*2.5,dt*2.5);
  if(on==='fridge')KIT.door=doorWant;
  fridgeDoor.rotation.y=KIT.door*105*Math.PI/180;
  fridgeLamp.visible=KIT.door>.05;
  fridgeLight.intensity=floorShown(0)?KIT.door*.8:0;
}

/* ---------- robot cleaner: one unit, carried from floor to floor ---------- */
var RB={floor:0,mode:'dock',x:DOCK.x,z:DOCK.z,rot:0,job:0,path:null,pi:0,aim:-1,aimT:0,runT:0,beep:0,block:0};
var roomba=new THREE.Group();floorG[0].add(roomba);roomba.position.set(DOCK.x,.08,DOCK.z);
var rbLight=new THREE.MeshBasicMaterial({color:0x4fbf6b});
var rbHandle=new THREE.Group();
(function(){
  cyl(roomba,.19,.19,.075,0,.05,0,mat(0x3a3f4a,.45,.3),{segments:36});
  cyl(roomba,.165,.175,.02,0,.095,0,mat(0xd9dde2,.35,.4),{segments:36});
  addMesh(roomba,new THREE.TorusGeometry(.188,.012,8,40),mat(0x23262e,.7),0,.035,0,{rotation:[Math.PI/2,0,0]});
  cyl(roomba,.045,.045,.018,0,.112,0,mat(0xbfc5cc,.3,.6),{segments:20});
  sph(roomba,.016,0,.11,.11,rbLight,{cast:false});
  cyl(roomba,.035,.035,.03,.13,.015,.09,P.black);cyl(roomba,.035,.035,.03,-.13,.015,.09,P.black);
  rbHandle.position.set(0,.1,-.09);roomba.add(rbHandle);
  addMesh(rbHandle,new THREE.TorusGeometry(.085,.012,8,24,Math.PI),mat(0x23262e,.6),0,0,0);
  [0,1,2].forEach(function(f){
    var g=floorG[f];
    box(g,.46,.018,.46,DOCK.x,.069,DOCK.z,mat(0x54596a,.7),{rounded:true,radius:.008});
    box(g,.34,.1,.06,DOCK.x,.11,DOCK.z+.25,mat(0x3a3f4a,.6),{rounded:true,radius:.02});
    sph(g,.012,DOCK.x,.13,DOCK.z+.218,rbLight,{cast:false});
  });
})();
var beepNote=textSprite('♪','rgba(79,191,107,.95)',.3);
/* dust: a few specks on every floor, coming back slowly after they were taken */
var DUST_N=14,dust=[0,1,2].map(function(f){
  var geo=new THREE.CircleGeometry(.05,9),m=new THREE.InstancedMesh(geo,mat(0x8d8276,1),DUST_N),list=[];
  geo.rotateX(-Math.PI/2);m.receiveShadow=true;m.frustumCulled=false;floorG[f].add(m);
  function tour(l){
    var left=l.slice(),x=DOCK.x,z=2.2,sum=0;
    while(left.length){
      var bi=0,bd=1e9;
      left.forEach(function(q,i){var d=Math.hypot(q.x-x,q.z-z);if(d<bd){bd=d;bi=i;}});
      var n=left.splice(bi,1)[0];sum+=bd;x=n.x;z=n.z;
    }
    return sum;
  }
  onFloor(f,function(){
    var pool=[];
    for(var tries=0;pool.length<70&&tries<2000;tries++){
      var x=rand(-4.3,4.4),z=rand(-3.0,3.0);
      if(!isFree(x,z,.3)||Math.hypot(x-DOCK.x,z-DOCK.z)<.8||atStair(x,z))continue;
      var cell=nearestFreeCell(x,z);
      if(!FL[f].seen[cell[1]*GRID.nx+cell[0]])continue;
      var path=findPath([DOCK.x,2.2],[x,z],.27),end=path[path.length-1];
      if(!end||Math.hypot(end[0]-x,end[1]-z)>.1)continue;
      var w=SPOTS['watch'+f].approach;
      if(Math.hypot(x-w[0],z-w[1])<.75)continue;
      pool.push({x:x,z:z,s:1,taken:false,skip:false,k:rand(.7,1.25),a:rand(0,6)});
    }
    var best=1e9;
    for(var round=0;round<250;round++){
      var order=pool.slice().sort(function(){return Math.random()-.5;}),set=[];
      order.forEach(function(q){if(set.length<DUST_N&&!set.some(function(o){return Math.hypot(o.x-q.x,o.z-q.z)<.4;}))set.push(q);});
      var len=tour(set)+(DUST_N-set.length)*100;
      if(len<best){best=len;list=set;}
    }
  });
  return{mesh:m,list:list};
});
var _dm4=new THREE.Matrix4(),_dq=new THREE.Quaternion(),_dp=new THREE.Vector3(),_ds=new THREE.Vector3(),_dup=new THREE.Vector3(0,1,0);
function drawDust(f){
  var d=dust[f],y=f===1?.062:.068;
  d.list.forEach(function(q,i){
    var s=Math.max(.0001,q.s*q.k);
    _dp.set(q.x,y+rugOn(f,q.x,q.z),q.z);_dq.setFromAxisAngle(_dup,q.a);_ds.set(s,1,s*.7);
    d.mesh.setMatrixAt(i,_dm4.compose(_dp,_dq,_ds));
  });
  d.mesh.count=d.list.length;d.mesh.instanceMatrix.needsUpdate=true;
}
function rugOn(f,x,z){return onFloor(f,function(){return rugLift(x,z);});}
function dirtLevel(f){var l=dust[f].list,s=0;l.forEach(function(q){s+=q.s;});return l.length?s/l.length:0;}
/* the next floor that needs cleaning, starting with the one the cleaner is on */
function dustyFloor(){
  for(var k=0;k<3;k++){var f=(RB.floor+k)%3;if(dirtLevel(f)>.5)return{f:f};}
  return null;
}
function setRobotSpot(f){ACTIONS.cleanPlace.spot=ACTIONS.cleanPick.spot='robot'+f;}
function resolveClean(){
  if(KIT.hold==='robot'){setRobotSpot(RB.job);return'cleanPlace';}
  if(RB.mode==='run'||RB.mode==='return'){ACTIONS.cleanWatch.spot='watch'+RB.floor;return'cleanWatch';}
  var d=dustyFloor();
  if(!d){
    if(manualMode==='clean'){ACTIONS.cleanWatch.spot='watch'+RB.floor;return'cleanWatch';}
    RB.job=RB.floor;setRobotSpot(RB.floor);return'cleanPlace';
  }
  RB.job=d.f;setRobotSpot(RB.floor);
  return d.f===RB.floor?'cleanPlace':'cleanPick';
}
function robotToDock(f){
  RB.floor=f;RB.mode='dock';RB.x=DOCK.x;RB.z=DOCK.z;RB.rot=Math.PI;RB.path=null;
}
function robotSetUp(id){
  if(id==='cleanPlace'){KIT.hold='robot';RB.mode='held';RB.job=RB.floor;}
  else robotToDock(RB.floor);
}
function startRun(here){
  RB.mode='run';RB.runT=0;RB.again=0;RB.path=here?null:[[DOCK.x,2.2]];RB.pi=0;RB.aim=-1;RB.beep=1.6;
  dust[RB.floor].list.forEach(function(q){q.skip=false;q.taken=false;});
  addLog('ルンバが'+(RB.floor+1)+'階の掃除を始めました');
}
function robotBlocked(x,z){
  var near=function(px,pz){var d=Math.hypot(x-px,z-pz);return d<.55&&d<Math.hypot(RB.x-px,RB.z-pz)-1e-5;};
  if(resFloor===RB.floor&&state.phase!=='stairs'&&near(residentPos.x,residentPos.z))return true;
  if(dogState.floor===RB.floor&&dogState.wy===null&&near(dogState.x,dogState.z))return true;
  return catNear(x,z);
}
function catNear(x,z){
  var c=catState;
  if(c.floor!==RB.floor||c.wy!==null||c.y>.1)return false;
  var d=Math.hypot(x-c.x,z-c.z);return d<.55&&d<Math.hypot(RB.x-c.x,RB.z-c.z)-1e-5;
}
/* Jolly is coming this way: roll aside */
function robotAside(dt){
  if(resFloor!==RB.floor||state.phase!=='walk'||!state.path)return false;
  var pts=walkPoly(1.6);
  if(!pts.length||polyDist(RB.x,RB.z,pts)>.7||Math.hypot(RB.x-residentPos.x,RB.z-residentPos.z)>1.6)return false;
  var best=null,bd=polyDist(RB.x,RB.z,pts);
  for(var i=0;i<12;i++){
    var a=i*Math.PI/6,x=RB.x+Math.sin(a)*.25,z=RB.z+Math.cos(a)*.25,d=polyDist(x,z,pts);
    if(d>bd&&isFree(x,z,.27)){bd=d;best=a;}
  }
  if(best===null)return true;
  var x2=RB.x+Math.sin(best)*.32*dt,z2=RB.z+Math.cos(best)*.32*dt;
  if(!robotBlocked(x2,z2)){RB.x=x2;RB.z=z2;RB.rot=best;RB.path=null;RB.aim=-1;}
  return true;
}
/* a way round whoever is standing: their spots are closed on a copy of the grid */
function detourPath(me,f,to){
  var who=[],boxes=[];
  if(resFloor===f&&state.phase!=='stairs')who.push(residentPos);
  if(me!==dogState&&dogState.floor===f&&dogState.wy===null)who.push(dogState);
  if(me!==catState&&catState.floor===f&&catState.wy===null&&catState.y<=.1)who.push(catState);
  var saved=gridBlockedDog;
  gridBlockedDog=saved.map(function(row,j){return row.map(function(v,i){
    var c=cellCenter(i,j);
    return v||who.some(function(p){return Math.hypot(c[0]-p.x,c[1]-p.z)<.56;});
  });});
  who.forEach(function(p){if(Math.hypot(me.x-p.x,me.z-p.z)>.57){var b=[p.x-.28,p.z-.28,p.x+.28,p.z+.28];boxes.push(b);COLLIDERS.push(b);}});
  var from=[me.x,me.z],first=[];
  who.forEach(function(p){
    var d=Math.hypot(from[0]-p.x,from[1]-p.z);
    if(d>.57||d<1e-3)return;
    var x=p.x+(from[0]-p.x)/d*.62,z=p.z+(from[1]-p.z)/d*.62;
    if(isFree(x,z,.27)){from=[x,z];first=[from];}
  });
  var path=first.concat(findPath(from,to,.27));
  boxes.forEach(function(b){COLLIDERS.splice(COLLIDERS.indexOf(b),1);});
  gridBlockedDog=saved;
  return path;
}
/* one step along its path; true once at the end */
function robotFollow(dt){
  while(RB.pi<RB.path.length&&Math.hypot(RB.path[RB.pi][0]-RB.x,RB.path[RB.pi][1]-RB.z)<.05)RB.pi++;
  if(RB.pi>=RB.path.length)return true;
  var w=RB.path[RB.pi],dx=w[0]-RB.x,dz=w[1]-RB.z,d=Math.hypot(dx,dz),gap=angleDiff(RB.rot,Math.atan2(dx,dz));
  RB.rot+=clamp(gap,-3*dt,3*dt); /* corners: stop and turn */
  if(Math.abs(gap)<.35){ /* only real corners are turned on the spot */
    var step=Math.min(d,.32*dt),x=RB.x+dx/d*step,z=RB.z+dz/d*step;
    if(!robotBlocked(x,z)){RB.x=x;RB.z=z;RB.block=0;}
    else{
      var n=Math.floor(RB.block/1.5);
      RB.block+=dt;
      if(Math.floor(RB.block/1.5)>n){RB.path=detourPath(RB,RB.floor,RB.path[RB.path.length-1]);RB.pi=0;}
    }
  }
  return false;
}
function updateRoomba(dt){
  var prev=curF;
  RB.beep=Math.max(0,RB.beep-dt);
  dust.forEach(function(d,f){
    d.list.forEach(function(q){
      if(q.taken){q.s=Math.max(0,q.s-dt/.4);if(q.s===0)q.taken=false;}
      else if(!(RB.floor===f&&(RB.mode==='run'||RB.mode==='return')))q.s=Math.min(1,q.s+dt/150);
    });
    drawDust(f);
  });
  if(RB.mode==='run'||RB.mode==='return'){
    useFloor(RB.floor);
    RB.runT+=dt;
    var list=dust[RB.floor].list;
    list.forEach(function(q){if(q.s>0&&Math.hypot(q.x-RB.x,q.z-RB.z)<.22)q.taken=true;});
    if(!robotAside(dt)){
      if(RB.mode==='run'){
        var leaving=RB.path&&RB.aim<0&&RB.pi<RB.path.length;
        if(!leaving){
          if(RB.aim>=0&&(list[RB.aim].s<=0||list[RB.aim].taken)){RB.aim=-1;RB.path=null;}
          if(RB.aim<0||!RB.path){
            var best=-1,bd=1e9;
            list.forEach(function(q,i){var d=Math.hypot(q.x-RB.x,q.z-RB.z);if(!q.skip&&!q.taken&&q.s>.02&&d<bd){bd=d;best=i;}});
            /* one more look for those it had to leave */
            if(best<0&&RB.again<3&&RB.runT<130&&list.some(function(q){return q.skip&&q.s>.02;})){RB.again++;list.forEach(function(q){q.skip=false;});}
            else if(best<0||RB.runT>150){RB.mode='return';RB.path=findPath([RB.x,RB.z],[DOCK.x,2.2],.27).concat([[DOCK.x,DOCK.z]]);RB.pi=0;}
            else{RB.aim=best;RB.aimT=0;RB.path=findPath([RB.x,RB.z],[list[best].x,list[best].z],.27);RB.pi=0;}
          }
        }
        if(RB.mode==='run'){
          if(!RB.block)RB.aimT+=dt;else RB.aimT+=dt*.3;
          var done=RB.path?robotFollow(dt):false;
          if(RB.aim>=0&&RB.block>8){list[RB.aim].skip=true;RB.aim=-1;RB.path=null;RB.block=0;}
          if(RB.aim>=0&&(RB.aimT>24||(done&&!list[RB.aim].taken&&list[RB.aim].s>0))){list[RB.aim].skip=true;RB.aim=-1;RB.path=null;}
        }
      }else{
        if(!RB.path){RB.path=findPath([RB.x,RB.z],[DOCK.x,2.2],.27).concat([[DOCK.x,DOCK.z]]);RB.pi=0;}
        if(robotFollow(dt)){addLog('ルンバが'+(RB.floor+1)+'階の掃除を終えました');robotToDock(RB.floor);}
      }
    }
  }
  useFloor(prev);
  if(RB.mode!=='held'){
    if(roomba.parent!==floorG[RB.floor])floorG[RB.floor].add(roomba);
    roomba.position.set(RB.x,.07+(RB.mode==='dock'?.008:rugOn(RB.floor,RB.x,RB.z)),RB.z);
    roomba.rotation.set(0,RB.rot,0);
  }
  rbHandle.rotation.x=RB.mode==='held'?0:-1.45;
  rbLight.color.setHex(RB.mode==='run'?0x6fd3ff:RB.mode==='return'?0xffc04d:0x4fbf6b);
  beepNote.visible=RB.beep>0&&floorShown(RB.floor);
  beepNote.material.opacity=Math.min(1,RB.beep);
  beepNote.position.set(RB.x,FY[RB.floor]+.45+(1.6-RB.beep)*.35,RB.z);
}
var RB_HOLD=new THREE.Vector3(0,-.02,.40),_rbRest=new THREE.Vector3();
/* the cleaner held in front of the body (s: 0 on the floor, 1 held), both hands at its sides */
function holdRoomba(s,hands,rx,rz){
  /* carried up or down the stair it belongs to the lower floor, so it is drawn as long as Jolly is */
  var pf=state.phase==='stairs'&&state.stair&&state.stair.on?state.stair.lower:resFloor;
  if(roomba.parent!==floorG[pf])floorG[pf].add(roomba);
  roomba.position.copy(RB_HOLD);body.localToWorld(roomba.position);roomba.position.y-=FY[pf]+.05;
  _rbRest.set(rx===undefined?DOCK.x:rx,.078,rz===undefined?DOCK.z:rz);
  roomba.position.lerp(_rbRest,1-s);
  roomba.position.y+=Math.sin(s*Math.PI)*.08;
  roomba.rotation.set(0,residentRotY*s,0);
  var c=Math.cos(residentRotY),n=Math.sin(residentRotY),p=roomba.position;
  [-1,1].forEach(function(side){
    _kh.set(p.x+side*c*.17,p.y+.09+FY[resFloor],p.z-side*n*.17);body.worldToLocal(_kh);
    (side<0?pose.handL:pose.handR).lerp(_kh,hands);
    if(side<0)pose.stL*=1-hands;else pose.stR*=1-hands;
  });
}
/* a hand to a point beside Jolly, in the coordinates of Jolly's floor */
function touch(side,x,y,z,w){
  _kh.set(x,y+FY[resFloor],z);body.worldToLocal(_kh);
  (side<0?pose.handL:pose.handR).lerp(_kh,w);
  if(side<0)pose.stL*=1-w;else pose.stR*=1-w;
}
/* a free bit of floor .45 ahead of Jolly (turning as needed), clear of the stair */
function dropPoint(){
  var turns=[0,.6,-.6,1.2,-1.2,1.8,-1.8,2.4,-2.4,Math.PI];
  for(var r=.45;r<=.75;r+=.15)for(var i=0;i<turns.length;i++){
    var a=residentRotY+turns[i],x=residentPos.x+Math.sin(a)*r,z=residentPos.z+Math.cos(a)*r;
    if(isFree(x,z,.2)&&!atStair(x,z))return{x:x,z:z,a:a};
  }
  return{x:residentPos.x+Math.sin(residentRotY)*.45,z:residentPos.z+Math.cos(residentRotY)*.45,a:residentRotY};
}
function updateRoombaHands(dt){
  var on=state.phase==='action'?state.action:null,t=state.actionT;
  if(on==='cleanPlace'){
    if(KIT.hold==='robot'){
      var s=1-easeInOut(clamp(t/1.6,0,1));
      holdRoomba(s,1-smoothstep(1.4,1.6,t));
      if(t>=1.6){KIT.hold=null;robotToDock(resFloor);RB.pressed=false;}
    }else if(RB.mode==='dock'||RB.pressed){
      var w=smoothstep(1.8,2.8,t)*(1-smoothstep(3.2,4.0,t));
      touch(1,DOCK.x,.2-.04*smoothstep(2.8,3.0,t),DOCK.z,w);
      if(t>=3&&!RB.pressed){RB.pressed=true;if(RB.mode==='dock')startRun();}
      if(t>=(manualMode==='clean'?4.6:7)){state.dur=t;}
    }else if(t>=1){state.dur=t;} /* it is already out cleaning */
  }else if(on==='cleanPick'){
    if(RB.floor!==resFloor||RB.mode==='run'||RB.mode==='return'){state.dur=t;return;}
    if(t<1){touch(1,RB.x,.2,RB.z,smoothstep(0,.9,t));}
    else{
      if(KIT.hold!=='robot'){KIT.hold='robot';RB.mode='held';}
      var u=easeInOut(clamp((t-1)/1.5,0,1));
      holdRoomba(u,smoothstep(1,1.4,t));
      if(t>=5)state.dur=t;
    }
  }else if(on==='setbot'){
    if(KIT.hold!=='robot'){state.dur=t;return;}
    var spot=state.spot;
    if(!spot.drop){spot.drop=dropPoint();faceNow(spot.drop.a);spot=state.spot;}
    var d=spot.drop,low=easeInOut(clamp(t/.6,0,1));
    if(t<.6)holdRoomba(1-low,1,d.x,d.z);
    else{
      holdRoomba(0,0,d.x,d.z);
      touch(1,d.x,.2-.04*smoothstep(.75,.85,t),d.z,smoothstep(.6,.8,t));
    }
    if(t>=1){
      KIT.hold=null;task.botDue=false;
      RB.floor=resFloor;RB.x=d.x;RB.z=d.z;RB.rot=residentRotY;startRun(true);
      state.dur=t;
    }
  }else{
    RB.pressed=false;
    if(on==='cleanWatch'){
      if(resFloor===RB.floor)faceNow(Math.atan2(RB.x-residentPos.x,RB.z-residentPos.z));
      if(t>=8&&RB.mode==='dock'&&(manualMode!=='clean'||dustyFloor()))state.dur=t;
    }
    if(KIT.hold==='robot')holdRoomba(1,1);
  }
}

/* ---------- cat: grey tabby, the cat tower, and what the two pets get up to ---------- */
var TOWER={x:-4.1,z:2.5};
var towerBall=new THREE.Group();floorG[1].add(towerBall);towerBall.position.set(-3.92,1.2,2.95);
var toyBallSwing=0,toyBallT=0;
(function(){
  var g=floorG[1],felt=mat(0xd9c3a5,.98),rope=mat(0xbf9a62,1),dark=mat(0x3b2c22,1),cush=mat(0x93a37e,.98),i;
  box(g,.95,.08,.95,TOWER.x,.1,TOWER.z,felt,{rounded:true,radius:.03});
  [[-4.3,2.45,1.95],[-4.42,2.78,1.25]].forEach(function(p){
    cyl(g,.06,.06,p[2]-.17,p[0],(p[2]-.17)/2+.14,p[1],rope,{segments:16}); /* ends just under its step */
    for(i=0;i<Math.floor((p[2]-.14)/.09);i++)addMesh(g,new THREE.TorusGeometry(.061,.006,6,16),mat(0xa9844e,1),p[0],.19+i*.09,p[1],{rotation:[Math.PI/2,0,0],cast:false});
  });
  /* hut: its roof is the first step */
  box(g,.48,.44,.46,-3.85,.36,2.25,felt,{rounded:true,radius:.05});
  sph(g,.14,-3.61,.34,2.25,dark,{scale:[.14,1,1],cast:false});
  cyl(g,.27,.27,.05,-3.85,.595,2.25,cush,{segments:28});
  cyl(g,.27,.27,.06,-4.4,1.22,2.75,felt,{segments:28});cyl(g,.22,.22,.012,-4.4,1.252,2.75,cush,{segments:28,cast:false});
  cyl(g,.27,.27,.06,-4.1,1.91,2.45,felt,{segments:28});cyl(g,.22,.22,.015,-4.1,1.945,2.45,cush,{segments:28,cast:false});
  addMesh(g,new THREE.TorusGeometry(.24,.045,10,32),felt,-4.1,1.97,2.45,{rotation:[Math.PI/2,0,0]});
  cyl(towerBall,.004,.004,.26,0,-.13,0,dark,{segments:6,cast:false});
  sph(towerBall,.055,0,-.3,0,mat(0xd98a52,.9));
})();

var cat=new THREE.Group();scene.add(cat);
var catCore=new THREE.Group();cat.add(catCore);
var catHead=new THREE.Group(),catTail=[],catLegs=[],catEars=[],catEyes=[];
/* for sleeping: the trunk bends into a ring, the eyes become lines, the tail gets rounded joints */
var catTrunk=[],catLids=[],catKnots=[],catDome=null;
(function(){
  var fur=mat(0x8d8f94,.95),stripe=mat(0x5d5f66,.95),white=mat(0xf4f1ea,.95),pink=mat(0xd99aa0,.8),iris=mat(0xb9d44a,.3),pupil=mat(0x17130f,.3),i;
  sph(catCore,.092,0,.175,-.12,fur,{scale:[1,.98,1.1]});
  sph(catCore,.084,0,.185,.09,fur);
  cyl(catCore,.083,.087,.2,0,.178,-.015,fur,{rotation:[Math.PI/2,0,0],segments:20});
  sph(catCore,.062,0,.158,.125,white,{scale:[.95,1.05,.8]});
  [-.1,-.035,.03].forEach(function(z){addMesh(catCore,new THREE.TorusGeometry(.083,.011,6,20,Math.PI),stripe,0,.183,z,{cast:false});});
  /* everything on the trunk so far is rewritten in the core's own coordinates, so that it can be bent */
  catCore.children[2].geometry.dispose();catCore.children[2].geometry=new THREE.CylinderGeometry(.083,.087,.2,24,16);
  catCore.children.forEach(function(o){
    o.updateMatrix();o.geometry.applyMatrix4(o.matrix);o.position.set(0,0,0);o.rotation.set(0,0,0);o.scale.set(1,1,1);o.updateMatrix();
    catTrunk.push({geo:o.geometry,pos:o.geometry.attributes.position.array.slice(),nor:o.geometry.attributes.normal.array.slice()});
  });
  /* fills the middle of the ring so that the curled cat is one round heap */
  catDome=sph(catCore,.096,0,.19,0,fur,{scale:[1,.82,1]});catDome.visible=false;
  catHead.position.set(0,.268,.175);catCore.add(catHead);
  sph(catHead,.083,0,.012,0,fur,{scale:[1.05,.94,.95]});
  sph(catHead,.038,0,-.018,.06,white,{scale:[1.25,.85,.8]});
  sph(catHead,.009,0,-.003,.093,pink,{cast:false});
  [-1,1].forEach(function(s){
    var ear=new THREE.Group();ear.position.set(.048*s,.072,-.006);catHead.add(ear);
    addMesh(ear,new THREE.ConeGeometry(.034,.066,4),fur,0,.022,0,{rotation:[0,Math.PI/4,0]});
    addMesh(ear,new THREE.ConeGeometry(.019,.04,4),pink,0,.014,.015,{rotation:[0,Math.PI/4,0],cast:false});
    catEars.push(ear);
    var eye=new THREE.Group();eye.position.set(.031*s,.018,.07);catHead.add(eye);
    sph(eye,.017,0,0,0,iris,{cast:false});sph(eye,.009,0,0,.013,pupil,{cast:false,scale:[.55,1.3,.6]});
    catEyes.push(eye);
    var lid=addMesh(catHead,new THREE.TorusGeometry(.016,.0028,6,14,Math.PI*.8),pupil,.033*s,.026,.0775,{cast:false,rotation:[-.1,.36*s,Math.PI*1.1]});
    lid.visible=false;catLids.push(lid);
    box(catHead,.07,.0025,.0025,.074*s,-.012,.068,white,{cast:false,rotation:[0,.25*s,.08*s]});
    box(catHead,.07,.0025,.0025,.072*s,-.03,.066,white,{cast:false,rotation:[0,.25*s,-.1*s]});
  });
  [[-.055,.1],[.055,.1],[-.06,-.135],[.06,-.135]].forEach(function(p){
    var leg=new THREE.Group();leg.position.set(p[0],.155,p[1]);cat.add(leg);
    cyl(leg,.028,.022,.14,0,-.07,0,fur,{segments:10});
    sph(leg,.028,0,-.137,0,white,{scale:[1,.65,1.25]});
    leg.userData.hip=[p[0],.155,p[1]];
    catLegs.push(leg);
  });
  var parent=catCore;
  for(i=0;i<5;i++){
    var j=new THREE.Group();j.position.set(0,i?0:.205,i?-.072:-.2);parent.add(j);
    cyl(j,.022-.001*i,.023-.001*i,.084,0,0,-.036,i%2?stripe:fur,{rotation:[Math.PI/2,0,0],segments:10});
    catKnots.push(sph(j,.0217-.001*i,0,0,0,i%2?stripe:fur));
    if(i===4)catKnots.push(sph(j,.019,0,0,-.078,stripe));
    catTail.push(j);parent=j;
  }
})();
var catState={floor:1,x:1.2,z:1.4,y:.06,wy:null,stair:null,rotY:-.4,slope:0,mode:'sit',t:0,dur:9,steps:[],step:null,perch:null,path:null,
  moved:0,turned:0,phase:0,gait:0,blinkT:2,blink:0,logged:{},block:0,
  p:{pitch:0,lift:0,tail:.9,curl:0,headP:0,headY:0,fold:0,sit:0,arch:0,wig:0,paw:0,stretch:0,lick:0,air:0,ball:0,shut:0}};
var ROMP=null,CATPLAY={on:false,wait:0,there:false,t:0,bored:false,petting:false,toy:new THREE.Vector3(1.9,.25,2.57),hop:0};
/* places to jump up to, per floor: from the floor spot, one hop after another */
var PERCHES=[
  {name:'tower',f:1,from:[-3.25,2.2],hops:[[-3.85,.62,2.25],[-4.4,1.25,2.75],[-4.1,1.97,2.45],[-4.5,3.09,.75]],say:'猫がキャットタワーに登りました'},
  {name:'sofa',f:1,from:[-3.1,1.9],hops:[[-2.46,1.66,1.9]],say:'猫がソファの背に乗りました'},
  {name:'window',f:1,from:[3.2,-2.6],hops:[[3.15,.70,-3.2]],say:'猫が窓の外を眺めています',face:Math.PI},
  {name:'cushion',f:1,from:[2.6,1.5],hops:[[2.6,.27,.6]],say:'猫がクッションに座りました'},
  {name:'stool',f:0,from:[2.65,1.75],hops:[[2.07,.44,1.75]],say:'猫が丸い腰掛けに乗りました'},
  {name:'counter',f:0,from:[-3.75,-1.6],hops:[[-4.5,.64,-1.6],[-4.4,2.01,-2.8]],say:'猫が高い所に登りました'},
  {name:'bed',f:2,from:[-2.35,2.6],hops:[[-2.35,.86,1.2]],say:'猫がベッドに乗りました'},
  {name:'bench',f:2,from:[3.0,-2.5],hops:[[3.0,.52,-3.2]],say:'猫が窓辺のベンチに乗りました',face:Math.PI}
];
function catLog(text){
  var last=catState.logged[text];
  if(last!==undefined&&state.clock-last<60)return;
  catState.logged[text]=state.clock;addLog(text);
}
function perchTaken(P,top){
  var h=P.hops[top-1];
  if(resFloor===P.f&&(Math.hypot(residentPos.x-h[0],residentPos.z-h[2])<1.0||Math.hypot(residentPos.x-P.from[0],residentPos.z-P.from[1])<.7))return true;
  return dogState.floor===P.f&&Math.hypot(dogState.x-P.from[0],dogState.z-P.from[1])<.5;
}
/* the jumps that lead down from where the cat is */
function downSteps(){
  var c=catState,s=[],pc=c.perch;
  if(!pc)return s;
  if(pc.ride){s.push({jump:null});return s;}
  for(var i=pc.level-2;i>=0;i--)s.push({jump:pc.P.hops[i],perch:{P:pc.P,level:i+1}});
  s.push({jump:[pc.P.from[0],.06,pc.P.from[1]],perch:null});
  return s;
}
function upSteps(P,level){
  var s=[{go:P.from,f:P.f}];
  for(var i=0;i<level;i++)s.push({jump:P.hops[i],perch:{P:P,level:i+1}});
  return s;
}
function catPlan(steps){
  var s=catState.step;
  catState.steps=steps;catState.path=null;catState.block=0;
  if(!(s&&s.jump!==undefined&&s.started))catState.step=null; /* a jump in the air is finished first */
}
function freeSpotNear(f,x,z,rMin,rMax,test){
  return onFloor(f,function(){
    for(var i=0;i<40;i++){
      var a=Math.random()*Math.PI*2,r=rand(rMin,rMax),px=x+Math.sin(a)*r,pz=z+Math.cos(a)*r;
      if(isFree(px,pz,.27)&&!atStair(px,pz)&&(!test||test(px,pz)))return[px,pz];
    }
    return null;
  });
}
function catMood(){
  var c=catState,night=displayHour()>=22.5||displayHour()<6.5,w=[.22*(night?2:1),.15,.13,.20,.12,.10,.03,.05],
      total=w.reduce(function(a,b){return a+b;}),r=Math.random()*total,m=0;
  while(r>w[m]){r-=w[m];m++;}
  var f=Math.random()<.55?resFloor:(resFloor+1+Math.floor(Math.random()*2))%3;
  var steps=[],names=['sleep','sit','groom','high','hops','wander','eat','ride'],kind=names[m];
  c.t=0;c.dur=rand(8,40);
  if(kind==='ride'&&!(RB.mode==='run'&&!atStair(RB.x,RB.z)))kind='wander';
  if(kind==='eat'){
    steps.push({go:[2.3,-2.5],f:0},{face:Math.PI},{act:'eat',dur:6,say:'猫がごはんを食べています'});
  }else if(kind==='ride'){
    steps.push({go:[RB.x,RB.z],f:RB.floor,near:.45},{jump:[RB.x,.17,RB.z],ride:true},{act:'ride',dur:rand(7,12),say:'猫がルンバに乗っています'},{jump:null});
  }else if(kind==='high'||(kind==='sleep'&&Math.random()<.6)){
    var list=PERCHES.filter(function(P){return P.f===f&&!perchTaken(P,1);});
    if(list.length){
      var P=list[Math.floor(Math.random()*list.length)],level=P.hops.length>1?1+Math.floor(Math.random()*P.hops.length):1;
      if(P.name==='tower'&&Math.random()<.55)level=3+(Math.random()<.4?1:0);
      steps=steps.concat(upSteps(P,level));
      if(P.face!==undefined&&kind==='high')steps.push({face:P.face});
      steps.push({act:kind==='sleep'?'sleep':(['sit','loaf','groom','sit'])[Math.floor(Math.random()*4)],dur:rand(10,30),say:P.say});
    }else steps.push({act:'sit',dur:8});
  }else{
    var n=FL[f].nodes[Math.floor(Math.random()*FL[f].nodes.length)]||[0,0];
    steps.push({go:[n[0],n[1]],f:f,run:kind==='hops'&&Math.random()<.5});
    if(kind==='hops'){steps.push({hops:2+Math.floor(Math.random()*3)});steps.push({act:'sit',dur:6});}
    else if(kind==='wander')steps.push({act:Math.random()<.5?'stretch':'sit',dur:6,say:'猫が部屋を歩き回っています'});
    else steps.push({act:kind==='sleep'?'sleep':kind,dur:c.dur,say:kind==='sleep'?'猫が丸くなって眠っています':kind==='groom'?'猫が毛づくろいをしています':'猫がじっとこちらを見ています'});
  }
  catPlan(steps);
}
/* one step of the plan; true when it is finished */
function catDo(s,dt){
  var c=catState;
  if(s.go){
    if(c.perch){c.steps=downSteps().concat([s],c.steps);return true;}
    c.mode=s.run?'run':'walk';c.y=.06;
    var near=s.near&&c.floor===s.f&&!c.stair&&Math.hypot(c.x-s.go[0],c.z-s.go[1])<s.near;
    if(near)return true;
    var bx=c.x,bz=c.z;
    var done=petStep(c,s.f,s.go,c.stair?1.2:s.run?1.6:.55,dt);
    c.block=!done&&!c.stair&&Math.hypot(c.x-bx,c.z-bz)<1e-5?c.block+dt:0;
    if(c.block>4&&c.steps[0]&&c.steps[0].jump){catPlan([{act:'sit',dur:6}]);return false;}
    return done||c.block>4;
  }
  if(s.face!==undefined){c.mode='sit';return turnBy(c,s.face,4,dt).gap<.05;}
  if(s.jump!==undefined){
    if(!s.started){
      var to=s.jump;
      if(to===null){
        if(!c.perch)return true;
        var off=freeSpotNear(c.floor,c.x,c.z,.45,.8,function(x,z){return offDog(c.floor,x,z);})||freeSpotNear(c.floor,c.x,c.z,.45,1.4,function(x,z){return offDog(c.floor,x,z);})||[c.x,c.z];to=[off[0],.06,off[1]];
      }else if(s.ride){
        if(RB.mode!=='run'||c.floor!==RB.floor||Math.hypot(c.x-RB.x,c.z-RB.z)>.8){catPlan([{act:'sit',dur:5}]);return false;}
        to=[RB.x,.17,RB.z];
      }
      if(s.jump!==null&&!c.perch&&Math.hypot(to[0]-c.x,to[2]-c.z)>2){catPlan([{act:'sit',dur:6}]);return false;}
      if(s.perch&&s.perch.P.name==='bed')to=[to[0],catBedY(to[0],to[2]),to[2]];
      s.started=true;s.t=0;s.from=[c.x,c.y,c.z];s.to=to;
      var rise=to[1]-c.y;
      s.fly=clamp(.45+Math.abs(rise)*.18,.45,.65);
      s.apex=s.apex||Math.max(c.y,to[1])+.18;
    }
    s.t+=dt;
    if(s.ride){s.to=[RB.x,.17,RB.z];if(RB.mode!=='run'&&s.t<.35){c.step=null;c.steps=[{act:'sit',dur:5}];return false;}}
    var head=Math.atan2(s.to[0]-s.from[0],s.to[2]-s.from[2]);
    if(s.t<.35){c.mode='stalk';if(Math.hypot(s.to[0]-s.from[0],s.to[2]-s.from[2])>.05)turnBy(c,head,9,dt);return false;}
    var u=clamp((s.t-.35)/s.fly,0,1),y0=s.from[1],y1=s.to[1],h=s.apex-(y0+y1)/2;
    /* up first and then across when going up, across first and then down when coming down */
    var v=y1>y0+.1?smoothstep(.15,1,u):y1<y0-.1?smoothstep(0,.85,u):u;
    c.x=lerp(s.from[0],s.to[0],v);c.z=lerp(s.from[2],s.to[2],v);
    c.y=lerp(y0,y1,u)+4*h*u*(1-u);
    c.mode=u<1?'jump':'land';
    c.slope=u<1?Math.atan2((y1-y0)+4*h*(1-2*u),.9):0;
    if(u>.5&&!s.hit&&Math.hypot(c.x+3.95,c.z-2.9)<.7&&c.floor===1){s.hit=true;toyBallSwing=.7;toyBallT=0;}
    if(s.t>=.35+s.fly+.2){
      c.y=y1;c.slope=0;
      if(s.ride)c.perch={ride:true};else if(s.perch!==undefined)c.perch=s.perch;else if(s.to[1]<.1)c.perch=null;
      return true;
    }
    return false;
  }
  if(s.hops){
    var spot=freeSpotNear(c.floor,c.x,c.z,.3,.7,function(x,z){return offDog(c.floor,x,z)&&(resFloor!==c.floor||Math.hypot(x-residentPos.x,z-residentPos.z)>.6);});
    s.hops--;
    if(spot){c.steps.splice(0,0,{jump:[spot[0],.06,spot[1]],apex:.06+rand(.25,.45)});if(s.hops>0)c.steps.splice(1,0,{hops:s.hops});catLog('猫がぴょんぴょん跳ねています');}
    return true;
  }
  if(s.act){
    if(!s.t&&s.say)catLog(s.say);
    s.t=(s.t||0)+dt;c.mode=s.act;
    if(s.act==='ride'){
      if(RB.mode!=='run')return true;
      c.x=RB.x;c.z=RB.z;c.y=.17;c.rotY=RB.rot;
    }
    return s.t>=s.dur;
  }
  return true;
}
function catRun(dt){
  var c=catState;
  if(!c.step){
    if(!c.steps.length)return false;
    c.step=c.steps.shift();
  }
  var s=c.step;
  if(catDo(s,dt)&&c.step===s)c.step=null;
  return true;
}
function catOnFloor(){var c=catState;return!c.perch&&!c.stair&&c.wy===null&&c.y<.1;}
function catBusyJumping(){return!!(catState.step&&catState.step.started);}
/* Jolly is coming: run aside */
function catYield(){
  var c=catState;
  if(c.yield>0||resFloor!==c.floor||state.phase!=='walk'||!state.path||!catOnFloor()||catBusyJumping())return;
  var pts=walkPoly(1.8);
  if(!pts.length||polyDist(c.x,c.z,pts)>.7||Math.hypot(c.x-residentPos.x,c.z-residentPos.z)>1.8)return;
  var spot=freeSpotNear(c.floor,c.x,c.z,.9,1.6,function(x,z){return polyDist(x,z,pts)>.8;});
  if(!spot)return;
  c.yield=1.5;catPlan([{go:spot,f:c.floor,run:true},{act:'sit',dur:5}]);
}
/* Jolly is waiting for the stair or on it: the cat leaves both its ends */
function catClearStair(){
  var c=catState,st=state.stair;
  if(!st||c.yield>0||(c.floor!==st.lower&&c.floor!==st.lower+1)||!catOnFloor()||catBusyJumping())return;
  var off=function(x,z,r){return Math.hypot(x-STAIR_U[0],z-STAIR_U[1])>r&&Math.hypot(x-STAIR_D[0],z-STAIR_D[1])>r;};
  if(!atStair(c.x,c.z)&&off(c.x,c.z,.7))return;
  var spot=freeSpotNear(c.floor,c.x,c.z,.6,2.0,function(x,z){return off(x,z,1.0);});
  if(!spot)return;
  c.yield=1.5;catPlan([{go:spot,f:c.floor,run:true},{act:'sit',dur:5}]);
}
/* the way the puppy is about to go: along the track when at heel, else its own path */
function dogWay(){
  var ds=dogState,w=[[ds.x,ds.z]];
  if(ds.mode==='heel'&&ds.ts!==null){
    trail.forEach(function(q){if(q.s>ds.ts&&q.f===ds.floor)w.push([q.x,q.z]);});
    if(resFloor===ds.floor)w=w.concat(walkPoly(1.6));
  }else if(ds.path)w=w.concat(ds.path.slice(ds.pathI||0));
  if(w.length<2)w.push([ds.x+Math.sin(ds.rotY)*2,ds.z+Math.cos(ds.rotY)*2]);
  return w;
}
/* Jolly is climbing off furniture: the cat leaves the place where the feet come down */
function catClearLanding(){
  var c=catState,sp=state.spot;
  if(state.phase!=='exit'||c.yield>0||resFloor!==c.floor||!sp||!sp.approach||!catOnFloor()||catBusyJumping())return;
  var a=sp.approach;
  if(Math.hypot(c.x-a[0],c.z-a[1])>.9)return;
  var spot=freeSpotNear(c.floor,c.x,c.z,.6,1.6,function(x,z){return Math.hypot(x-a[0],z-a[1])>1.0&&offDog(c.floor,x,z);});
  if(!spot)return;
  c.yield=1.5;catPlan([{go:spot,f:c.floor,run:true},{act:'sit',dur:5}]);
}
/* the puppy walks up to where the cat is: make room */
function catYieldDog(){
  var c=catState,ds=dogState;
  if(c.yieldDog>0||ROMP||CATPLAY.on||ds.floor!==c.floor||(ds.wy!==null&&Math.abs(ds.wy-FY[c.floor]-FLOOR_TOP)>.2)||!catOnFloor()||catBusyJumping())return;
  var heel=ds.mode==='heel'&&state.phase==='walk';
  if(!heel&&!(ds.speed>.07))return;
  var dx=c.x-ds.x,dz=c.z-ds.z,d=Math.hypot(dx,dz);
  if(d>1.3)return; /* turning round takes it a moment */
  var way=dogWay();
  if(dx*Math.sin(ds.rotY)+dz*Math.cos(ds.rotY)<d*.3&&!(heel&&polyDist(c.x,c.z,way)<.45))return;
  var clear=function(x,z){return Math.hypot(x-ds.x,z-ds.z)>.9&&(resFloor!==c.floor||Math.hypot(x-residentPos.x,z-residentPos.z)>.6);};
  var spot=freeSpotNear(c.floor,c.x,c.z,.9,1.6,function(x,z){return clear(x,z)&&polyDist(x,z,way)>.6;})||freeSpotNear(c.floor,c.x,c.z,.9,1.6,clear);
  if(!spot)return;
  c.yieldDog=1;c.yield=1.5;catPlan([{go:spot,f:c.floor,run:true},{act:'sit',dur:5}]);
}
/* a floor spot for a jump stays well off the puppy */
function offDog(f,x,z){return dogState.floor!==f||Math.hypot(x-dogState.x,z-dogState.z)>=.6;}
/* Jolly tears past: the ears go flat and the cat hops aside, once a rush */
function catStartle(){
  var c=catState;
  if(task.catHop||!rushing()||resFloor!==c.floor||!catOnFloor()||catBusyJumping())return;
  if(Math.hypot(c.x-residentPos.x,c.z-residentPos.z)>1.5)return;
  var pts=walkPoly(1.8),spot=freeSpotNear(c.floor,c.x,c.z,.45,.9,function(x,z){return offDog(c.floor,x,z)&&(!pts.length||polyDist(x,z,pts)>polyDist(c.x,c.z,pts)+.15);})||
    freeSpotNear(c.floor,c.x,c.z,.35,.9,function(x,z){return offDog(c.floor,x,z);});
  if(!spot)return;
  task.catHop=true;c.flat=1.2;c.yield=1.5;
  catPlan([{jump:[spot[0],.06,spot[1]],apex:.36},{act:'sit',dur:5}]);
}
/* the call to play: come to the second floor and in front of the wand */
function callCat(){
  CATPLAY.on=true;CATPLAY.wait=0;CATPLAY.there=false;CATPLAY.t=0;CATPLAY.bored=Math.random()<.25;CATPLAY.petting=false;CATPLAY.left=false;CATPLAY.hop=0;
  ROMP=null;
  /* a puppy settled where the cat will play sits down again further off */
  if(dogState&&dogState.floor===1&&(dogState.mode==='sit'||dogState.mode==='lie')&&Math.hypot(dogState.x-1.9,dogState.z-2.57)<.8)dogState.dur=0;
  catPlan([{go:[1.9,2.57],f:1,run:true,near:.45}]);
}
function updateCatPlay(dt){
  var c=catState,P=CATPLAY;
  if(state.action!=='playCat'||state.phase!=='action'||task.on){P.on=false;P.petting=false;return false;}
  if(!P.on)return false;
  if(!P.there){
    P.wait+=dt;state.actionT=Math.min(state.actionT,1);
    if(!c.step&&!c.steps.length&&c.floor===1&&catOnFloor()&&Math.hypot(c.x-1.9,c.z-2.57)<.6){P.there=true;addLog('猫がやってきました');}
    else if(P.wait>15){P.on=false;addLog('猫は気が乗らないようです');state.dur=state.actionT;return false;}
    return false;
  }
  if(P.left)return false;
  var t=state.actionT;
  if(P.bored&&t>18){P.left=true;addLog('猫は気まぐれに行ってしまいました');var away=freeSpotNear(1,c.x,c.z,1.2,2.2)||[2.9,2.0];catPlan([{go:away,f:1},{act:'groom',dur:12}]);return false;}
  if(t>29){
    if(!P.coming){P.coming=true;catPlan([{go:[1.42,2.05],f:1,near:.06},{face:-1.14},{act:'sit',dur:9}]);}
    P.petting=!c.step||!!c.step.act;
    return false;
  }
  P.coming=false;
  P.t+=dt;
  var k=P.t%3.2;
  if(c.step||c.steps.length)return false;
  var face=Math.atan2(P.toy.x-c.x,P.toy.z-c.z);
  if(k<1.5){c.mode='stalk';turnBy(c,face,6,dt);P.hop=0;}
  else if(!P.hop){
    P.hop=1;
    /* land with the paws on the feather, no further than .35 from the playing spot */
    var tx=P.toy.x-c.x,tz=P.toy.z-c.z,td=Math.hypot(tx,tz)||1,
        dx=P.toy.x-tx/td*.2-1.9,dz=P.toy.z-tz/td*.2-2.57,d=Math.hypot(dx,dz)||1,r=Math.min(.35,d),jx=1.9+dx/d*r,jz=2.57+dz/d*r;
    catPlan(offDog(1,jx,jz)?[{jump:[jx,.06,jz],apex:.4},{act:'pounce',dur:.9}]:[{act:'pounce',dur:.9}]);
  }else c.mode='pounce';
  return true;
}
/* a game between the two while Jolly stays put: one is due every few minutes */
var rompDue=rand(60,150),rompCall=0,ROMP_ACTS=['typing','thinking','coffeeDesk','coffeeSofa','reading','sofaNap','sun','window','phone','dance','stretch','eat'];
/* Jolly goes on with what it is doing long enough to be there for the game */
function rompHold(sec){if(state.action!=='eat')state.dur=Math.max(state.dur,state.actionT+sec);}
function startRomp(){
  var f=catState.floor,n=FL[f].nodes;
  if(n.length<3)return;
  var order=n.slice().sort(function(){return Math.random()-.5;});
  ROMP={f:f,stage:'bow',t:0,all:0,route:order.slice(0,3+Math.floor(Math.random()*2)),back:order.slice(-2),i:0};
  dogState.mode='romp';dogState.dur=99;dogState.path=null;dogState.dest=null;
  catPlan([]);
  catLog('犬と猫が追いかけっこを始めました');
}
function endRomp(){
  ROMP=null;
  if(dogState.mode==='romp'){dogState.mode='sit';dogState.path=null;dogState.t=0;dogState.dur=0;}
}
function follow(a,b,speed,dt){
  if(Math.hypot(a.x-b.x,a.z-b.z)<.9){turnBy(a,Math.atan2(b.x-a.x,b.z-a.z),5,dt);return;}
  walkPath(a,[b.x,b.z],speed,dt);
}
function rompDog(dt){
  var ds=dogState,c=catState;
  if(!ROMP){ds.mode='sit';ds.dur=0;return;}
  if(ROMP.stage==='bow')turnBy(ds,Math.atan2(c.x-ds.x,c.z-ds.z),5,dt);
  else if(ROMP.stage==='chase')follow(ds,c,1.2,dt);
  else if(ROMP.stage==='flee'){
    var g=ROMP.back[ROMP.i];
    if(g&&walkPath(ds,g,1.15,dt))ROMP.i++;
  }else turnBy(ds,Math.atan2(c.x-ds.x,c.z-ds.z),5,dt);
}
function updateRomp(dt){
  var c=catState,ds=dogState,quiet=state.phase==='action'&&!joint.kind&&!CATPLAY.on&&task.phase!=='alert'&&task.phase!=='rush';
  if(!ROMP){
    var h=displayHour();
    if(state.clock<rompDue||h<6.5||h>=22.5||!quiet||ROMP_ACTS.indexOf(state.action)<0||ds.floor!==resFloor||(ds.mode!=='sit'&&ds.mode!=='lie')||ds.stair||ds.wy!==null||c.stair||catBusyJumping())return false;
    if(c.floor===ds.floor&&catOnFloor()&&Math.hypot(c.x-ds.x,c.z-ds.z)<=2.2){
      startRomp();
      if(ROMP){rompDue=state.clock+rand(240,420);rompHold(21);}
    }else if(state.clock>=rompCall){
      var near=freeSpotNear(ds.floor,ds.x,ds.z,1.0,1.6);
      if(near){rompCall=state.clock+25;rompHold(c.floor===ds.floor?8:16);catPlan([{go:near,f:ds.floor,run:true},{act:'sit',dur:8}]);}
    }
    return false;
  }
  if(!quiet||ds.mode!=='romp'){endRomp();catPlan([{act:'sit',dur:4}]);return false;}
  var R=ROMP;R.t+=dt;R.all+=dt;
  if(R.stage==='bow'){
    c.mode='arch';turnBy(c,Math.atan2(ds.x-c.x,ds.z-c.z),5,dt);
    if(R.t>1.5){R.stage='chase';R.t=0;R.i=0;catPlan(R.route.map(function(n){return{go:n,f:R.f,run:true};}));}
    return true;
  }
  if(R.stage==='chase'){
    if((!c.step&&!c.steps.length)||R.t>9){R.stage='flee';R.t=0;R.i=0;ds.path=null;catPlan([]);}
    return false;
  }
  if(R.stage==='flee'){
    c.mode='run';c.y=.06;follow(c,ds,1.3,dt);
    if(R.i>=R.back.length||R.t>7){
      R.stage='up';R.t=0;
      var list=PERCHES.filter(function(P){return P.f===R.f&&!perchTaken(P,1);});
      list.sort(function(a,b){return Math.hypot(a.from[0]-c.x,a.from[1]-c.z)-Math.hypot(b.from[0]-c.x,b.from[1]-c.z);});
      if(list.length)catPlan(upSteps(list[0],1).concat([{act:'sit',dur:8}]));
    }
    return true;
  }
  if(R.t>5||R.all>20){endRomp();}
  return false;
}
/* top of the tread under (x,z) on the stretch above floor lower; beside the treads, the given height */
function treadTop(x,z,lower,other){
  var dx=x-STAIR.x,dz=z-STAIR.z,th=(Math.atan2(dx,dz)*180/Math.PI+360)%360;
  return Math.hypot(dx,dz)>STAIR.R||th>=316?other:FY[lower]+FLOOR_TOP+.24*(Math.floor(th/15.8)+1);
}
var catM={};
/* curled up: the length of the cat goes round a ring whose middle is where the cat stands */
var CURL_BEND=11,catBent=0,_ringQ=new THREE.Quaternion(),_ringP=new THREE.Quaternion(),_ringD=new THREE.Vector3(),_back=new THREE.Vector3(0,0,-1);
function curlPoint(v,k){
  if(k<.001)return v;
  var q=CURL_BEND*k,a=(v.z+.015)*q,x=Math.min(v.x,.9/q),sa=Math.sin(a),ca=Math.cos(a);
  v.x=x*ca+(1-ca)/q-k/CURL_BEND;v.z=-.015+sa/q-x*sa+.015*k;
  return v;
}
var _cv=new THREE.Vector3();
function curlTrunk(k){
  if(k<.001)k=0;
  if(Math.abs(k-catBent)<(k===0||k>.999?1e-6:.004))return;
  catBent=k;
  var q=CURL_BEND*k;
  catTrunk.forEach(function(t){
    var P=t.geo.attributes.position,N=t.geo.attributes.normal,o=t.pos,n=t.nor;
    for(var i=0;i<o.length;i+=3){
      curlPoint(_cv.set(o[i],o[i+1],o[i+2]),k);P.array[i]=_cv.x;P.array[i+1]=_cv.y;P.array[i+2]=_cv.z;
      var a=(o[i+2]+.015)*q,sa=Math.sin(a),ca=Math.cos(a),nz=n[i+2]/Math.max(.3,1-q*o[i]);
      _cv.set(n[i]*ca+nz*sa,n[i+1],nz*ca-n[i]*sa).normalize();N.array[i]=_cv.x;N.array[i+1]=_cv.y;N.array[i+2]=_cv.z;
    }
    P.needsUpdate=true;N.needsUpdate=true;t.geo.computeBoundingSphere();
  });
}
/* where the tail lies when curled, from the rump round to the nose: angle on the ring (degrees), radius, height */
var TAIL_RING=[[-108,.11,.1],[-134,.168,.052],[-159,.178,.027],[-183,.176,.024],[-207,.17,.024],[-232,.16,.024]].map(function(p){
  var a=p[0]*Math.PI/180;return new THREE.Vector3(-Math.cos(a)*p[1],p[2]+.085,Math.sin(a)*p[1]);
});
/* the top of the duvet at a place on the floor plan; it moves with whatever lies under it, and drops past the foot end */
function bedTop(x,z){
  var D=DUVET,k=bed.scale.x,lx=(bed.position.z-z)/k,lz=(x-bed.position.x)/k;
  return k*(D.y+D.t+liftAt(lx,lz)*(1-smoothstep(.8,.94,Math.abs(lx))))-clamp(lz-D.foot-.03,0,.4);
}
function catBedY(x,z){
  return Math.max(bedTop(x,z),bedTop(x+.05,z+.05),bedTop(x-.05,z+.05),bedTop(x+.05,z-.05),bedTop(x-.05,z-.05));
}
var _th=new THREE.Vector3();
/* how high what the cat is on reaches at a point given in its own coordinates, measured from its feet */
function catUnder(x,z){
  var c=catState,cs=Math.cos(c.rotY),sn=Math.sin(c.rotY),wx=c.x+x*cs+z*sn,wz=c.z-x*sn+z*cs,pc=c.perch;
  if(pc&&pc.P){
    if(pc.P.name==='bed')return bedTop(wx,wz)-c.y;
    if(pc.P.name==='tower'&&pc.level===3){ /* the padded rim of the top bed */
      var e=Math.max(0,Math.abs(Math.hypot(wx+4.1,wz-2.45)-.24)-.015);
      return e<.045?Math.sqrt(.045*.045-e*e):0;
    }
    return 0;
  }
  if(pc&&pc.ride){ /* over the lid and the flat handle on top of the robot */
    _th.set(wx,FY[c.floor]+c.y,wz);rbHandle.worldToLocal(_th);
    return Math.abs(Math.hypot(_th.x,_th.y)-.085)<.035&&_th.y>-.03?.028:Math.hypot(wx-RB.x,wz-RB.z)<.19?.013:0;
  }
  return !pc&&c.y<.1?rugLift(wx,wz)-rugLift(c.x,c.z):0;
}
/* where the tail lies beside a sitting cat: from the rump round one flank towards the front (x, z) */
var TAIL_SIT=[[0,-.278],[.07,-.292],[.132,-.256],[.168,-.194],[.175,-.122],[.163,-.051]];
var TAIL_R=.0245,_tb=new THREE.Vector3(),_td=new THREE.Vector3(),_te=new THREE.Vector3(),_tq=new THREE.Quaternion(),_tp=new THREE.Quaternion(),_ti=new THREE.Matrix4();
/* laid joint by joint in the cat's own coordinates, so that no part of the tail goes into what is under it */
function catTailRest(sit){
  var c=catState,t=state.clock,j0=catTail[0];
  _ti.copy(catCore.matrix).invert();
  _tb.copy(j0.position).applyMatrix4(catCore.matrix);
  var low=catUnder(_tb.x,_tb.z)+TAIL_R;
  if(_tb.y<low){_tb.y=low;j0.position.copy(_tb).applyMatrix4(_ti);}
  _tp.identity();
  catTail.forEach(function(j,i){
    var len=i<4?.072:.078,changed=sit>.001;
    _tq.copy(_tp).multiply(j.quaternion);
    _td.set(0,0,-1).applyQuaternion(_tq).applyQuaternion(catCore.quaternion);
    if(changed){
      var a=TAIL_SIT[i],b=TAIL_SIT[i+1],dx=b[0]-a[0],dz=b[1]-a[1],l=Math.hypot(dx,dz),w=Math.sin(t*2.2-i*.8)*.3*i/4,cw=Math.cos(w),sw=Math.sin(w);
      _te.set((dx*cw+dz*sw)/l,-.35,(dz*cw-dx*sw)/l).normalize();
      _td.lerp(_te,sit).normalize();
    }
    for(var n=0;n<3;n++){
      var ex=_tb.x+_td.x*len,ez=_tb.z+_td.z*len,
          need=Math.max(catUnder(ex,ez),catUnder(_tb.x+_td.x*len*.5,_tb.z+_td.z*len*.5))+TAIL_R,
          dy=Math.min(len,need-_tb.y),h=Math.hypot(_td.x,_td.z);
      if(_td.y*len>=dy-1e-6)break;
      var r=Math.sqrt(Math.max(0,len*len-dy*dy))/len;
      _td.set(h>1e-6?_td.x/h*r:0,dy/len,h>1e-6?_td.z/h*r:-r);
      changed=true;
    }
    _tb.addScaledVector(_td,len);
    if(changed){
      _td.applyQuaternion(_tq.copy(catCore.quaternion).multiply(_tp).invert());
      j.quaternion.setFromUnitVectors(_back,_td.normalize());
    }
    _tp.multiply(j.quaternion);
  });
}
var _hip=new THREE.Vector3(),_paw=new THREE.Vector3(),_legT=new THREE.Vector3(),_mouth=new THREE.Vector3(),_down=new THREE.Vector3(0,-1,0);
function catPose(dt){
  var c=catState,m=c.mode,t=state.clock,p=c.p,w={pitch:0,lift:0,tail:1.0,curl:0,headP:0,headY:0,fold:0,sit:0,arch:0,wig:0,paw:0,stretch:0,lick:0,air:m==='jump'?1:0,ball:0,shut:0};
  if(m==='sit'){w.pitch=-.62;w.sit=1;w.tail=-.35;w.curl=.55;w.headY=Math.sin(t*.4)*.35;}
  else if(m==='loaf'){w.lift=-.083;w.fold=1;w.tail=-.25;w.curl=.6;}
  else if(m==='sleep'){w.lift=-.085;w.fold=1;w.tail=-.25;w.curl=.75;w.ball=1;w.shut=1;}
  else if(m==='stretch'){w.pitch=.42;w.stretch=1;w.tail=1.3;w.headP=-.4;}
  else if(m==='groom'){w.pitch=-.62;w.sit=1;w.tail=-.35;w.curl=.55;w.headP=.55+Math.sin(t*7)*.14;w.headY=-.35;w.paw=1;w.lick=1;}
  else if(m==='arch'){w.arch=1;w.tail=1.5;}
  else if(m==='stalk'){w.lift=-.05;w.tail=.15;w.wig=1;w.headP=-.05;}
  else if(m==='pounce'){w.lift=-.04;w.pitch=.18;w.paw=1;w.tail=.7;w.headP=.35;}
  else if(m==='eat'){w.pitch=.22;w.headP=.55+Math.sin(t*8)*.08;w.tail=.5;}
  else if(m==='ride'){w.pitch=-.62;w.sit=1;w.tail=-.35;w.curl=.55;}
  else if(m==='jump'){w.pitch=-clamp(c.slope,-.7,.7);w.tail=.3;}
  else if(m==='land'){w.lift=-.06;w.headP=.15;}
  else if(m==='run'){w.tail=.55;}
  if(c.stair)w.pitch=-clamp(c.slope,-.6,.6);
  var k=1-Math.exp(-dt*(m==='jump'||m==='land'?18:7));
  /* curling up takes its time; getting up is quick */
  var ball=p.ball;
  for(var key in w)p[key]=lerp(p[key],w[key],k);
  p.ball=lerp(ball,w.ball,1-Math.exp(-dt*(w.ball?2.6:6)));
  curlTrunk(p.ball);
  var heap=smoothstep(.6,1,p.ball);catDome.visible=heap>.01;catDome.scale.set(heap,.82*heap,heap);
  var moving=(m==='walk'||m==='run'||(ROMP&&dogState.mode==='romp'&&m==='run'))&&c.moved>1e-5;
  c.gait+=clamp((moving?1:0)-c.gait,-dt*5,dt*6);
  c.phase+=c.moved*(m==='run'?16:26);
  var breathe=1+Math.sin(t*(m==='sleep'?1.6:2.8))*(m==='sleep'?.025:.01);
  catCore.position.set(Math.sin(t*14)*.012*p.wig,p.lift+Math.abs(Math.sin(c.phase))*.012*c.gait+p.arch*.035-p.sit*.035,0);
  catCore.rotation.set(p.pitch,Math.sin(t*14)*.1*p.wig,0);
  catCore.scale.set(breathe,breathe*(1+p.arch*.14),1-p.arch*.1);
  /* asleep the head comes down beside the paws, turned round towards the tail */
  var b=p.ball;
  catHead.position.set(lerp(0,.082,b),lerp(.268,.166,b),lerp(.175,.072,b));
  catHead.rotation.set(lerp(p.headP-p.pitch*.75,.2,b),lerp(p.headY,2.5,b),.22*b);
  catCore.updateMatrix();catHead.updateMatrix();
  _mouth.set(0,-.03,.085).applyMatrix4(catHead.matrix).applyMatrix4(catCore.matrix);
  catLegs.forEach(function(leg,i){
    var front=i<2,side=i%2?1:-1,ph=c.phase+((i===0||i===3)?0:Math.PI),hp=leg.userData.hip;
    curlPoint(_hip.set(hp[0],hp[1],hp[2]),p.ball).applyMatrix4(catCore.matrix);
    /* where the paw goes, in the cat's own coordinates (y .018: resting on the floor) */
    var swing=m==='run'?c.phase+(front?0:2.2):ph,stride=m==='run'?.11:.07;
    _paw.set(front?side*.055:side*.06,.018,front?.108:-.127);
    _paw.z-=Math.sin(swing)*stride*c.gait;
    _paw.y+=Math.max(0,-Math.cos(swing))*.035*c.gait;
    if(front){
      _paw.lerp(_legT.set(side*.045,.018,.045),p.sit);
      _paw.lerp(_legT.set(side*.034,.02,.062),p.fold);
      _paw.lerp(_legT.set(side*.055,.018,.255),p.stretch);
      _paw.lerp(_legT.set(side*.055,.018,.09),p.arch);
      var tap=p.paw*(1-p.lick);
      _paw.lerp(_legT.set(side*.05,.018+Math.max(0,Math.sin(t*14+(side>0?0:Math.PI)))*.04,.19),tap);
      if(side>0)_paw.lerp(_legT.set(_mouth.x+.045,_mouth.y-.025+Math.sin(t*7)*.012,_mouth.z+.04),p.lick);
    }else{
      _paw.lerp(_legT.set(side*.085,.018,-.075),p.sit);
      _paw.lerp(_legT.set(side*.05,.02,-.082),p.fold);
      _paw.lerp(_legT.set(side*.06,.018,-.09),p.stretch);
      _paw.lerp(_legT.set(side*.06,.018,-.11),p.arch);
    }
    if(c.stair){
      var cs=Math.cos(c.rotY),sn=Math.sin(c.rotY),
          top=treadTop(c.x+_paw.x*cs+_paw.z*sn,c.z-_paw.x*sn+_paw.z*cs,c.stair.lower,c.wy);
      _paw.y=clamp(_paw.y+top-c.show,-.2,_hip.y-.03);
    }
    curlPoint(_paw,p.ball);
    /* in the air they reach forward and back instead */
    _paw.lerp(_legT.set(0,-.6,front?.8:-.8).multiplyScalar(.135).add(_hip),p.air);
    _legT.copy(_paw).sub(_hip);
    var len=Math.max(.03,_legT.length()),rod=leg.children[0],foot=leg.children[1];
    leg.position.copy(_hip);
    leg.quaternion.setFromUnitVectors(_down,_legT.normalize());
    rod.scale.y=len/.14;rod.position.y=-len/2;
    foot.position.set(0,-len,0);foot.quaternion.copy(leg.quaternion).invert();
  });
  /* a tail that waves along its five joints */
  catTail.forEach(function(j,i){
    var wave=Math.sin(t*(m==='stalk'?7:2.2)-i*.8)*(m==='sleep'?.03:.14);
    j.rotation.set(i===0?p.tail-p.pitch*.6:(p.tail>0?.12:-.03)*(1-p.curl),p.curl*.62+wave,0);
  });
  var round=Math.max(p.ball,p.sit); /* the joints are rounded off where the tail bends far */
  catKnots.forEach(function(o){o.visible=round>.02;o.scale.setScalar(Math.max(.01,round));});
  catTail[0].position.set(0,.205,-.2);
  if(p.ball>.001){
    curlPoint(catTail[0].position,p.ball).lerp(TAIL_RING[0],p.ball*p.ball);
    _ringP.identity();
    catTail.forEach(function(j,i){
      _ringQ.setFromUnitVectors(_back,_ringD.copy(TAIL_RING[i+1]).sub(TAIL_RING[i]).normalize());
      /* the ring direction is in the core's frame; turn it into the joint's own */
      var own=_ringP.clone().invert().multiply(_ringQ);
      j.quaternion.slerp(own,p.ball);
      _ringP.multiply(j.quaternion);
    });
  }
  if(!c.stair&&c.wy===null&&m!=='jump')catTailRest(p.sit);
  c.blinkT-=dt;
  if(c.blinkT<=0){c.blink=.16;c.blinkT=rand(2,6);}
  var open=clamp(1-p.shut*1.15,.08,1);
  if(c.blink>0){c.blink-=dt;open*=clamp(Math.abs(c.blink-.08)/.08,.08,1);}
  var closed=p.shut>.7;
  catEyes.forEach(function(e){e.scale.y=open;e.visible=!closed;});
  catLids.forEach(function(e){e.visible=closed;});
  catEars.forEach(function(e,i){var f=Math.sin(t*1.3+i*2.7);e.rotation.z=(i?-1:1)*(c.flat>0?1.15:f>.95?.45:.12)+(m==='stalk'?(i?-.2:.2):0);});
}
function updateCat(dt){
  var c=catState,prev=curF;
  c.moved=0;c.turned=0;c.t+=dt;c.yield=Math.max(0,(c.yield||0)-dt);c.yieldDog=Math.max(0,(c.yieldDog||0)-dt);
  useFloor(c.floor);
  var romping=updateRomp(dt),playing=updateCatPlay(dt);
  c.flat=Math.max(0,(c.flat||0)-dt);
  catStartle();
  if(!playing){catClearStair();catClearLanding();catYield();catYieldDog();}
  if(!romping){
    if(!catRun(dt)&&!playing&&!ROMP&&!CATPLAY.on){
      if(c.mode==='walk'||c.mode==='run'||c.mode==='land'||c.mode==='jump')c.mode='sit';
      if(c.t>=c.dur)catMood();
    }
  }
  toyBallT+=dt;toyBallSwing*=Math.exp(-dt*.8);
  towerBall.rotation.x=Math.sin(toyBallT*5)*toyBallSwing;
  useFloor(c.floor);
  if(c.stair&&c.wy!==null){
    var stand=Math.max(c.wy,treadTop(c.x,c.z,c.stair.lower,c.wy));
    c.show=c.show==null?c.wy:lerp(c.show,stand,1-Math.exp(-dt*18));
  }else c.show=null;
  if(c.perch&&c.perch.P&&c.perch.P.name==='bed'&&!catBusyJumping())c.y=catBedY(c.x,c.z);
  catPose(dt);
  cat.position.set(c.x,c.wy!==null?(c.show!==null?c.show:c.wy):FY[c.floor]+c.y+(c.y<.1?rugLift(c.x,c.z):0),c.z);
  cat.rotation.y=c.rotY;
  useFloor(prev);
}
/* feather wand: stuck in the tower base when not in use */
var wand=new THREE.Group(),wandStick=new THREE.Group(),wandString=new THREE.Group(),feather=new THREE.Group();
floorG[1].add(wand);wand.add(wandStick);wand.add(wandString);wand.add(feather);
cyl(wandStick,.009,.012,1,0,0,0,mat(0x9a6f38,.8),{segments:8});
cyl(wandString,.0025,.0025,1,0,0,0,mat(0x55483c,.9),{segments:5,cast:false});
[[0,0xd2402f],[-.5,0xf2c23c],[.5,0x6f9fc4]].forEach(function(p){sph(feather,.026,p[0]*.05,0,0,mat(p[1],.9),{scale:[.7,.4,2.1],rotation:[0,p[0],0]});});
var _wa=new THREE.Vector3(),_wb=new THREE.Vector3(),_wd=new THREE.Vector3(),_wup=new THREE.Vector3(0,1,0);
function stretchRod(g,a,b){
  _wd.copy(b).sub(a);var l=_wd.length()||1;
  g.position.copy(a).addScaledVector(_wd,.5);g.scale.set(1,l,1);g.quaternion.setFromUnitVectors(_wup,_wd.divideScalar(l));
}
var WAND_REST=new THREE.Vector3(-3.72,.14,2.92);
function updateCatHands(dt){
  var on=state.phase==='action'&&state.action==='playCat',t=state.actionT,P=CATPLAY;
  var use=on&&P.there&&t>1.4&&t<29&&!P.left;
  if(use){
    var sw=Math.sin(t*2.3),w=smoothstep(1.4,2,t)*(1-smoothstep(28.4,29,t));
    _kh.set(.3+sw*.1,.02+Math.abs(Math.cos(t*2.3))*.04,.3);pose.handR.lerp(_kh,w);pose.stR*=1-w;
    _wa.copy(pose.handR);body.localToWorld(_wa);_wa.y-=FY[1];
    var c=catState,leap=c.step&&c.step.jump;
    if(c.mode==='pounce'||c.mode==='land'){
      /* caught: just beyond the tips of the front paws */
      catLegs[0].children[1].getWorldPosition(_wd);catLegs[1].children[1].getWorldPosition(_wb);
      _wd.add(_wb).multiplyScalar(.5);_wd.x+=Math.sin(c.rotY)*.04;_wd.z+=Math.cos(c.rotY)*.04;_wd.y=.078;
      P.toy.lerp(_wd,1-Math.exp(-dt*25));
    }else{
      if(leap&&c.step.to){
        /* mid-leap it lies where the paws will come down */
        var hx=c.step.to[0]-c.step.from[0],hz=c.step.to[2]-c.step.from[2],hl=Math.hypot(hx,hz)||1;
        _wd.set(c.step.to[0]+hx/hl*.2,.09,c.step.to[2]+hz/hl*.2);
      }else if(leap||c.mode==='jump'){
        _wd.set(P.toy.x,.1,P.toy.z);
      }else{
        /* swung to and fro on Jolly's side of the cat, never closer than .52 to its middle */
        var an=-Math.PI/2+Math.sin(t*1.5)*.95,r=.54+Math.sin(t*2.6)*.04;
        _wd.set(1.9+Math.sin(an)*r,.15+Math.abs(Math.sin(t*3.1))*.11,2.57+Math.cos(an)*r);
        var ox=_wd.x-c.x,oz=_wd.z-c.z,od=Math.hypot(ox,oz);
        if(od<.52){if(od<.01){ox=-1;oz=0;od=1;}_wd.x=c.x+ox/od*.52;_wd.z=c.z+oz/od*.52;}
      }
      P.toy.lerp(_wd,1-Math.exp(-dt*7));
      /* on its way out from under the paws it is snatched up over the cat, not dragged through it */
      if(!leap&&c.mode!=='jump'&&Math.hypot(P.toy.x-c.x,P.toy.z-c.z)<.42)P.toy.y+=(.56-P.toy.y)*(1-Math.exp(-dt*24));
    }
    _wb.set(P.toy.x-.14,.66,P.toy.z);
  }else{
    _wa.copy(WAND_REST);_wb.set(-3.66,.72,2.95);P.toy.set(-3.6,.56,2.98);
  }
  stretchRod(wandStick,_wa,_wb);stretchRod(wandString,_wb,P.toy);
  feather.position.copy(P.toy);feather.rotation.y=Math.sin(state.clock*(use?5:.6))*(use?1:.15);
  if(on&&P.petting){
    var s=smoothstep(29.4,30.2,t)*(1-smoothstep(33,34,t));
    if(s>0){
      touch(1,catState.x,catState.y+.35+Math.sin(t*4)*.02,catState.z,s*.95);
    }
  }
}

/* ---------- init: start from real time ---------- */
(function init(){
  var q=new URLSearchParams(window.location.search);
  if(q.get('hour')!==null)setPreview(parseFloat(q.get('hour')));
  var h=displayHour(),band=bandIndex(h);
  state.lastBand=band;
  timeSlider.value=String(h);
  addLog('部屋の様子を見守り始めました');
  var first;
  if(band===0)first='sleep';
  else if(band===1)first='yawn';
  else if(band===2||band===4)first='typing';
  else if(band===3)first='reading';
  else if(band===5)first='reading';
  else first='reading';
  if(first==='yawn')state.chain='window';
  else if(band!==0&&band!==6){state.chain='playDog';}
  if(q.get('action')&&ACTIONS[q.get('action')])first=q.get('action');
  if(ACTIONS[first].spot==='desk')mugAt='desk'; /* starting at the desk, the cup is there; otherwise on the sofa */
  startAction(first,true);
  if(state.chain==='playDog')state.dur=Math.min(state.dur,11);
  if(q.get('freeze'))state.dur=1e9;
  if(q.get('cam')){
    var cp=q.get('cam').split(',').map(Number);
    if(cp.length===6&&cp.every(isFinite)){
      cameraMove=null;
      camera.position.set(cp[0],cp[1],cp[2]);
      if(controls){controls.target.set(cp[3],cp[4],cp[5]);controls.update();}
      else camera.lookAt(cp[3],cp[4],cp[5]);
    }
  }
  if(!q.get('cam')){
    camFloorY=FY[resFloor];
    if(camFloorY){
      lift(camera.position,camFloorY);
      if(controls)lift(controls.target,camFloorY);
      if(cameraMove){lift(cameraMove.fromPos,camFloorY);lift(cameraMove.toPos,camFloorY);lift(cameraMove.fromTarget,camFloorY);lift(cameraMove.toTarget,camFloorY);}
    }
  }
  syncFloorUI();
  drawSky(h,0);drawScreen(band===0?'off':'code',0);
  updateClockUI();
  booting=false;
})();

/* ---------- pet: brown toy-poodle puppy ---------- */
/* Small curly-coated puppy: round head, floppy ears, round muzzle, black
   nose and eyes, short tail. It trots after Jolly, sits and looks up while
   Jolly is on the furniture, lies on the rug, curls up in its own bed and
   drinks from its bowl, steering around furniture and Jolly himself. */
var DOG_BED={x:-1.0,z:1.2},DOG_BOWL={x:4.2,z:-2.35};
(function(){
  var bed=new THREE.Group();bed.position.set(DOG_BED.x,0,DOG_BED.z);bed.scale.setScalar(1.45);floorG[2].add(bed);
  cyl(bed,.34,.37,.09,0,.045,0,mat(0xcbb28e,.97));
  addMesh(bed,new THREE.TorusGeometry(.3,.075,12,28),mat(0xa98a68,.97),0,.1,0,{rotation:[Math.PI/2,0,0]});
  cyl(bed,.27,.27,.05,0,.085,0,mat(0xf0e2c6,.97));
  var bowl=new THREE.Group();bowl.position.set(DOG_BOWL.x,0,DOG_BOWL.z);bowl.scale.setScalar(1.35);floorG[0].add(bowl);
  cyl(bowl,.19,.14,.11,0,.055,0,mat(0x93a37e,.6,.2));
  cyl(bowl,.16,.16,.015,0,.1,0,new THREE.MeshStandardMaterial({color:0x9fd4e8,roughness:.15,metalness:.1}));
})();
var dog=new THREE.Group();scene.add(dog);
/* Scaled so it reads as a toy-poodle puppy at the default framing. */
var DOG_SCALE=1.5;
dog.scale.setScalar(DOG_SCALE);
var dogBody=new THREE.Group();dog.add(dogBody);
var dogPitch=new THREE.Group();dogPitch.position.z=-.13;dogBody.add(dogPitch);
var dogInner=new THREE.Group();dogInner.position.z=.13;dogPitch.add(dogInner);
var dogBrowns=[mat(0x96653f,1),mat(0x855434,1),mat(0xa97a4e,1)];
var dogMuzzleMat=mat(0xc09a6c,1);
var curlGeo=new THREE.SphereGeometry(1,10,8);
function addCurls(parent,cx,cy,cz,rx,ry,rz,count,rBase,mats,frontGap){
  for(var i=0;i<count;i++){
    var u=Math.random()*2-1,th=Math.random()*Math.PI*2;
    var rr=Math.sqrt(Math.max(0,1-u*u));
    var dx=rr*Math.cos(th),dy=u,dz=rr*Math.sin(th);
    if(frontGap&&dz>.55&&dy<.45)continue; /* keep the face clear */
    var m=new THREE.Mesh(curlGeo,mats[i%mats.length]);
    var r=rBase*(0.8+Math.random()*.45);
    m.scale.set(r,r*.92,r);
    m.position.set(cx+dx*rx,cy+dy*ry,cz+dz*rz);
    m.castShadow=true;
    parent.add(m);
  }
}
/* torso + chest */
var dogTorso=sph(dogInner,.125,0,.205,-.01,dogBrowns[0],{scale:[.88,.82,1.3]});
addCurls(dogInner,0,.205,-.01,.105,.098,.155,84,.024,dogBrowns,false);
sph(dogInner,.088,0,.235,.115,dogBrowns[0],{scale:[.92,.95,1]});
addCurls(dogInner,0,.235,.115,.078,.08,.085,20,.032,dogBrowns,false);
/* head: big for a puppy, round muzzle, black nose and eyes, floppy ears */
var dogHead=new THREE.Group();dogHead.position.set(0,.315,.2);dogInner.add(dogHead);
var dogNose=new THREE.Object3D();dogNose.position.set(0,-.014,.162);dogHead.add(dogNose); /* tip of the muzzle */
sph(dogHead,.11,0,0,0,dogBrowns[0],{scale:[1,.95,.95]});
addCurls(dogHead,0,.012,-.012,.102,.097,.097,58,.023,dogBrowns,true);
sph(dogHead,.055,0,-.03,.082,dogMuzzleMat,{scale:[1,.78,1.15]});
addCurls(dogHead,0,-.045,.07,.045,.032,.05,8,.024,[dogMuzzleMat],false);
sph(dogHead,.02,0,-.014,.142,mat(0x241a14,.35),{scale:[1.15,.8,.7],cast:false});
var dogEyeL=sph(dogHead,.017,-.045,.026,.094,mat(0x1c1410,.25),{cast:false});
var dogEyeR=sph(dogHead,.017,.045,.026,.094,mat(0x1c1410,.25),{cast:false});
sph(dogHead,.0045,-.037,.031,.1,P.white,{cast:false});
sph(dogHead,.0045,.047,.031,.1,P.white,{cast:false});
function makeDogEar(side){
  var g=new THREE.Group();g.position.set(.092*side,.05,-.012);dogHead.add(g);
  sph(g,.058,0,-.085,0,dogBrowns[1],{scale:[.52,1.7,.78]});
  addCurls(g,0,-.075,0,.026,.082,.04,14,.03,[dogBrowns[1],dogBrowns[0]],false);
  g.rotation.z=-.16*side;
  return g;
}
var dogEarL=makeDogEar(-1),dogEarR=makeDogEar(1);
/* short legs with round paws; paw is returned so it can stay flat
   while the leg swings, and the whole leg lifts during swing */
function makeDogLeg(x,z){
  var g=new THREE.Group();g.position.set(x,.15,z);dogInner.add(g);
  capsule(g,.032,.07,0,-.06,0,dogBrowns[0]);
  addCurls(g,0,-.05,0,.03,.055,.03,7,.026,dogBrowns,false);
  var paw=sph(g,.04,0,-.128,.016,dogBrowns[2],{scale:[1,.58,1.3]});
  return{g:g,paw:paw,x:x,z:z};
}
var dogLegFL=makeDogLeg(-.068,.105),dogLegFR=makeDogLeg(.068,.105);
var dogLegHL=makeDogLeg(-.074,-.125),dogLegHR=makeDogLeg(.074,-.125);
/* short tail, held up */
var dogTail=new THREE.Group();dogTail.position.set(0,.255,-.16);dogInner.add(dogTail);
capsule(dogTail,.027,.065,0,.05,-.012,dogBrowns[0],{rotation:[-.55,0,0]});
addCurls(dogTail,0,.095,-.045,.03,.04,.03,9,.03,dogBrowns,false);

var dogState={floor:1,wy:null,stair:null,ts:null,off:[0,0],tilt:0,path:null,onStair:false,mode:'follow',t:0,dur:9,x:1.75,z:2.45,rotY:-.6,speed:0,phase:0,
  strideA:.07,gaitAmp:0,turnGap:0,
  dest:null,path:null,pathI:0,arrived:false,logged:false,blinkT:2,blinking:0,
  anchorX:0,anchorZ:0,stuckT:0,stuckX:0,stuckZ:0,repaths:0,run:false,
  pose:{pitch:0,bodyY:0,headPitch:0,headYaw:0,sit:0,lie:0,curl:0,wag:7}};
var DOG_R=.24,AV_COL_R=.34,DOG_PROP_R=.34;
/* the resident counts as a round obstacle while on the floor (a seat on
   furniture is above the puppy); ignore index -1 opts out of it */
function avatarOnFloor(){return resFloor===curF&&state.phase!=='stairs'&&residentPos.y<.72;}
/* true when a puppy at (x,z) facing rot would be nearer than the keep-out
   distances to the walking resident (centre .62, long axis .40) */
function walkerTooClose(x,z,rot){
  if(resFloor!==curF)return false;
  if(Math.hypot(x-residentPos.x,z-residentPos.z)<DOG_KEEP_C)return true;
  var fx=Math.sin(rot),fz=Math.cos(rot);
  var u=clamp((residentPos.x-x)*fx+(residentPos.z-z)*fz,-DOG_HALF_LEN,DOG_HALF_LEN);
  return Math.hypot(residentPos.x-(x+fx*u),residentPos.z-(z+fz*u))<DOG_KEEP_SEG;
}
function walkerStanding(){return state.phase==='action'&&!!state.spot&&state.spot.foot==='stand';}
function dogCapDist(px,pz,x,z,rot){
  var fx=Math.sin(rot),fz=Math.cos(rot),u=clamp((px-x)*fx+(pz-z)*fz,-.3,.3);
  return Math.hypot(px-(x+fx*u),pz-(z+fz*u));
}
/* the puppy is a body line of 0.6 m: its nose must not reach into a prop either */
function dogPropBlocks(px,pz,x,z,moving,face,wide){
  wide=wide||0; /* how much wider than the food bag the thing is */
  var known=face!==null&&face!==undefined,d=Math.hypot(x-px,z-pz),hit=d<(known?DOG_PROP_R:DOG_PROP_R+.12)+wide; /* facing unknown: keep the whole body length clear */
  if(!hit&&known)hit=dogCapDist(px,pz,x,z,face)<(state.phase==='walk'&&state.blockT>1?.2:.27)+wide;
  if(!hit)return false;
  /* a puppy already inside the margin may step away */
  if(moving&&Math.min(d,dogCapDist(px,pz,x,z,dogState.rotY))>Math.min(Math.hypot(dogState.x-px,dogState.z-pz),dogCapDist(px,pz,dogState.x,dogState.z,dogState.rotY))+1e-4)return false;
  return true;
}
function dogFree(x,z,ignore,dest,moving){
  if(x<WALK_BOUNDS.x1||x>WALK_BOUNDS.x2||z<WALK_BOUNDS.z1||z>WALK_BOUNDS.z2)return false;
  /* the food bag and the ball lie on the floor: the puppy does not stand in them */
  var hd=moving?dogState.rotY:(dest&&dest.face!==null&&dest.face!==undefined?dest.face:null);
  if(curF===0&&bagFloor.on&&dogPropBlocks(bagFloor.x,bagFloor.z,x,z,moving,hd))return false;
  if(curF===1&&dogPropBlocks(HELD.can.rest.x,HELD.can.rest.z,x,z,moving,moving?hd:null,.07))return false; /* it settles only where it can turn round without brushing the can */
  for(var ri=0;curF===1&&ri<THING_ROOMS.length;ri++){var rm=THING_ROOMS[ri];if(rm.rd&&dogPropBlocks(rm.x,rm.z,x,z,moving,hd,rm.d-.27))return false;}
  if(curF===1&&joint.kind!=='play'&&dogPropBlocks(ballProp.position.x,ballProp.position.z,x,z,moving,hd))return false;
  for(var i=0;i<COLLIDERS.length;i++){
    if(ignore&&ignore.indexOf(COLLIDERS[i])>=0)continue;
    var cd=distToCollider(x,z,COLLIDERS[i]);
    if(cd<DOG_R-.001&&!(moving&&cd>distToCollider(dogState.x,dogState.z,COLLIDERS[i])+1e-6))return false; /* within a millimetre counts as clear */
  }
  if(Math.hypot(x-STAIR.x,z-STAIR.z)<STAIR_PROP.rd-.02&&!(moving&&Math.hypot(x-STAIR.x,z-STAIR.z)>Math.hypot(dogState.x-STAIR.x,dogState.z-STAIR.z)))return false;
  if(RB.floor===curF&&RB.mode!=='dock'){
    if(!moving&&Math.hypot(x-DOCK.x,z-DOCK.z)<1.1)return false;
    if(RB.mode!=='held'&&Math.hypot(x-RB.x,z-RB.z)<.6&&Math.hypot(x-RB.x,z-RB.z)<Math.hypot(dogState.x-RB.x,dogState.z-RB.z)-1e-4)return false;
  }
  if(avatarOnFloor()){
    /* a joint destination beside the resident (ignore index -1) may lie
       inside that margin, but only when the puppy is close to it */
    var skip=ignore&&ignore.indexOf(-1)>=0&&(!dest||Math.hypot(x-dest.x,z-dest.z)<.3);
    if(!skip&&Math.hypot(x-residentPos.x,z-residentPos.z)-AV_COL_R<DOG_R){
      /* a puppy that already stands inside the margin may always step away from the resident */
      if(!moving||Math.hypot(x-residentPos.x,z-residentPos.z)<Math.hypot(dogState.x-residentPos.x,dogState.z-residentPos.z)-1e-4)return false;
    }
    /* the body line never comes nearer than the keep-out, also on the way to a place beside a seated Jolly */
    if(hd!==null){
      var ld=dogCapDist(residentPos.x,residentPos.z,x,z,hd);
      if(ld<DOG_KEEP_SEG+.006&&(!moving||ld<dogCapDist(residentPos.x,residentPos.z,dogState.x,dogState.z,hd)-1e-5))return false;
    }
    /* while the resident walks, the puppy keeps clear of the long shape too */
    if(!skip&&(state.phase==='walk'||walkerStanding())&&walkerTooClose(x,z,dogState.rotY)){
      /* a step that takes the puppy away from the walker is always allowed */
      if(!moving||Math.hypot(x-residentPos.x,z-residentPos.z)<Math.hypot(dogState.x-residentPos.x,dogState.z-residentPos.z)-1e-4)return false;
    }
  }
  return true;
}
/* route a puppy path around the resident when it would cross the margin */
function avoidAvatar(path,from,ignore){
  if(!avatarOnFloor()||!path)return path;
  var R=Math.max(AV_COL_R+DOG_R+.06,DOG_KEEP_C+.04),out=[],prev=from,ax=residentPos.x,az=residentPos.z;
  for(var i=0;i<path.length;i++){
    var q=path[i];
    if(i<path.length-1){
      var qd=Math.hypot(q[0]-ax,q[1]-az);
      if(qd<R&&qd>.01){for(var ex=.26;ex>.05;ex-=.08){var pq=[ax+(q[0]-ax)/qd*(R+ex),az+(q[1]-az)/qd*(R+ex)];if(dogFree(pq[0],pq[1],ignore)){q=pq;break;}}}
    }
    var dx=q[0]-prev[0],dz=q[1]-prev[1],L2=dx*dx+dz*dz;
    var u=L2>1e-6?clamp(((ax-prev[0])*dx+(az-prev[1])*dz)/L2,0,1):0;
    var cx=prev[0]+dx*u,cz=prev[1]+dz*u,cd=Math.hypot(cx-ax,cz-az);
    if(cd<R&&u<.92){
      var nx=cx-ax,nz=cz-az,nl=Math.hypot(nx,nz);
      if(nl<.01){nx=-dz;nz=dx;nl=Math.hypot(nx,nz)||1;}
      var wx=0,wz=0,okw=false;
      for(var ex2=.26;ex2>.05&&!okw;ex2-=.08){
        wx=ax+nx/nl*(R+ex2);wz=az+nz/nl*(R+ex2);
        if(dogFree(wx,wz,ignore)){okw=true;break;}
        wx=ax-nx/nl*(R+ex2);wz=az-nz/nl*(R+ex2);
        if(dogFree(wx,wz,ignore)){okw=true;break;}
      }
      if(okw)out.push([wx,wz]);
    }
    out.push(q);prev=q;
  }
  return out;
}
(function(){
  useFloor(resFloor);dogState.floor=resFloor;
  var sp=dogSitSpot();
  if(!dogFree(sp.x,sp.z,null)&&NODES.length){sp={x:NODES[0][0],z:NODES[0][1],face:0};}
  dogState.x=sp.x;dogState.z=sp.z;dogState.rotY=sp.face;
  dogState.mode='sit';dogState.dur=rand(12,20);
  setDogDest(sp.x,sp.z,sp.face);
  useFloor(resFloor);
})();
/* ---- the track Jolly leaves, and getting about between floors (puppy and cat) ---- */
var trail=[],TRAIL_LEN=12;
function addTrail(){
  if(state.phase!=='walk'&&state.phase!=='stairs')return;
  var x=residentPos.x,z=residentPos.z,wy=FY[resFloor]+residentPos.y-.505,
      st=state.phase==='stairs'&&!!state.stair&&state.stair.on;
  var last=trail[trail.length-1],d=last?Math.hypot(x-last.x,z-last.z,wy-last.wy):0;
  if(last&&d<.05)return;
  if(d>.4){trail.length=0;dogState.ts=null;last=null;d=0;} /* Jolly reappeared somewhere else */
  trail.push({x:x,z:z,wy:wy,f:resFloor,st:st,s:last?last.s+d:0});
  while(trail[0].s<trail[trail.length-1].s-TRAIL_LEN)trail.shift();
}
function trailAt(s){
  var t=trail,i=t.length-1;
  while(i>0&&t[i-1].s>=s)i--;
  var b=t[i],a=t[Math.max(0,i-1)],u=clamp((s-a.s)/((b.s-a.s)||1),0,1),n=u<.5?a:b;
  return{x:lerp(a.x,b.x,u),z:lerp(a.z,b.z,u),wy:lerp(a.wy,b.wy,u),f:n.f,st:n.st};
}
function turnBy(a,heading,rate,dt){
  var gap=angleDiff(a.rotY,heading),d=clamp(gap,-rate*dt,rate*dt);
  a.rotY+=d;return{gap:Math.abs(gap),turned:Math.abs(d)};
}
/* too near Jolly and getting nearer */
function crowdsJolly(a,x,z){
  if(a.floor!==resFloor||a.wy!==null)return false;
  var d=Math.hypot(x-residentPos.x,z-residentPos.z);
  return d<.45&&d<Math.hypot(a.x-residentPos.x,a.z-residentPos.z);
}
function crowds(a,x,z){
  if(crowdsJolly(a,x,z))return true;
  var o=dogState;
  if(a!==catState||ROMP||o.floor!==a.floor||o.wy!==null||a.wy!==null)return false;
  var d=Math.hypot(x-o.x,z-o.z);
  return d<.45&&d<Math.hypot(a.x-o.x,a.z-o.z);
}
/* the other animal is within .38 and this step would bring them closer */
function inTheWay(a,x,z){
  var o=a===dogState?catState:dogState;
  if(o.floor!==a.floor||o.wy!==null||a.wy!==null||o.y>.1&&o===catState)return false;
  var d=Math.hypot(x-o.x,z-o.z);
  return d<.38&&d<Math.hypot(a.x-o.x,a.z-o.z);
}
/* walk on a's own floor to goal; true once there */
function walkPath(a,goal,speed,dt){
  var key=a.floor+':'+goal[0].toFixed(1)+':'+goal[1].toFixed(1);
  if(a.pathKey!==key||!a.path){
    a.pathKey=key;a.pi=0;
    a.path=onFloor(a.floor,function(){return findPath([a.x,a.z],goal,.27);});
  }
  while(a.pi<a.path.length&&Math.hypot(a.path[a.pi][0]-a.x,a.path[a.pi][1]-a.z)<(a.pi===a.path.length-1?.07:.16))a.pi++;
  if(a.pi>=a.path.length){a.path=null;return true;}
  var w=a.path[a.pi],dx=w[0]-a.x,dz=w[1]-a.z,d=Math.hypot(dx,dz),t=turnBy(a,Math.atan2(dx,dz),4.2,dt);
  a.turned+=t.turned;
  if(t.gap<1.1){
    var step=Math.min(d,speed*dt*Math.cos(t.gap));
    var nx=a.x+dx/d*step,nz=a.z+dz/d*step;
    if(ROMP&&inTheWay(a,nx,nz)){
      /* a step to the side instead: the nearest turn that does not close in */
      var h=Math.atan2(dx,dz),sides=[.8,-.8,1.4,-1.4,2.0,-2.0];
      for(var si=0;si<sides.length;si++){
        var sx=a.x+Math.sin(h+sides[si])*step,sz=a.z+Math.cos(h+sides[si])*step;
        if(!inTheWay(a,sx,sz)&&!crowdsJolly(a,sx,sz)&&onFloor(a.floor,function(){return isFree(sx,sz,.2);})){a.x=sx;a.z=sz;a.moved+=step;break;}
      }
      return false;
    }
    if(!crowds(a,nx,nz)){a.x=nx;a.z=nz;a.moved+=step;a.crowdT=0;}
    else if((a.crowdT=(a.crowdT||0)+dt)>.5){
      a.crowdT=0;
      var way=onFloor(a.floor,function(){return detourPath(a,a.floor,goal);});
      if(way.length){a.path=way;a.pi=0;}
    }
  }
  return false;
}
/* Jolly is close to the mouth of this stretch and about to take it */
function jollyWants(lower){
  if(state.phase!=='walk'||state.action==='wander'||!state.spot)return false;
  var goal=spotFloor(state.spot);
  if(goal===resFloor||(goal>resFloor?resFloor:resFloor-1)!==lower)return false;
  var m=goal>resFloor?STAIR_U:STAIR_D;
  return Math.hypot(residentPos.x-m[0],residentPos.z-m[1])<3;
}
/* Jolly or the puppy stands where the stair comes out */
function exitHeld(f,p){
  if(resFloor===f&&state.phase!=='stairs'&&Math.hypot(residentPos.x-p[0],residentPos.z-p[1])<.6)return true;
  return dogState.floor===f&&dogState.wy===null&&Math.hypot(dogState.x-p[0],dogState.z-p[1])<.6;
}
/* one step towards (goal on floor goalF), by the stair when it is another floor */
function petStep(a,goalF,goal,speed,dt){
  if(a.stair){
    var st=a.stair,go=rushing()?2.4:Math.min(speed,1.2);
    st.s+=st.dir*go*dt;a.moved+=go*dt;
    var p=stairPos(st.s),q=stairPos(st.s+st.dir*.15),o=stairPos(st.s-st.dir*.15);
    a.x=p.x;a.z=p.z;a.wy=FY[st.lower]+FLOOR_TOP+p.y;a.floor=p.y>2.4?st.lower+1:st.lower;
    turnBy(a,st.dir>0?p.h:p.h+Math.PI,6,dt);
    a.slope=Math.atan2(q.y-o.y,.3);
    if(st.dir>0?st.s>=STAIR_LEN:st.s<=0){a.stair=null;a.wy=null;a.slope=0;a.path=null;}
    return false;
  }
  a.slope=0;
  if(a.floor!==goalF){
    var dir=goalF>a.floor?1:-1,lower=dir>0?a.floor:a.floor-1,mouth=dir>0?STAIR_U:STAIR_D;
    var other=a===dogState?catState:dogState;
    if((state.stair&&state.stair.lower===lower)||onSection(other,lower)||(a===catState&&(jollyWants(lower)||exitHeld(dir>0?lower+1:lower,dir>0?STAIR_D:STAIR_U)))){
      /* the stretch is taken: wait well away from its mouth */
      var key=a.floor+':'+dir;
      if(!a.waitSpot||a.waitKey!==key){
        a.waitKey=key;
        a.waitSpot=freeSpotNear(a.floor,mouth[0],mouth[1],1.0,1.8,function(x,z){return other.floor!==a.floor||Math.hypot(x-other.x,z-other.z)>.6;});
      }
      if(a.waitSpot)walkPath(a,a.waitSpot,speed,dt);
      return false;
    }
    a.waitSpot=null;
    if(walkPath(a,mouth,speed,dt))a.stair={dir:dir,lower:lower,s:dir>0?0:STAIR_LEN};
    return false;
  }
  return walkPath(a,goal,speed,dt);
}
/* ---- the puppy at Jolly's heel: one metre behind on the track ---- */
function dogHeel(dt){
  var ds=dogState,walking=state.phase==='walk'||state.phase==='stairs',n=trail.length;
  if(!n)return;
  var end=trail[n-1].s,target=end-1.0;
  if(ds.ts!==null&&(ds.ts<trail[0].s||ds.stair))ds.ts=null;
  if(ds.ts===null){
    if(!ds.stair){
      /* join the track where it passes close by */
      for(var i=n-1;i>=0;i--){
        var q=trail[i];
        if(q.f===ds.floor&&!q.st&&q.s<=end-.6&&q.s>=end-2.0&&Math.hypot(q.x-ds.x,q.z-ds.z)<.6){ds.ts=q.s;ds.off=[ds.x-q.x,ds.z-q.z];break;}
      }
    }
    if(ds.ts===null){
      if(state.phase==='walk'&&!ds.stair&&ds.wy===null&&ds.floor===resFloor){
        /* out in front but off the way: wait there, facing Jolly, until Jolly has gone by */
        var bx=residentPos.x-ds.x,bz=residentPos.z-ds.z,bd=Math.hypot(bx,bz),route=walkPoly(0);
        if(bd<=3&&-(bx*Math.sin(residentRotY)+bz*Math.cos(residentRotY))>.5*bd&&(!route.length||polyDist(ds.x,ds.z,route)>.75)){
          var w=turnBy(ds,Math.atan2(bx,bz),4.2,dt);ds.turned+=w.turned;return;
        }
      }
      var j=n-1;
      while(j>0&&(trail[j].s>Math.max(trail[0].s,target)||trail[j].st))j--;
      var aim=trail[j];
      petStep(ds,aim.f,[aim.x,aim.z],rushing()?2.0:1.5,dt);
      return;
    }
  }
  var here=trailAt(ds.ts),gap=end-ds.ts,speed;
  if(walking)speed=clamp((state.walkSpeed||0)+(gap-1.0)*2,0,rushing()?2.0:1.4);
  else speed=here.st?.8:0; /* never sits down on the stair */
  var next=Math.max(ds.ts,Math.min(walking?end-.6:end,ds.ts+speed*dt));
  var p=trailAt(next),ahead=trailAt(Math.min(end,next+.12)),back=trailAt(Math.max(trail[0].s,next-.12));
  var ol=Math.hypot(ds.off[0],ds.off[1]),ok=ol>.001?Math.max(0,ol-.8*dt)/ol:0;
  ds.off=[ds.off[0]*ok,ds.off[1]*ok];
  ds.moved+=next-ds.ts;ds.ts=next;
  ds.x=p.x+ds.off[0];ds.z=p.z+ds.off[1];ds.floor=p.f;
  ds.wy=p.st?p.wy:null;
  var hx=ahead.x-back.x,hz=ahead.z-back.z;
  if(Math.hypot(hx,hz)>.02){var t=turnBy(ds,Math.atan2(hx,hz),4.2,dt);ds.turned+=t.turned;}
  ds.slope=p.st?Math.atan2(ahead.wy-back.wy,Math.max(.05,Math.hypot(hx,hz))):0;
}
/* movement while heeling or catching up; returns false when the usual movement applies */
function dogTravel(dt){
  var ds=dogState,walking=state.phase==='walk'||state.phase==='stairs';
  ds.aside=Math.max(0,(ds.aside||0)-dt);
  if(state.phase==='walk'&&(state.stallT>(rushing()?.35:.8)||state.blockT>(rushing()?.35:.8)))ds.aside=1.5;
  if(!ds.esc&&ds.mode!=='joint'&&state.phase==='walk'&&state.stallT>(rushing()?1:2)&&ds.floor===resFloor&&!ds.stair&&ds.wy===null){
    /* still held up: walk to a clear place, over whatever it has strayed into */
    var way=walkPoly(0),far=function(x,z){return Math.hypot(x-residentPos.x,z-residentPos.z)>=1.1;};
    ds.esc=freeSpotNear(ds.floor,ds.x,ds.z,.6,2.4,function(x,z){return far(x,z)&&(!way.length||polyDist(x,z,way)>=.8);})||
      freeSpotNear(ds.floor,ds.x,ds.z,.6,2.4,far);
    if(ds.esc){ds.escT=0;ds.mode='follow';ds.t=0;ds.dur=16;ds.path=null;ds.dest=null;ds.ts=null;}
  }
  if(ds.esc){
    ds.escT+=dt;
    if(state.phase!=='walk'||ds.mode!=='follow'||ds.escT>6||walkPath(ds,ds.esc,rushing()?1.8:1.2,dt)){ds.esc=null;ds.path=null;ds.ts=null;}
    else{ds.wy=null;ds.slope=0;return true;}
  }
  if(ds.mode!=='joint'){
    var level=ds.wy===null||ds.wy<FY[ds.floor]+FLOOR_TOP+.15; /* not up the stair: at its foot or head it can still step aside */
    var onTrack=ds.mode==='heel'&&ds.ts!==null&&trail.length>0&&trail[trail.length-1].s-ds.ts<=2.0;
    /* in a hurry the puppy is sent off the route at once, even while
       heeling and still far ahead, instead of crossing Jolly's path */
    var ahead=walking&&!ds.stair&&level&&ds.floor===resFloor&&state.phase==='walk'&&(rushing()?dogAheadOnRoute():!(onTrack&&!(ds.aside>0))&&(ds.aside>0||((ds.mode==='follow'||Math.hypot(ds.x-residentPos.x,ds.z-residentPos.z)<1.3)&&dogAheadOnRoute())));
    if(walking&&ahead){
      /* out in front: get off the route first and fall in behind once Jolly has passed */
      if(ds.mode!=='follow'){ds.mode='follow';ds.t=0;ds.dur=16;ds.ts=null;ds.anchorX=residentPos.x;ds.anchorZ=residentPos.z;}
      ds.wy=null;ds.slope=0;ds.run=true;
      if(!dogHasAsideDest()&&!dogMoveAside()&&ds.aside>0&&(!ds.dest||ds.arrived||ds.gaveUp))dogStepAway();
      return false;
    }
    if(walking&&ds.mode!=='heel'){ds.mode='heel';ds.ts=null;ds.path=null;ds.t=0;}
    var onSteps=!!ds.stair||ds.wy!==null;
    if(!walking){
      if(ds.mode==='heel'&&!onSteps){
        ds.ts=null;ds.path=null;
        if(ds.floor===resFloor){ds.mode='sit';dogDecide();return false;}
        ds.mode='catch';
      }
      if(ds.mode!=='catch'&&ds.floor!==resFloor&&!onSteps){ds.mode='catch';ds.path=null;}
      if(ds.mode==='catch'&&ds.floor===resFloor&&!onSteps){ds.mode='sit';ds.path=null;dogDecide();return false;}
    }
  }
  if(ds.mode==='romp'){rompDog(dt);return true;}
  var waiting=ds.mode==='joint'&&joint.waitDog;
  if(ds.mode!=='heel'&&ds.mode!=='catch'&&!waiting)return false;
  if(ds.mode==='heel'&&(walking||ds.ts!==null))dogHeel(dt);
  else petStep(ds,resFloor,behindJolly(),rushing()?2.0:1.3,dt);
  return true;
}
function behindJolly(){
  return[residentPos.x-Math.sin(residentRotY)*.8,residentPos.z-Math.cos(residentRotY)*.8];
}
/* what a joint activity starts with, once the puppy is there */
function jointBegin(){
  joint.waitDog=false;
  if(dogCommand)dogCommand('jointStart');
  /* a ball that lies away from Jolly is fetched by the puppy (nothing moves it by itself) */
  if(joint.kind==='play'&&(joint.ball==='rest'||joint.ball==='home')&&
     Math.hypot(ballProp.position.x-BALL_HOME.x,ballProp.position.z-BALL_HOME.z)>.15&&
     /* right beside Jolly, where the puppy has no room, Jolly picks it up */
     (dogBallStand(ballProp.position.x,ballProp.position.z)||Math.hypot(ballProp.position.x-residentPos.x,ballProp.position.z-residentPos.z)>.75))dogFetchBall();
}
/* The destination is decided once per state; the route is computed once. */
function setDogDest(x,z,face,ignore){
  var ds=dogState;
  ignore=(ignore||[]).slice();
  /* if the puppy is currently inside its bed/bowl collider, let it
     walk out instead of being trapped by its own furniture */
  [DOG_BED_BOX,DOG_WATER_BOX,DOG_FOOD_BOX].forEach(function(c){
    if(COLLIDERS.indexOf(c)>=0&&distToCollider(ds.x,ds.z,c)<DOG_R&&ignore.indexOf(c)<0)
      ignore.push(c);
  });
  ds.dest={x:x,z:z,face:(face===undefined?null:face),ignore:ignore};
  ds.path=avoidAvatar(findPath([ds.x,ds.z],[x,z],.26),[ds.x,ds.z],ds.dest.ignore);
  ds.pathI=0;ds.arrived=false;ds.repaths=0;ds.gaveUp=false;ds.via=null;
  ds.stuckT=0;ds.stuckX=ds.x;ds.stuckZ=ds.z;
}
/* route to the destination through a point behind it, so the puppy arrives already facing its final heading
   (it never has to turn on the spot beside the resident) */
function dogRouteVia(vx,vz){
  var ds=dogState,d=ds.dest;
  if(!d||!dogFree(vx,vz,d.ignore))return;
  var a=avoidAvatar(findPath([ds.x,ds.z],[vx,vz],.26),[ds.x,ds.z],d.ignore);
  var b=avoidAvatar(findPath([vx,vz],[d.x,d.z],.26),[vx,vz],d.ignore);
  ds.path=a.concat(b);ds.pathI=0;ds.via=[vx,vz];
}
/* a new route from `from` to the present destination, still by the point before it when that has not been reached */
function dogPlan(from,dest){
  var ds=dogState,to=[dest.x,dest.z];
  if(!ds.via)return avoidAvatar(findPath(from,to,.26),from,dest.ignore);
  return avoidAvatar(findPath(from,ds.via,.26),from,dest.ignore).concat(avoidAvatar(findPath(ds.via,to,.26),ds.via,dest.ignore));
}
function dogSitSpot(){
  /* by Jolly: straight behind first, then behind to a side, beside, and only then in front */
  var fx=Math.sin(residentRotY),fz=Math.cos(residentRotY);
  var rx=fz,rz=-fx;
  var cands=[[-fx*1.0,-fz*1.0],[-fx*.83+rx*.56,-fz*.83+rz*.56],[-fx*.83-rx*.56,-fz*.83-rz*.56],
             [rx*.9,rz*.9],[-rx*.9,-rz*.9],[fx*1.0+rx*.75,fz*1.0+rz*.75],[fx*1.0-rx*.75,fz*1.0-rz*.75],
             [rx*.88+fx*.3,rz*.88+fz*.3],[-rx*.88+fx*.3,-rz*.88+fz*.3],
             [fx*1.25+rx*.5,fz*1.25+rz*.5],[fx*1.25-rx*.5,fz*1.25-rz*.5],
             [fx*1.0,fz*1.0],[rx*1.25+fx*.35,rz*1.25+fz*.35],
             [-rx*1.25+fx*.35,-rz*1.25+fz*.35],[fx*1.45,fz*1.45]];
  for(var i=0;i<cands.length;i++){
    var tx=residentPos.x+cands[i][0],tz=residentPos.z+cands[i][1];
    var fc=Math.atan2(residentPos.x-tx,residentPos.z-tz);
    if(CATPLAY&&CATPLAY.on&&curF===1&&Math.hypot(tx-1.9,tz-2.57)<.8)continue;
    if(dogFree(tx,tz,null,{x:tx,z:tz,face:fc})&&!(avatarOnFloor()&&walkerTooClose(tx,tz,fc)))
      return{x:tx,z:tz,face:fc};
  }
  return{x:dogState.x,z:dogState.z,face:dogState.rotY};
}
function dogDecide(){
  var ds=dogState;
  ds.t=0;ds.logged=false;ds.run=false;
  var r=Math.random(),mode;
  /* while Jolly stays put: mostly sit or lie; a drink only downstairs, the bed only when Jolly sleeps */
  if(state.action==='sleep'&&state.phase==='action'&&resFloor===2&&ds.floor===2)mode='bed';
  else if(resFloor===0&&ds.floor===0&&state.phase==='action'&&r<.2)mode='drink';
  else mode=r<.68?'sit':'lie';
  /* by the desk during a task: first sits looking up, then lies down */
  if(task.on&&task.phase==='work'){mode=task.dogSat?'lie':'sit';task.dogSat=true;}
  ds.mode=mode;
  ds.dur=mode==='bed'?rand(18,32):mode==='drink'?rand(7,10):
         mode==='lie'?rand(12,20):mode==='wander'?rand(14,20):rand(10,18);
  if(mode==='sit'||mode==='lie'){
    var sp=dogSitSpot();setDogDest(sp.x,sp.z,sp.face);
  }else if(mode==='bed'){
    setDogDest(DOG_BED.x,DOG_BED.z,null,[DOG_BED_BOX]);
  }else if(mode==='drink'){
    setDogDest(DOG_BOWL.x-.52,DOG_BOWL.z,Math.PI/2,[DOG_WATER_BOX]);
  }
}
/* ---- joint activity driver (resident pose reads joint.phase) ---- */
/* spots beside a seated resident: right side, same facing */
function sideOf(px,pz,rot,lat,fwd){
  return{x:px+Math.cos(rot)*lat+Math.sin(rot)*fwd,z:pz-Math.sin(rot)*lat+Math.cos(rot)*fwd,face:rot};
}
var PLAY_FRONT={x:1.78,z:-0.155,face:Math.atan2(0.9-1.78,-0.35+0.155)};
var DOG_NOSE_LEVEL=(.2+(-.014*Math.sin(-.03)+.162*Math.cos(-.03)))*DOG_SCALE; /* centre -> muzzle tip, head level */
var PLAY_SIDE={x:1.425,z:-.265,face:-.74}; /* in front of Jolly, turned toward the left hand's side */
var PLAY_BALL={x:3.6,z:-0.3};
var PET_SPOT=(function(){var p=sideOf(.15,2.35,1.3,-.053,.592);p.face=1.3+2.04;return p;})();
var EAT_SPOT={x:3.90,z:-1.22,face:Math.atan2(4.12-3.90,-1.75+1.22)};
var FEED_PET=EAT_SPOT; /* stroked where it ate, in front of Jolly */
function jointLog(key,text){
  if(!joint.logged[key]){joint.logged[key]=true;addLog(text);}
}
/* a ball in the left hand: its centre sits 2 cm under the hand point (the hand rests on top of it) */
var _hbv=new THREE.Vector3(),_hbw=new THREE.Vector3(),_hbw2=new THREE.Vector3();
function heldBallWorld(out){
  _hbv.copy(armL.handPos);_hbv.y-=.02;
  out.copy(_hbv);body.localToWorld(out);return out;
}
function handWorld(lx,ly,lz){
  var c=Math.cos(residentRotY),sn=Math.sin(residentRotY);
  lx*=RESIDENT_SCALE;ly*=RESIDENT_SCALE;lz*=RESIDENT_SCALE;
  return new THREE.Vector3(residentPos.x+lx*c+lz*sn,
    residentPos.y+ly,residentPos.z-lx*sn+lz*c);
}
dogCommand=function(cmd){
  var ds=dogState;
  if(cmd==='release'){ds.mode='sit';ds.t=0;ds.dur=rand(8,14);
    /* a puppy right beside Jolly walks away while Jolly is still getting up */
    if(Math.hypot(ds.x-residentPos.x,ds.z-residentPos.z)<.75&&dogStepAway())return;
    var sp=dogSitSpot();setDogDest(sp.x,sp.z,sp.face);return;}
  if(cmd!=='jointStart')return;
  ds.mode='joint';ds.t=0;ds.logged=false;ds.run=false;
  if(joint.kind==='play')setDogDest(PLAY_FRONT.x,PLAY_FRONT.z,PLAY_FRONT.face,[-1]);
  else if(joint.kind==='feed')setDogDest(2.7,-1.1,Math.atan2(3.54-2.7,-1.75+1.1),[-1]);
  else if(joint.kind==='pet'){setDogDest(PET_SPOT.x,PET_SPOT.z,PET_SPOT.face,[-1]);dogRouteStraight(PET_SPOT.x,PET_SPOT.z,PET_SPOT.face,.45);}
};
/* ball: held / flying / physics (falls and bounces) / carried / at rest */
var ballPhys={vy:0};
function stepBallPhys(dt){
  var p=ballProp.position,rest=ballRest(p.x,p.z);
  ballPhys.vy-=9.8*dt;p.y+=ballPhys.vy*dt;
  ballProp.rotation.x+=dt*3;
  if(p.y<=rest){
    p.y=rest;
    if(ballPhys.vy<-.5)ballPhys.vy=-ballPhys.vy*.38;
    else{ballPhys.vy=0;joint.ball='rest';}
  }
}
/* the thrown ball along its arc; it goes on to the landing even when the game is broken off */
function stepBallFlight(dt){
  joint.ballT+=dt/.85;
  var bt=clamp(joint.ballT,0,1);
  /* leaves the hand with a gentle start (no sudden jump in speed), then flies on its arc */
  var be=(bt<.1?bt*bt/.2:bt-.05)/.95;
  ballProp.position.lerpVectors(joint.ballFrom,joint.ballTo,be);
  ballProp.position.y=lerp(joint.ballFrom.y,joint.ballTo.y,be)+Math.sin(be*Math.PI)*.8;
  ballProp.rotation.x+=dt*9;
  if(bt>=1){ballPhys.vy=-2.9;joint.ball='phys';} /* lands and bounces twice */
}
/* the walking grid follows the ball whenever it comes to rest or is taken up */
function syncBallProp(){
  var b=joint.ball,p=ballProp.position,changed;
  if(b==='rest'||b==='home'){
    var fp=BALL_PROP;
    if(fp.r>0&&Math.abs(fp.x-p.x)<.02&&Math.abs(fp.z-p.z)<.02)return;
    changed=setBallProp(p.x,p.z,BALL_KEEP,.28);
  }else if(b==='held'||b==='carried'||b==='flying')changed=setBallProp(p.x,p.z,0,0);
  if(changed&&state.phase==='walk'&&state.path&&state.pathI<state.path.length)routeToSpot();
}
/* the route to the present spot; where only the ball shuts the way, its keep-out is drawn in */
function routeToSpot(){
  if(state.spot.here){state.path=[];state.pathI=0;return;} /* put down where Jolly is: no walk */
  var goalF=state.action==='wander'?resFloor:spotFloor(state.spot);
  var snug=goalF===resFloor&&state.spot.snug;
  var from=[residentPos.x,residentPos.z],to=goalF===resFloor?(snug?state.spot.pre:state.spot.approach):goalF>resFloor?STAIR_U:STAIR_D,fp=curF===1?BALL_PROP:NO_PROP;
  if(fp.r>0&&fp.r<BALL_KEEP_NEAR)setBallProp(fp.x,fp.z,BALL_KEEP_NEAR,fp.rd);
  var path=findPath(from,to),end=path[path.length-1];
  if(fp.r>BALL_KEEP_NEAR&&(!end||Math.hypot(end[0]-to[0],end[1]-to[1])>.05||(Math.hypot(to[0]-fp.x,to[1]-fp.z)>fp.r&&!segmentClear(path.length>1?path[path.length-2]:from,end,BODY_R-.02)))){
    setBallProp(fp.x,fp.z,BALL_KEEP_NEAR,fp.rd);
    path=findPath(from,to);
  }
  /* a gap that is wide enough can still fall between the cells of the walking grid: look again with the least room the body needs,
     then with the ball just clear of the feet, at last right beside it; a route that ends short of the spot would make Jolly jump the rest of the way */
  [BALL_KEEP_NEAR,.27,.12].forEach(function(keep){
    end=path[path.length-1];
    if(end&&Math.hypot(end[0]-to[0],end[1]-to[1])<=.05)return;
    if(fp.r>0)setBallProp(fp.x,fp.z,keep,fp.rd);
    var usualGrid=gridBlocked;gridBlocked=buildGrid(BODY_R-.02);
    path=findPath(from,to);gridBlocked=usualGrid;
  });
  /* the detour round the puppy is taken only where it does not lead over a thing on the floor */
  var round=avoidDogPath(path,from);
  if(round.length>path.length){
    for(var i=1;i<round.length;i++)if(!segmentClear(round[i-1],round[i],BODY_R-.02)){round=path;break;}
  }
  if(mugGrip){
    var usual=gridBlocked;gridBlocked=buildGrid(CARRY_R+.02);
    var wide=findPath(from,to,CARRY_R),we=wide[wide.length-1];
    gridBlocked=usual;
    if(we&&Math.hypot(we[0]-to[0],we[1]-to[1])<.05)round=wide;
  }
  if(snug)round=round.concat([state.spot.approach]);
  state.path=round;state.pathI=0;
}
function updateBall(dt){
  var b=joint.ball;
  if(b==='phys')stepBallPhys(dt);
  else if(b==='flying'&&!(joint.kind==='play'&&joint.phase==='throw'))stepBallFlight(dt);
  syncBallProp();
}
/* held in the mouth: the ball sits just in front of the muzzle and goes wherever the head goes
   (it only rises out of its place with the head, so it never jumps) */
var _nw=new THREE.Vector3(),_cfv=new THREE.Vector3();
var DOG_GRAB_PITCH=.95;
function updateCarriedBall(dt){
  if(joint.ball!=='carried')return;
  var ds=dogState;
  dogNose.getWorldPosition(_nw);
  var fx=Math.sin(ds.rotY),fz=Math.cos(ds.rotY);
  var mx=_nw.x+fx*.1,my=_nw.y-.06,mz=_nw.z+fz*.1;
  joint.carry=Math.min(1,joint.carry+dt/joint.carryDur);
  var ce=easeInOut(joint.carry);
  /* the starting point of the lift is fixed to the puppy (not to the floor), so the ball stays right at the mouth while the puppy sets off */
  dog.updateMatrixWorld(true);
  var cf=joint.carryFromL?dog.localToWorld(_cfv.copy(joint.carryFromL)):joint.carryFrom;
  ballProp.position.set(lerp(cf.x,mx,ce),lerp(cf.y,my,ce),lerp(cf.z,mz,ce));
  ballProp.rotation.x+=dt*2;
}
/* horizontal distance from the puppy's centre to its nose while the head is lowered to the floor */
var DOG_GRAB_REACH=(function(){
  var hp=DOG_GRAB_PITCH,c=Math.cos(hp),sn=Math.sin(hp);
  return (.2+(-.014*sn+.162*c))*DOG_SCALE;
})();
/* where the puppy can stand with its muzzle over the ball and its body clear of Jolly: the far side of the ball first; null when there is none */
function dogBallStand(bx,bz){
  var a0=Math.atan2(bx-residentPos.x,bz-residentPos.z);
  for(var i=0;i<16;i++){
    var a=a0+(i%2?1:-1)*Math.ceil(i/2)*Math.PI/8;
    /* stop where the lowered muzzle ends up right above the ball */
    var cx=bx+Math.sin(a)*DOG_GRAB_REACH,cz=bz+Math.cos(a)*DOG_GRAB_REACH,face=Math.atan2(bx-cx,bz-cz);
    if(avatarOnFloor()&&(Math.hypot(cx-residentPos.x,cz-residentPos.z)<.75||dogCapDist(residentPos.x,residentPos.z,cx,cz,face)<.46))continue;
    if(dogFree(cx,cz,null))return{x:cx,z:cz,face:face};
  }
  return null;
}
/* to (x,z) facing `face`: the last stretch is walked straight, so the puppy does not turn on the spot there */
function dogRouteStraight(x,z,face,back){
  var vx=x-Math.sin(face)*back,vz=z-Math.cos(face)*back,dx=vx-residentPos.x,dz=vz-residentPos.z,d=Math.hypot(dx,dz);
  if(d<.8&&d>.001){vx=residentPos.x+dx/d*.8;vz=residentPos.z+dz/d*.8;}
  dogRouteVia(vx,vz);
}
/* the puppy runs to a ball and stops one muzzle-length short of it */
function dogRunToBall(bx,bz){
  var cd=dogBallStand(bx,bz)||{x:bx,z:bz,face:Math.atan2(bx-dogState.x,bz-dogState.z)};
  setDogDest(cd.x,cd.z,cd.face);
  dogRouteStraight(cd.x,cd.z,cd.face,.45);
}
/* a ball lying away from Jolly: the puppy fetches it the way it fetches a thrown ball (run, pick up, bring it to Jolly's side); this does not count as a round */
function dogFetchBall(){
  var ds=dogState;
  joint.ballTo.copy(ballProp.position);
  joint.phase='chase';joint.t=0;joint.grabT=0;joint.retry=0;joint.cycles--;
  ds.mode='joint';ds.run=true;
  dogRunToBall(ballProp.position.x,ballProp.position.z);
}
function updateJoint(dt){
  var ds=dogState;
  updateBall(dt);
  if(!joint.kind)return;
  joint.t+=dt;
  if(joint.kind==='play'){
    if(joint.phase==='pick'){
      /* right after the stroking: stay up until the puppy has stepped away */
      if(joint.t<=dt+1e-9){if(joint.t>1e-8)joint.pickWait=0;}
      if(joint.cycles>0&&!joint.ballBack&&joint.pickWait<2.5&&Math.hypot(ds.x-residentPos.x,ds.z-residentPos.z)<.8){joint.pickWait+=dt;joint.t=2e-9;}
      /* bend down, take the ball from the floor, bring it up */
      if(joint.t>.55&&(joint.ball==='rest'||joint.ball==='home')&&(!armL.handPos||heldBallWorld(_hbw2).distanceTo(ballProp.position)<.06))
        joint.ball='held'; /* the left hand is on the ball: from here on it stays with the hand */
      else if(joint.t>2.5&&!joint.ballBack&&(joint.ball==='rest'||joint.ball==='home')&&armL.handPos){
        /* the ball is out of reach (left lying far away): it is never taken from a distance; the puppy brings it beside Jolly first */
        joint.ballBack=true;
        dogFetchBall();
      }
      if(joint.t>1.3&&joint.ball==='held'){joint.phase='call';joint.t=0;}
    }else if(joint.phase==='call'){
      if(joint.ball==='held'&&((ds.arrived&&joint.t>1.2)||joint.t>9)){
        joint.phase='throw';joint.t=0;
        jointLog('throw','ボールを投げました');
      }
    }else if(joint.phase==='throw'){
      if(joint.t>=.58&&joint.ball==='held'){
        joint.ball='flying';joint.ballT=0;
        joint.ballFrom.copy(ballProp.position);
        var btx=PLAY_BALL.x+rand(-.12,.12),btz=PLAY_BALL.z+rand(-.15,.15);
        joint.ballTo.set(btx,ballRest(btx,btz),btz);
      }
      if(joint.ball==='flying'){
        stepBallFlight(dt);
        if(joint.ball==='phys'){
          joint.phase='chase';joint.t=0;joint.retry=0;
          ds.run=true;
          dogRunToBall(joint.ballTo.x,joint.ballTo.z);
        }
      }
    }else if(joint.phase==='chase'){
      /* arrived: the head goes down for 0.3 s, then the ball comes up in the mouth */
      if(ds.arrived&&joint.ball!=='phys'&&ds.dest&&Math.abs(angleDiff(ds.rotY,ds.dest.face))<.3)joint.grabT+=dt;else joint.grabT=0;
      dogNose.getWorldPosition(_nw);
      var gdist=Math.hypot(_nw.x-ballProp.position.x,_nw.z-ballProp.position.z);
      if(joint.t>10&&(joint.grabT===0||gdist>=.3)){
        /* not there yet: the way is planned again; the ball is taken only with the muzzle on it (after a few tries the game ends and the ball stays) */
        joint.t=0;joint.retry++;
        if(joint.retry>2){joint.done=true;joint.kind=null;joint.phase='';ds.run=false;}
        else dogRunToBall(ballProp.position.x,ballProp.position.z);
      }else if(joint.grabT>=.3&&gdist<.3){
        joint.ball='carried';joint.carry=0;joint.carryFrom=ballProp.position.clone();dog.updateMatrixWorld(true);joint.carryFromL=gdist<.7?dog.worldToLocal(ballProp.position.clone()):null;
        joint.carryDur=clamp(Math.max(.3,gdist/1.2),.3,2);
        joint.phase='return';joint.t=0;joint.grabT=0;joint.retry=0;
        setDogDest(PLAY_SIDE.x,PLAY_SIDE.z,PLAY_SIDE.face,[-1]);
        dogRouteStraight(PLAY_SIDE.x,PLAY_SIDE.z,PLAY_SIDE.face,.75);
      }
    }else if(joint.phase==='return'){
      /* wait until the puppy has also turned to face the way it will drop the ball */
      var there=ds.arrived&&ds.speed<.05&&Math.abs(angleDiff(ds.rotY,PLAY_SIDE.face))<.1&&Math.hypot(ds.x-PLAY_SIDE.x,ds.z-PLAY_SIDE.z)<.2;
      if(!there&&joint.t>10&&joint.retry<2){
        joint.t=0;joint.retry++;
        setDogDest(PLAY_SIDE.x,PLAY_SIDE.z,PLAY_SIDE.face,[-1]);
        dogRouteStraight(PLAY_SIDE.x,PLAY_SIDE.z,PLAY_SIDE.face,.75);
      }else if(there||joint.t>10){
        joint.phase='pet';joint.t=0;ds.run=false;
        /* the puppy opens its mouth: the ball drops straight down and settles on the floor beside Jolly */
        updateCarriedBall(0);
        ballPhys.vy=0;joint.ball='phys';
        jointLog('return','子犬がボールを持ってきました');
      }
    }else if(joint.phase==='pet'){
      if(joint.t>3.4){
        joint.cycles++;
        if(joint.cycles>=2){joint.done=true;joint.kind=null;joint.phase='';}
        else{
          joint.phase='pick';joint.t=0;joint.ballBack=false;
          setDogDest(PLAY_FRONT.x,PLAY_FRONT.z,PLAY_FRONT.face,[-1]);
        }
      }
    }
  }else if(joint.kind==='feed'){
    if(joint.phase==='pour'){
      var pp=smoothstep(.2,.45,joint.t/3.2);
      kibble.scale.setScalar(lerp(joint.left,1,pp));
      if(joint.t>3.2){
        joint.phase='call';joint.t=0;
        setDogDest(EAT_SPOT.x,EAT_SPOT.z,EAT_SPOT.face,[DOG_FOOD_BOX,-1]);dogRouteVia(3.75,-.80);
      }
    }else if(joint.phase==='call'){
      if((ds.arrived&&joint.t>.6)||joint.t>10){
        joint.phase='eat';joint.t=0;
        jointLog('eat','子犬が餌を食べています');
      }
    }else if(joint.phase==='eat'){
      kibble.scale.setScalar(Math.max(.25,1-joint.t/9*.75));
      if(joint.t>6.5){joint.phase='pet';joint.t=0;joint.petOn=false;joint.arrT=0;
        jointLog('pet','子犬の頭をなでました');}
    }else if(joint.phase==='pet'){
      /* the stroking starts when the puppy has sat down in front of Jolly and lasts about 3 s */
      if(ds.arrived){joint.petOn=true;joint.arrT+=dt;}
      if(joint.arrT>3||joint.t>18){joint.done=true;joint.kind=null;joint.phase='';joint.petOn=false;}
    }
  }else if(joint.kind==='pet'){
    if(joint.phase==='settle'){
      if((ds.arrived&&joint.t>1)||joint.t>9){
        joint.phase='pet';joint.t=0;
        jointLog('pet','子犬が寄り添っています');
      }
    }else if(joint.phase==='pet'){
      if(joint.t>11){joint.done=true;joint.kind=null;joint.phase='';}
    }
  }
}
/* push the puppy out of the walker's way; if furniture is behind it, slide sideways */
function nudgeDog(ux,uz,amount,left){
  /* only along the way the puppy faces (it never slides sideways); what is missing, the resident waits for */
  var fx=Math.sin(dogState.rotY),fz=Math.cos(dogState.rotY),most=Math.min(.015,left),d=clamp(Math.min(amount,.015)*(ux*fx+uz*fz),-most,most);
  var nx=dogState.x+fx*d,nz=dogState.z+fz*d;
  if(!dogFree(nx,nz,[-1]))return left;
  dogState.x=nx;dogState.z=nz;return left-Math.abs(d);
}
/* Keeping the puppy's body out of Jolly's: its path and its paws stay as they are; only where the fur of the two would
   run into each other the puppy leans its body away, draws its head aside and turns its muzzle off. */
var dogLean={x:0,z:0,hx:0,hz:0,yaw:0,tail:0,leg:[[0,0],[0,0],[0,0],[0,0]]};
var DOG_LEAN_BALLS={ /* [x,y,z,radius] in the part's own space */
  torso:[[0,.235,.115,.108],[0,.205,.03,.125],[0,.205,-.085,.12],[0,.33,-.2,.04]],
  head:[[0,0,0,.134],[0,-.035,.085,.062],[-.11,-.035,-.012,.05],[.11,-.035,-.012,.05],[-.12,-.105,-.012,.042],[.12,-.105,-.012,.042]],
  muzzle:[[0,-.038,.095,.056],[0,-.014,.142,.026]],
  leg:[[0,-.128,.016,.052],[0,-.05,0,.052]],
  tail:[[0,.095,-.045,.075],[0,.05,-.02,.045]]};
var _dlP=new THREE.Vector3(),_dlA=new THREE.Vector3(),_dlB=new THREE.Vector3();
/* how far the deepest of these balls is inside Jolly (with a small margin), and the way out (in the puppy's own units) */
function dogLeanNeed(part,balls){
  var best=0,ox=0,oz=0;
  part.updateWorldMatrix(true,false);
  for(var i=0;i<balls.length;i++){
    var b=balls[i];
    _dlP.set(b[0],b[1],b[2]).applyMatrix4(part.matrixWorld);body.worldToLocal(_dlP);
    var r=b[3]*DOG_SCALE/RESIDENT_SCALE,h=Math.hypot(_dlP.x,_dlP.z);
    if(h>.32+r||h<1e-4)continue;
    var ux=_dlP.x/h,uz=_dlP.z/h,q=Math.hypot(ux/1.06,uz/.88),deep=-1;
    for(var k=-4;k<=4;k++){
      var dy=r*k/4,y=_dlP.y+dy;
      if(y<-.36||y>.5)continue;
      var pr=0;
      for(var j=1;j<lathePts.length;j++){var a=lathePts[j-1],c=lathePts[j];if(y>=a.y&&y<=c.y){pr=a.x+(c.x-a.x)*(y-a.y)/(c.y-a.y||1);break;}}
      deep=Math.max(deep,pr/q+Math.sqrt(r*r-dy*dy)-h);
    }
    var need=(deep*RESIDENT_SCALE+.025)/DOG_SCALE;
    if(deep>-1&&need>best){
      best=need;
      _dlA.set(0,0,0);body.localToWorld(_dlA);_dlB.set(ux,0,uz);body.localToWorld(_dlB);
      var wx=_dlB.x-_dlA.x,wz=_dlB.z-_dlA.z,wl=Math.hypot(wx,wz)||1;wx/=wl;wz/=wl;
      var cr=Math.cos(dog.rotation.y),sr=Math.sin(dog.rotation.y);
      ox=(wx*cr-wz*sr)*need;oz=(wx*sr+wz*cr)*need;
    }
  }
  return best>0?{d:best,x:ox,z:oz}:null;
}
function leanCap(o,xk,zk,max){var l=Math.hypot(o[xk],o[zk]);if(l>max){o[xk]*=max/l;o[zk]*=max/l;}}
function leanDogAway(dt){
  var legs=[dogLegFL,dogLegHR,dogLegFR,dogLegHL],bx=dogBody.position.x,hp=dogHead.position,yaw=dogHead.rotation.y;
  var t={x:0,z:0,hx:0,hz:0,yaw:0,leg:[[0,0],[0,0],[0,0],[0,0]]};
  function put(v){
    dogBody.position.x=bx+v.x;dogBody.position.z=v.z;
    hp.set(v.hx,.315,.2+v.hz);dogHead.rotation.y=yaw+v.yaw;
    for(var i=0;i<4;i++){legs[i].g.position.x=legs[i].x-v.x+v.leg[i][0];legs[i].g.position.z=legs[i].z-v.z+v.leg[i][1];}
  }
  put(t);
  body.updateWorldMatrix(true,false);
  if(dogState.floor===resFloor&&Math.hypot(dogState.x-residentPos.x,dogState.z-residentPos.z)<1.3){
    for(var it=0;it<4;it++){
      var n=dogLeanNeed(dogInner,DOG_LEAN_BALLS.torso);
      if(n){t.x+=n.x;t.z+=n.z;leanCap(t,'x','z',.06);put(t);}
      n=dogLeanNeed(dogHead,DOG_LEAN_BALLS.muzzle);
      if(n){
        /* turn the muzzle the way that takes it out */
        dogHead.updateWorldMatrix(true,false);
        var hy=dog.rotation.y+yaw+t.yaw,side=n.x*Math.cos(hy-dog.rotation.y)-n.z*Math.sin(hy-dog.rotation.y);
        var way=Math.abs(side)<.035&&Math.abs(dogLean.yaw)>.15?dogLean.yaw:side;
        /* pointing straight at Jolly there is no side to it: once drawing back has not been enough, it turns by the depth */
        var turn=(way<0?-1:1)*Math.min(.7,(it>1?Math.max(Math.abs(side),n.d):Math.abs(side))/.14);
        t.yaw=clamp(t.yaw+turn,-1.25,1.25);put(t);
      }
      n=dogLeanNeed(dogHead,DOG_LEAN_BALLS.head);
      if(n){t.hx+=n.x;t.hz+=n.z;leanCap(t,'hx','hz',.085);put(t);}
      for(var li=0;li<4;li++){
        n=dogLeanNeed(legs[li].g,DOG_LEAN_BALLS.leg);
        if(n){t.leg[li][0]+=n.x;t.leg[li][1]+=n.z;leanCap(t.leg[li],0,1,.05);put(t);}
      }
    }
  }
  /* quick to give way, slow to come back */
  function ease(o,k,v,up,down){var c=o[k],r=(Math.abs(v)>Math.abs(c)?up:down)*dt;o[k]=c+clamp(v-c,-r,r);}
  ease(dogLean,'x',t.x,.5,.15);ease(dogLean,'z',t.z,.5,.15);
  ease(dogLean,'hx',t.hx,.7,.2);ease(dogLean,'hz',t.hz,.7,.2);
  ease(dogLean,'yaw',t.yaw,4,1.6);
  for(var i=0;i<4;i++){ease(dogLean.leg[i],0,t.leg[i][0],.5,.15);ease(dogLean.leg[i],1,t.leg[i][1],.5,.15);}
  put(dogLean);
}
function updateDog(t,dt){
  var ds=dogState,wasX=ds.x,wasZ=ds.z;ds.t+=dt;
  ds.asideT=Math.max(0,(ds.asideT||0)-dt);
  useFloor(1);
  THING_ROOMS.forEach(function(q){if(roomDue(q)!==q.rd>0){q.rd=q.rd?0:q.d-.03;gridBlockedDog=buildGrid(.27);}});
  useFloor(ds.floor);
  if(joint.kind&&joint.waitDog){
    joint.waitT+=dt;
    onFloor(1,function(){updateBall(dt);});
    if((ds.floor===resFloor&&!ds.stair&&ds.wy===null)||joint.waitT>30){ds.path=null;jointBegin();}
    else if(ds.mode!=='joint'){ds.mode='joint';ds.path=null;ds.dest=null;}
  }else updateJoint(dt);
  ds.moved=0;ds.turned=0;
  var travelling=dogTravel(dt);
  useFloor(ds.floor);
  if(ds.mode!=='joint'&&!travelling){
    if(ds.t>=ds.dur&&state.phase!=='walk'&&state.phase!=='stairs')dogDecide();
    /* out of the way ahead: sit down once Jolly stops */
    if(ds.mode==='follow'){
      if(state.phase==='action'&&residentPos.y<.72){
        ds.mode='sit';ds.t=0;ds.dur=rand(12,20);
        var sp=dogSitSpot();setDogDest(sp.x,sp.z,sp.face);
      }
    }
  }
  var moving,movedDist=0,dRot=0;
  if(travelling){
    ds.speed=ds.moved/Math.max(dt,1e-6);
    movedDist=ds.moved;dRot=ds.turned;ds.turnGap=0;ds.arrived=false;ds.gaveUp=false;ds.dest=null;ds.run=false;
    ds.stuckT=0;ds.stuckX=ds.x;ds.stuckZ=ds.z;
  }else{
  /* ---- locomotion toward the fixed destination ---- */
  var dest=ds.dest||{x:ds.x,z:ds.z,face:ds.rotY,ignore:null};
  var dx=dest.x-ds.x,dz=dest.z-ds.z,dist=Math.hypot(dx,dz);
  var tx=dest.x,tz=dest.z;
  if(ds.path&&ds.pathI<ds.path.length){
    var wp=ds.path[ds.pathI];
    if(Math.hypot(wp[0]-ds.x,wp[1]-ds.z)<.19&&ds.pathI<ds.path.length-1)ds.pathI++;
    wp=ds.path[ds.pathI];tx=wp[0];tz=wp[1];
  }
  var isFinal=(!ds.path||ds.pathI>=ds.path.length-1);
  if(ds.via&&Math.hypot(ds.via[0]-ds.x,ds.via[1]-ds.z)<.2)ds.via=null;
  if(ds.via&&!isFinal)dist=Math.max(dist,.5);
  var top=ds.run?(rushing()?1.8:1.55):.92;
  var heading=dist>.09?Math.atan2(tx-ds.x,tz-ds.z)
    :(dest.face!==null&&dest.face!==undefined?dest.face:ds.rotY);
  var turnGap=angleDiff(ds.rotY,heading);
  ds.turnGap=Math.abs(turnGap);
  var dRate=ds.run?(rushing()?4.6:3.2):((ds.dodgeT||0)>0?4.2:2.7); /* a puppy asked to get out of the way turns smartly */
  dRot=clamp(turnGap,-dRate*dt,dRate*dt);
  if(avatarOnFloor()&&Math.abs(dRot)>1e-5&&Math.abs(turnGap)>.5){
    var lc=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,ds.rotY),ls=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,ds.rotY+dRot),lo=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,ds.rotY-dRot);
    if(ls<DOG_KEEP_SEG+.006&&ls<lc-1e-5&&lo>lc+1e-5){dRot=-dRot;ds.longTurn=Math.sign(dRot);}
  }
  if(ds.longTurn){
    /* it goes on that way until the way there is the short one */
    if(Math.abs(turnGap)<1.2||Math.sign(turnGap)===ds.longTurn)ds.longTurn=0;else dRot=ds.longTurn*dRate*dt;
  }
  if(avatarOnFloor()&&Math.abs(dRot)>1e-5){
    var ldNow=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,ds.rotY),
        ldNext=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,ds.rotY+dRot);
    if(ldNext<DOG_KEEP_SEG+((state.walkSpeed||0)>.05?.03:.006)&&ldNext<ldNow-1e-5){
      var bax=ds.x-residentPos.x,baz=ds.z-residentPos.z,bad=Math.hypot(bax,baz),btar=DOG_KEEP_SEG+DOG_HALF_LEN+.04;
      if(bad>.001&&bad<btar){
        /* the turn is not safe yet: hold the heading (the puppy first gets up and, if the way ahead leads away from the resident, walks on along its heading); it is never slid sideways */
        var bst=Math.min(.6*dt,btar-bad),bnx=ds.x+Math.sin(ds.rotY)*bst,bnz=ds.z+Math.cos(ds.rotY)*bst;
        if(ds.pose.sit<.02&&Math.hypot(bnx-residentPos.x,bnz-residentPos.z)>bad+1e-5&&dogFree(bnx,bnz,[-1],null,true)){ds.x=bnx;ds.z=bnz;}
        dRot=0;
      }
    }
  }
  ds.rotY+=dRot;
  /* translate only along the facing (never sideways), slowing for
     turns and into the destination; accelerate/decelerate smoothly */
  var align=clamp(Math.cos(turnGap),0,1);
  align=align*align*(3-2*align);
  var wantSpeed=0;
  if(dist>.07){
    wantSpeed=top*align;
    if(isFinal)wantSpeed=Math.min(wantSpeed,
      .1+Math.sqrt(2*.9*Math.max(dist-.05,0)));
  }
  ds.speed+=clamp(wantSpeed-ds.speed,-1.5*dt,(ds.run?(rushing()?2.4:1.7):((ds.dodgeT||0)>0?2.2:1.0))*dt);
  if(ds.speed>.015&&dist>.04){
    var stepD=ds.speed*dt,oldDogX=ds.x,oldDogZ=ds.z,moved=false;
    var dirs=[0,.35,-.35];
    for(var i=0;i<dirs.length;i++){
      var a=ds.rotY+dirs[i];
      var nx=ds.x+Math.sin(a)*stepD,nz=ds.z+Math.cos(a)*stepD;
      if(dogFree(nx,nz,dest.ignore,dest,true)){
        ds.x=nx;ds.z=nz;moved=true;
        /* a step to one side turns the body that way */
        var sr=ds.rotY+clamp(dirs[i],-dRate*dt,dRate*dt),lr=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,sr);
        if(!avatarOnFloor()||lr>=DOG_KEEP_SEG+.001||lr>=dogCapDist(residentPos.x,residentPos.z,ds.x,ds.z,ds.rotY))ds.rotY=sr;
        break;
      }
    }
    if(!moved)ds.speed*=.35;
    ds.blockedT=moved||ds.turnGap>.5?0:(ds.blockedT||0)+dt; /* a puppy still turning to its way is not caught */
    if(ds.blockedT>.3){ds.blockedT=0;dogGetClear(dest);}
    movedDist=Math.hypot(ds.x-oldDogX,ds.z-oldDogZ);
  }
  /* step out of the resident's way instead of standing in the body: a puppy that is
     sitting or lying gets up and walks aside (it is never pushed along the floor).
     While Jolly climbs off furniture the puppy also keeps off the floor points where the feet will land. */
  var offFurn=resFloor===ds.floor&&(state.phase==='exit'||state.phase==='mount')&&!!state.spot&&!!state.spot.mode&&state.spot.mode!=='floor';
  if(avatarOnFloor()||offFurn){
    var avx=ds.x-residentPos.x,avz=ds.z-residentPos.z,avd=Math.hypot(avx,avz);
    var standR=state.phase==='walk'||walkerStanding();
    var sqp=dogSegPoint(residentPos.x,residentPos.z),sdx=sqp[0]-residentPos.x,sdz=sqp[1]-residentPos.z,sdd=Math.hypot(sdx,sdz);
    var still=ds.speed<.2,dodgeFail=false,onF=avatarOnFloor();
    ds.dodgeT=Math.max(0,(ds.dodgeT||0)-dt);
    var centers=[];
    if(onF&&(avd<DOG_KEEP_C+.02||(standR&&sdd<DOG_KEEP_SEG+.08)))centers.push([residentPos.x,residentPos.z]);
    /* a puppy sitting near the place the resident is walking to gets up and moves aside early, while the resident is still far away */
    if(state.phase==='walk'&&state.path&&state.path.length){
      var wpt=state.path[state.path.length-1];
      if(Math.hypot(ds.x-wpt[0],ds.z-wpt[1])<1.0||(ds.dest&&Math.hypot(ds.dest.x-wpt[0],ds.dest.z-wpt[1])<1.05))centers.push([wpt[0],wpt[1]]);
    }
    /* a puppy in the room for a thing, or on its way into it, goes elsewhere */
    THING_ROOMS.forEach(function(q){
      if(q.rd&&(ds.arrived?dogCapDist(q.x,q.z,ds.x,ds.z,ds.rotY)<q.d:!!ds.dest&&Math.hypot(ds.dest.x-q.x,ds.dest.z-q.z)<q.d+.19))centers.push([q.x,q.z]);
    });
    if(offFurn){
      var sap=state.spot.approach,sst=state.spot.stand;
      if(Math.hypot(ds.x-sap[0],ds.z-sap[1])<.9)centers.push([sap[0],sap[1]]);
      if(sst&&Math.hypot(ds.x-sst[0],ds.z-sst[1])<.9)centers.push([sst[0],sst[1]]);
    }
    /* the resident's route is known as soon as the walk starts: a puppy near it leaves it early */
    if(onF&&ds.mode!=='joint'&&state.phase==='walk'&&state.path&&state.pathI<state.path.length&&ds.dodgeT<=0){
      var wpl=walkPoly(0);
      if(wpl.length&&dogLinePolyDist(wpl)<.62){
        if(!dogHasAsideDest()&&dogMoveAside())ds.dodgeT=1.2;
        centers.length=0;
      }
    }
    if(ds.mode!=='joint'&&centers.length&&ds.dodgeT<=0){
      var cc=centers[0],cbx=ds.x-cc[0],cbz=ds.z-cc[1];
      var base=Math.atan2(cbx,cbz),offs=[0,.6,-.6,1.2,-1.2,1.8,-1.8,2.4,-2.4,3.0,-3.0,Math.PI],radii=[1.15,1.5,1.9],found=false;
      /* first choice: a place ahead of the puppy that needs only a small turn (turning on the spot would swing its body line through the resident's space) */
      for(var pass=0;pass<3&&!found;pass++)for(var ri=0;ri<radii.length&&!found;ri++)for(var oi=0;oi<offs.length;oi++){
        var ox2=cc[0]+Math.sin(base+offs[oi])*radii[ri],oz2=cc[1]+Math.cos(base+offs[oi])*radii[ri];
        if(pass===0){
          var ddx=ox2-ds.x,ddz=oz2-ds.z,dl=Math.hypot(ddx,ddz)||1;
          /* small turn, and the first steps must lead away from the resident (a step towards the resident is refused) */
          if(Math.abs(angleDiff(ds.rotY,Math.atan2(ddx,ddz)))>.8||(ddx*cbx+ddz*cbz)/(dl*(Math.hypot(cbx,cbz)||1))<.15)continue;
        }else if(pass===1){
          /* any turn, but the first steps must not lead towards the resident */
          var ddx1=ox2-ds.x,ddz1=oz2-ds.z,dl1=Math.hypot(ddx1,ddz1)||1;
          if((ddx1*cbx+ddz1*cbz)/(dl1*(Math.hypot(cbx,cbz)||1))<-.02)continue;
        }
        if(dogFree(ox2,oz2,null)){
          ds.mode='sit';ds.t=0;ds.dur=rand(8,14);setDogDest(ox2,oz2,null);ds.dodgeT=1.2;found=true;break;
        }
      }
      dodgeFail=!found;
    }
    var keepD=state.phase==='walk'?DOG_KEEP_C:.46;
    /* a moving puppy is eased aside; a still one only as a last resort when it cannot walk away */
    if(onF&&still&&dodgeFail&&(avd<.4||(standR&&sdd<DOG_KEEP_SEG))){
      /* a sitting puppy is never pushed along the floor: it gets up and walks aside (a place off the route, or round behind the resident) */
      if(ds.dodgeT<=0&&!dogHasAsideDest()&&dogMoveAside())ds.dodgeT=1.2;
    }else if(onF&&!still){
      var left=clamp(1.6*dt-Math.hypot(ds.x-wasX,ds.z-wasZ),0,.025);
      if(avd<keepD&&avd>.001)left=nudgeDog(avx/avd,avz/avd,keepD-avd,left);
      if(standR&&sdd<DOG_KEEP_SEG&&sdd>.001)nudgeDog(sdx/sdd,sdz/sdd,DOG_KEEP_SEG-sdd,left);
    }
  }
  ds.stepT=Math.max(0,(ds.stepT||0)-dt);
  if(state.phase==='walk'&&state.blockT>.5&&ds.mode!=='joint'&&ds.speed<.05&&ds.stepT<=0){
    if(dogStepAway()){ds.mode='sit';ds.t=0;ds.dur=rand(8,14);}
    ds.stepT=1;
  }
  ds.arrived=ds.gaveUp||(dist<.13&&ds.speed<.16);
  /* stuck? re-route once or twice, then settle where we are */
  ds.stuckT+=dt;
  if(ds.stuckT>1.4){
    var prog=Math.hypot(ds.x-ds.stuckX,ds.z-ds.stuckZ);
    if(!ds.arrived&&dist>.3&&prog<.06&&ds.repaths<2){
      ds.repaths++;
      ds.path=dogPlan([ds.x,ds.z],dest);ds.pathI=0;
    }else if(!ds.arrived&&dist>.3&&prog<.06){
      ds.gaveUp=true;ds.speed=0; /* give up gracefully, stay put */
    }
    ds.stuckT=0;ds.stuckX=ds.x;ds.stuckZ=ds.z;
  }
  }
  /* stride grows with speed; phase advances by actual distance over
     the cycle length (4A) so stance paws stay planted */
  var targetDogA=clamp(.06+ds.speed*.07,.06,.145);
  ds.strideA=lerp(ds.strideA,targetDogA,1-Math.exp(-dt*3.5));
  ds.phase+=movedDist*Math.PI/(2*ds.strideA);
  if(ds.speed<.15)ds.phase+=Math.abs(dRot)*.8*(1-ds.speed/.15);
  var gaitTargetDog=Math.max(clamp(ds.speed/.25,0,1),!travelling&&ds.turnGap>.35&&dist>.07?.5:0);
  ds.gaitAmp+=clamp(gaitTargetDog-ds.gaitAmp,-dt*4,dt*5);
  moving=ds.speed>.07;
  ds.onStair=!!ds.stair||ds.wy!==null;
  /* ---- pose ---- */
  var p={pitch:0,bodyY:0,headPitch:-.03,headYaw:0,sit:0,lie:0,curl:0,
         wag:moving?(ds.run?14:10):6};
  if(!moving&&ds.arrived&&!travelling){
    if(ds.mode==='joint'){
      if(joint.kind==='play'){
        if(joint.phase==='pet'){p.sit=1;p.headPitch=-.22;p.headYaw=-.25;p.wag=15;}
        else if(joint.phase==='chase'){p.headPitch=DOG_GRAB_PITCH;p.wag=10;}
        else{p.sit=1;p.headPitch=-.14;p.wag=12;}
      }else if(joint.kind==='feed'){
        if(joint.phase==='eat'){p.headPitch=.78+Math.sin(t*6)*.08;p.wag=7;}
        else if(joint.phase==='pet'){p.sit=1;p.headPitch=-.1;p.headYaw=.25;p.wag=13;}
        else{p.sit=1;p.headPitch=-.12;p.wag=9;}
      }else if(joint.kind==='pet'){
        p.lie=1;p.headPitch=.14;p.headYaw=.3;p.wag=8;
      }
    }
    else if(ds.mode==='bed'){p.lie=1;p.curl=1;p.headPitch=.5;p.headYaw=.6;p.wag=.6;
      if(!ds.logged){ds.logged=true;addLog('子犬がベッドで丸くなって寝ています');}}
    else if(ds.mode==='drink'){p.headPitch=.7+Math.sin(t*5.2)*.08;p.wag=4.5;
      if(!ds.logged){ds.logged=true;addLog('子犬が水を飲んでいます');}}
    else if(ds.mode==='lie'){p.lie=1;p.headPitch=.16;p.wag=2.6;}
    else if(ds.mode==='wander'){p.sit=1;p.wag=5;
      p.headYaw=Math.sin(t*.7)*.35;}
    else{p.sit=1;p.wag=7.5;
      if(state.phase==='action'&&state.spot&&state.spot.mode&&state.spot.mode!=='floor')p.headPitch=-.3;
      else p.headPitch=-.12;
      p.headYaw=Math.sin(t*.55)*.12;}
  }
  if(ds.mode==='romp'&&ROMP){
    if(ROMP.stage==='bow'){p.pitch=.42;p.bodyY=-.05;p.headPitch=-.45;p.wag=18;}
    else if(ROMP.stage==='up'&&!moving){p.sit=1;p.headPitch=-.55;p.wag=17;}
    else p.wag=15;
  }
  if(p.sit){p.pitch=-.46;p.bodyY=-.095;}
  if(p.lie){p.pitch=.04;p.bodyY=-.082;}
  var k=1-Math.exp(-dt*4.2),pose=ds.pose;
  ['pitch','bodyY','headPitch','headYaw','sit','lie','curl','wag'].forEach(function(key){
    pose[key]=lerp(pose[key],p[key],(key==='headPitch'&&joint.kind==='play'&&joint.phase==='chase')?1-Math.exp(-dt*10):k);
  });
  useFloor(ds.floor);
  dog.position.set(ds.x,ds.wy!==null?ds.wy:FY[ds.floor]+FLOOR_TOP+rugLift(ds.x,ds.z),ds.z);
  /* the body follows the slope of the stair */
  ds.tilt+=(clamp(ds.wy!==null?ds.slope:0,-.61,.61)-ds.tilt)*(1-Math.exp(-dt*6));
  dog.rotation.order='YXZ';dog.rotation.set(-ds.tilt,ds.rotY,0);
  dog.rotation.y=ds.rotY;
  /* trot: diagonal pairs (FL+HR, FR+HL) share a phase; body bobs
     twice per cycle and rolls slightly toward the supporting pair */
  var damp=ds.gaitAmp;
  var bob=damp*(ds.run?.02:.011)*(.5-.5*Math.cos(2*ds.phase));
  dogBody.position.y=pose.bodyY+bob;
  dogBody.position.x=-damp*.008*Math.sin(ds.phase);
  dogBody.rotation.z=damp*.03*Math.sin(ds.phase);
  dogPitch.rotation.x=pose.pitch+damp*Math.sin(2*ds.phase)*.016;
  dogHead.rotation.x=pose.headPitch+damp*Math.sin(2*ds.phase+1.2)*.03;
  dogHead.rotation.y=pose.headYaw;
  var foldF=pose.lie,foldH=Math.max(pose.sit,pose.lie);
  function placeDogLeg(leg,phase,fold,foldRot,baseRot){
    var traj=gaitFoot(phase,ds.strideA);
    var ang=Math.asin(clamp(traj.z*damp/(.128*DOG_SCALE),-.82,.82));
    leg.g.rotation.x=-ang*(1-fold)+foldRot*fold+(baseRot||0);
    leg.g.position.y=.15+traj.lift*(ds.run?.055:.04)*damp*(1-fold);
    leg.paw.rotation.x=ang*.72*(1-fold)+traj.pitch*.3*damp*(1-fold);
  }
  var frontBase=(-pose.pitch)*pose.sit*(1-foldF);
  placeDogLeg(dogLegFL,ds.phase,foldF,-1.2,frontBase);
  placeDogLeg(dogLegHR,ds.phase,foldH,1.1,0);
  placeDogLeg(dogLegFR,ds.phase+Math.PI,foldF,-1.2,frontBase);
  placeDogLeg(dogLegHL,ds.phase+Math.PI,foldH,1.1,0);
  leanDogAway(dt);
  var flop=moving?Math.sin(2*ds.phase)*.13*damp:Math.sin(t*1.7)*.035;
  dogEarL.rotation.x=flop;dogEarR.rotation.x=flop*.9;
  /* where the wagging tail would brush into Jolly it is laid forward over the back, tried at both ends of the wag */
  var wagA=.12+pose.wag*.026,tailX=pose.curl?.65:0,lay=0;
  if(ds.floor===resFloor&&Math.hypot(ds.x-residentPos.x,ds.z-residentPos.z)<1.3){
    for(;lay<1.4;lay+=.2){
      dogTail.rotation.x=tailX+lay;
      dogTail.rotation.z=-wagA;if(dogLeanNeed(dogTail,DOG_LEAN_BALLS.tail))continue;
      dogTail.rotation.z=wagA;if(!dogLeanNeed(dogTail,DOG_LEAN_BALLS.tail))break;
    }
  }
  dogLean.tail+=clamp(lay-dogLean.tail,-dt*1.5,dt*8);
  dogTail.rotation.z=Math.sin(t*pose.wag)*wagA;
  dogTail.rotation.x=tailX+dogLean.tail;
  var breathe=1+Math.sin(t*(pose.curl?1.5:2.6))*(pose.curl?.02:.009);
  dogTorso.scale.set(.88*breathe,.82*breathe,1.3);
  ds.blinkT-=dt;
  if(ds.blinkT<=0){ds.blinking=.15;ds.blinkT=rand(1.8,4.5);}
  var eyeS=pose.curl>.6?.12:1;
  if(ds.blinking>0){ds.blinking-=dt;eyeS*=clamp(Math.abs(ds.blinking-.075)/.075,0,1);}
  dogEyeL.scale.y=Math.max(.08,eyeS);dogEyeR.scale.y=Math.max(.08,eyeS);
  updateCarriedBall(dt);
  useFloor(resFloor);
}

/* ---------- main loop ---------- */
var lastMs=performance.now(),elapsed=0,frameCount=0;
function animate(){
  requestAnimationFrame(animate);
  var nowMs=performance.now();
  /* one coherent simulation clock for resident, puppy and joint actions;
     on a slow device everything slows together instead of the puppy
     freezing while the resident keeps real time */
  var dt=Math.min((nowMs-lastMs)/1000,.5);
  lastMs=nowMs;
  try{
    museTick();
    simulate(dt);
    draw(nowMs);
  }catch(e){showError(e&&e.message?e.message:e);throw e;}
}
/* in a hurry, what is in the hands is put down on a quicker clock */
function handClock(){
  var a=state.action;
  return rushing()&&a!=='setbot'&&(KIT.hold||KITCHEN_ACTS.indexOf(a)>=0||CLEAN_ACTS.indexOf(a)>=0)?RUSH.hand:1;
}
/* move everything on by dt seconds; nothing is drawn here */
function simulate(dt){
    var nowMs=performance.now();
    elapsed+=dt;
    if(timeState.preview){
      timeState.previewHour=(timeState.previewHour+dt/120)%24; /* 1 preview-min per 2s */
      if(document.activeElement!==timeSlider)timeSlider.value=String(timeState.previewHour);
    }
    updateClockUI();
    var hour=displayHour();
    state.checkT+=dt;
    if(state.checkT>4){state.checkT=0;checkSleepMismatch(false);}
    state.clock+=dt;
    taskTick(dt);
    var startled=task.phase==='alert';
    if(state.phase!=='action'){
      var steps=Math.max(1,Math.ceil(dt/.05));
      if(startled&&state.phase==='walk')state.walkSpeed=0; /* stops short for a moment */
      else for(var si=0;si<steps&&state.phase!=='action';si++){updateMovement(dt/steps);addTrail();}
    }else{
      if(!(joint.kind&&joint.waitDog)&&!startled)state.actionT+=dt*handClock();
      if(state.action==='bookshelf'&&HELD.shelf.t>0)shelfFace(dt);
      else residentRotY=turnToward(residentRotY,state.spot.rotY,(rushing()?5:1.4)*dt);
      if(startled){}
      else if(joint.done){joint.done=false;if(dogCommand)dogCommand('release');finishAction();}
      else if(state.actionT>=state.dur)finishAction();
    }
    updateChair(dt);
    applyPose(elapsed,Math.min(dt,.1));
    var rsteps=Math.max(1,Math.ceil(dt/.05));
    for(var rsi=0;rsi<rsteps;rsi++)updateRoomba(dt/rsteps);
    if(KIT.pending&&!KIT.hold){var kp=KIT.pending;KIT.pending=null;startAction(kp,false);}
    var dogSteps=Math.max(1,Math.ceil(dt/.033));
    for(var dsi=0;dsi<dogSteps;dsi++){updateDog(elapsed,dt/dogSteps);updateCat(dt/dogSteps);}
    updateCameraFloor(nowMs);
    updateEnvironment(hour,elapsed);
    updateVisibility();
}
function draw(nowMs){
    if(cameraMove){
      var ct=clamp((nowMs-cameraMove.start)/cameraMove.duration,0,1),ce=easeInOut(ct);
      camera.position.lerpVectors(cameraMove.fromPos,cameraMove.toPos,ce);
      if(controls)controls.target.lerpVectors(cameraMove.fromTarget,cameraMove.toTarget,ce);
      if(ct>=1){if(controls&&cameraMove.maxDistance)controls.maxDistance=cameraMove.maxDistance;cameraMove=null;}
    }
    if(controls){
      controls.update();
      /* keep the pan target inside/near the room */
      controls.target.x=clamp(controls.target.x,-5.2,5.2);
      if(!cameraMove&&!floorShift)controls.target.y=viewMode==='all'?clamp(controls.target.y,-4.7,8.4):clamp(controls.target.y,camFloorY+.1,camFloorY+3.6);
      controls.target.z=clamp(controls.target.z,-3.7,3.7);
    }
    /* seen from far enough to take in the whole house, the haze starts further away */
    var camD=controls?camera.position.distanceTo(controls.target):0;
    scene.fog.near=viewMode==='all'?Math.max(26,camD+8):26;
    scene.fog.far=viewMode==='all'?scene.fog.near+22:48;
    renderer.shadowMap.needsUpdate=(frameCount++%3===0);
    /* the renderer skips the skeletons on the frame after a shadow pass */
    body.updateWorldMatrix(true,true);armL.skel.update();armR.skel.update();
    renderer.render(scene,camera);
}
window.__roomDebug={dogNose:dogNose,HELD:HELD,glassMat:glassMat,outUniforms:outUniforms,drawSky:drawSky,kibble:kibble,canTip:canTip,drops:drops,zzz:zzz,hearts:hearts,notes:notes,yawnMouth:yawnMouth,sofaBook:sofaBook,BOOK_REST:BOOK_REST,getBookT:function(){return bookT;},DOG_GRAB_REACH:DOG_GRAB_REACH,getMugAt:function(){return mugAt;},mugObj:mugObj,MUG_REST:MUG_REST,bagFloor:bagFloor,quilt:quilt,BALL_HOME:BALL_HOME,FEED_PET:FEED_PET,PLAY_SIDE:PLAY_SIDE,state:state,dogState:dogState,SPOTS:SPOTS,COLLIDERS:COLLIDERS,NODES:NODES,
  findPath:findPath,segmentClear:segmentClear,isFree:isFree,
  startAction:startAction,residentPos:residentPos,BODY_R:BODY_R,joint:joint,
  mountSegs:mountSegs,updateSegs:updateSegs,pose:pose,body:body,resident:resident,footL:footL,footR:footR,armL:armL,armR:armR,
  chair:chair,dog:dog,ballProp:ballProp,applyPose:applyPose,standY:standY,rugLift:rugLift,setChair:setChair,
  simulate:simulate,getResFloor:function(){return resFloor;},FL:FL,useFloor:useFloor,catState:catState,cat:cat,RB:RB,KIT:KIT,trail:trail,stairPos:stairPos,setView:setView,
  dust:dust,setTask:setTask,task:task,museFeed:museFeed,muse:muse,startRomp:startRomp,getRomp:function(){return ROMP;},CATPLAY:CATPLAY,SPOT_LIST:SPOTS};
animate();
}
