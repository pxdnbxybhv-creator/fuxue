import * as THREE from 'three';
// A willow creel by the east bank; loose bamboo ribs and bound hoops instead of an icon.
export function buildCreel(scene){
 const group=new THREE.Group(),geos=[],mats=[];group.position.set(-4.94,.025,4.02);group.rotation.z=-.07;group.name='东岸柳篓';group.userData.interact={type:'life',id:'creel',title:'起鱼篓',label:'起鱼篓'};
 const mat=(c,r)=>{const x=new THREE.MeshStandardMaterial({color:c,roughness:r});mats.push(x);return x};
 const willow=mat(0x746044,.87),dark=mat(0x3d3022,.94),rope=mat(0x544632,.98);
 function add(g,m){const o=new THREE.Mesh(g,m);o.castShadow=true;o.receiveShadow=true;geos.push(g);group.add(o);return o}
 const radius=t=>.112+Math.sin(t*Math.PI)*.075-.024*t, bot=add(new THREE.CylinderGeometry(.114,.10,.018,32),dark);bot.position.y=.012;
 // Fine wicker body below the raised real ribs. Widens the usable touch surface without an invisible hit proxy.
 const cvs=document.createElement('canvas');cvs.width=512;cvs.height=256;const c=cvs.getContext('2d');c.fillStyle='#554530';c.fillRect(0,0,512,256);
 for(let y=0;y<256;y+=8)for(let x=-8;x<512;x+=16){const t=x+(y%16?8:0),n=.5+.5*Math.sin(x*12.67+y*1.12);const grad=c.createLinearGradient(t,y,t,y+8);grad.addColorStop(0,'#514334');grad.addColorStop(.35,'rgb('+Math.round(131+12*n)+','+Math.round(108+10*n)+','+Math.round(77+7*n)+')');grad.addColorStop(.70,'#826947');grad.addColorStop(1,'#453827');c.fillStyle=grad;c.fillRect(t,y,15.4,7)}
 const wicker=new THREE.CanvasTexture(cvs);wicker.colorSpace=THREE.SRGBColorSpace;wicker.anisotropy=8;const innerWeave=new THREE.MeshStandardMaterial({map:wicker,roughness:.91,side:THREE.DoubleSide});mats.push(innerWeave);
 const shell=add(new THREE.LatheGeometry(Array.from({length:17},(_,i)=>new THREE.Vector2(radius(i/16)-.004,.013+.345*i/16)),64),innerWeave);shell.name='交错柳编腹';
 const stalks=new THREE.InstancedMesh(new THREE.CylinderGeometry(.0042,.0033,1,5),willow,32*5),tmp=new THREE.Object3D(),a=new THREE.Vector3(),b=new THREE.Vector3(),v=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);group.add(stalks);
 for(let j=0;j<32;j++){const phi=j*Math.PI/16;for(let i=0;i<5;i++){const t=i/5,T=(i+1)/5;
 a.set(radius(t)*Math.sin(phi),.013+.345*t,radius(t)*Math.cos(phi));b.set(radius(T)*Math.sin(phi),.013+.345*T,radius(T)*Math.cos(phi));v.subVectors(b,a);tmp.position.addVectors(a,b).multiplyScalar(.5);tmp.quaternion.setFromUnitVectors(up,v.clone().normalize());tmp.scale.set(1,v.length(),1);tmp.updateMatrix();stalks.setMatrixAt(j*5+i,tmp.matrix)}}
 for(let i=0;i<21;i++){const t=i/20,r=add(new THREE.TorusGeometry(radius(t),i>18?.005:.0035,5,40),i%4?willow:rope);r.rotation.x=Math.PI/2;r.position.y=.013+.345*t}
 const inner=add(new THREE.CylinderGeometry(.081,.044,.073,28,1,true),dark);inner.position.y=.302;
 const arc=new THREE.CatmullRomCurve3(Array.from({length:12},(_,i)=>{const t=Math.PI*i/11;return new THREE.Vector3(Math.cos(t)*.096,.355+.128*Math.sin(t),.017*Math.sin(t))}));add(new THREE.TubeGeometry(arc,20,.005,6,false),rope);
 scene.add(group);return {group,station:{name:'河篓',position:[-4.06,1.54,4.25],target:[-4.94,.22,4.02],desc:'岸边搁着一只柳编鱼篓，每日可起一尾河鱼。'}};
}