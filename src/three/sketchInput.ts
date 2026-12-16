import * as THREE from 'three';
import {opening,wall,wallAxis} from './walls';
import type { HousePart } from '../types/model';
import { column, distance, fitFrame, frame, linked, rectangle, roof, round, within, type Mark, type Sketch } from './sketch';

export interface SketchInput {
  sketch:Sketch; parts:HousePart[]; orbit:boolean; trace:boolean; snap:boolean;
  onMarks:(points:Mark[])=>void;
}

export function sketchInput(canvas:HTMLCanvasElement,camera:THREE.Camera,
  current:()=>SketchInput|undefined, overlay:()=>HTMLCanvasElement|null,
  pointer:(x:number,y:number)=>THREE.Vector2) {
  const ray=new THREE.Raycaster();
  const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);
  const project=(p:Mark)=>{
    const v=new THREE.Vector3(p.x,p.y,p.z).project(camera);
    return {x:(1+v.x)*canvas.clientWidth/2,y:(1-v.y)*canvas.clientHeight/2,visible:Math.abs(v.z)<1};
  };
  function pick(e:PointerEvent,input:SketchInput):Mark|null {
    const {parts,sketch,snap}=input;
    const ndc=pointer(e.clientX,e.clientY);
    const x=(ndc.x+1)*canvas.clientWidth/2,y=(1-ndc.y)*canvas.clientHeight/2;
    if(!input.trace&&(linked(sketch.tool)||roof(sketch.tool))) {
      let nearest:Mark|null=null,threshold=24;
      for(const p of parts) if(column(p.type)) {
        const anchor={...p.position,y:p.position.y+p.size.y,anchor:p.id};
        for(const pos of [anchor,p.position]){
          const screen=project(pos);
          const dist=Math.hypot(screen.x-x,screen.y-y);
          if(screen.visible&&dist<threshold){threshold=dist;nearest=anchor;}
        }
      }
      if(nearest)return nearest;
    }
    ray.setFromCamera(ndc,camera);
    if(opening(sketch.tool)){
      let nearest:Mark|null=null,best=Infinity;
      for(const p of parts)if(p.type==='wall_solid'){
        const local=ray.ray.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(
          -p.position.x,-p.position.y,-p.position.z)).applyMatrix4(
          new THREE.Matrix4().makeRotationY(-p.rotationY*Math.PI/180));
        const half=p.size.x/2,depth=p.size.z/2+.18;
        const hit=local.intersectBox(new THREE.Box3(new THREE.Vector3(-half,0,-depth),
          new THREE.Vector3(half,p.size.y,depth)),new THREE.Vector3());
        if(hit&&hit.distanceTo(local.origin)<best){
          best=hit.distanceTo(local.origin);
          nearest=wallAxis(p).point(snap?Math.round(hit.x*10)/10:hit.x);
        }
      }
      if(nearest)return nearest;
    }
    const floors=input.trace?[]:parts.filter(p=>p.type==='floor').sort((a,b)=>b.position.y+b.size.y-a.position.y-a.size.y);
    for(const f of [...floors,null]){
      const level=f?f.position.y+f.size.y:0;
      plane.constant=-level;
      const hit=ray.ray.intersectPlane(plane,new THREE.Vector3());
      if(!hit||Math.abs(hit.x)>100||Math.abs(hit.z)>100)continue;
      if(f&&!within(hit,f.position,f.rotationY,f.size.x,f.size.z))continue;
      const coord=(v:number)=>snap?round(Math.round(v*10)/10):round(v);
      const mark={x:coord(hit.x),z:coord(hit.z),y:level};
      if(snap && !input.trace){
        const range=Math.min(.35,hit.distanceTo(ray.ray.origin)*.013);
        for(const axis of ['x','z'] as const) {
          let best=range;
          for(const p of sketch.points) {
            const delta=Math.abs(hit[axis]-p[axis]);
            if(delta<best){best=delta;mark[axis]=p[axis];}
          }
        }
      }
      return mark;
    }
    return null;
  }

  let stroke:Mark[]=[];
  let active:number|undefined;
  const cancel=()=>{stroke=[];active=undefined;};
  function down(e:PointerEvent){
    const input=current();
    if(!input||input.orbit||e.button!==0)return;
    e.stopImmediatePropagation();
    if(!e.isPrimary){cancel();return;}
    const point=pick(e,input);
    if(!point)return;
    canvas.setPointerCapture(e.pointerId);
    active=e.pointerId;
    stroke=[point];
  }
  function move(e:PointerEvent){
    const input=current();
    if(active!==e.pointerId||!input||!stroke.length)return;
    const point=pick(e,input);
    if(!point)return;
    if(input.trace) {
      if(stroke.length<96 && distance(stroke[stroke.length-1],point)>.08)stroke.push(point);
    } else stroke[1]=point;
  }
  function up(e:PointerEvent) {
    const input=current();
    if(active!==e.pointerId||!input||!stroke.length)return;
    const {tool}=input.sketch;
    const a=stroke[0],b=pick(e,input)??a;
    if(input.trace && frame(tool)) {
      const rect=fitFrame([...stroke,b]);
      const diagonal=distance(a,b)>.85*rect.w && rect.d<.12*rect.w;
      if(!diagonal && rect.d>.22 && rect.w>.22) {
        const c=Math.cos(rect.r),s=Math.sin(rect.r);
        const first={x:rect.x-c*rect.w/2+s*rect.d/2,z:rect.z-s*rect.w/2-c*rect.d/2,y:a.y};
        input.onMarks(rectangle([first,{...first,x:first.x+c,z:first.z+s}],rect.w,rect.d));
      } else if(Math.abs(b.x-a.x)>.2&&Math.abs(b.z-a.z)>.2) {
        input.onMarks([a,{...a,x:b.x},b,{...b,x:a.x}]);
      } else input.onMarks([]);
    } else if(!frame(tool)&&!column(tool)&&distance(a,b)>.28 && !input.sketch.points.length) input.onMarks([a,b]);
    else if((tool==='beam'||wall(tool))&&input.sketch.points.length&&
      distance(input.sketch.points[input.sketch.points.length-1],a)<.25&&distance(a,b)>.28) input.onMarks([b]);
    else input.onMarks([a]);
    cancel();
  }
  function paint(){
    const el=overlay(),input=current();
    if(!el||!input)return;
    const ctx=el.getContext('2d');
    if(!ctx)return;
    const w=canvas.clientWidth,h=canvas.clientHeight,k=Math.min(devicePixelRatio,2);
    if(el.width!==Math.round(w*k)||el.height!==Math.round(h*k)){el.width=Math.round(w*k);el.height=Math.round(h*k);}
    ctx.setTransform(k,0,0,k,0,0);
    ctx.clearRect(0,0,w,h);
    const {tool,points}=input.sketch;
    ctx.font='600 12px Segoe UI, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const dot=(p:Mark,color:string,r:number,text='')=>{
      const a=project(p);if(!a.visible)return;
      ctx.beginPath();ctx.arc(a.x,a.y,r,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
      ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
      ctx.fillStyle='white';if(text)ctx.fillText(text,a.x,a.y);
    };
    if(linked(tool)||roof(tool))for(const p of input.parts) if(column(p.type))
      dot({...p.position,y:p.position.y+p.size.y},'#11745f',7);
    const path=stroke.length ? [...points,...stroke] : points;
    ctx.beginPath();ctx.lineWidth=2;ctx.strokeStyle='#e27624';ctx.setLineDash([6,4]);
    for(const [i,p] of path.entries()){
      const a=project(p);
      if(!i)ctx.moveTo(a.x,a.y);else ctx.lineTo(a.x,a.y);
    }
    if((frame(tool)&&path.length===4)||input.sketch.closed)ctx.closePath();
    ctx.stroke();ctx.setLineDash([]);
    if(column(tool)||linked(tool))for(let i=1;i<points.length;i++){
      const a=project(points[i-1]),b=project(points[i]);
      if(Math.hypot(a.x-b.x,a.y-b.y)<65)continue;
      const label=round(distance(points[i-1],points[i]))+' m';
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2,width=ctx.measureText(label).width+12;
      ctx.fillStyle='#153e37';ctx.beginPath();ctx.roundRect(x-width/2,y-10,width,20,5);ctx.fill();
      ctx.fillStyle='white';ctx.fillText(label,x,y);
    }
    points.forEach((p,i)=>dot(p,'#b65213',11,String(i+1)));
  }
  canvas.addEventListener('pointerdown',down,true);
  canvas.addEventListener('pointermove',move,true);
  canvas.addEventListener('pointerup',up,true);
  canvas.addEventListener('pointercancel',cancel,true);
  return {paint,dispose(){
    canvas.removeEventListener('pointerdown',down,true);
    canvas.removeEventListener('pointermove',move,true);
    canvas.removeEventListener('pointerup',up,true);
    canvas.removeEventListener('pointercancel',cancel,true);
  }};
}
