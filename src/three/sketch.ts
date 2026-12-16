import { CATALOG_ITEMS } from '../data/catalog';
import {holes,opening,wall,wallAxis} from './walls';
import type { HousePart, Vec3 } from '../types/model';

export const models = {
  column_round:'Cột tròn', column_square:'Cột vuông', beam:'Xà',
  truss:'Kèo cân', truss_half:'Kèo nửa cân', window:'Cửa sổ', door:'Cửa đi',
  wall_solid:'Tường xây', wall_plank:'Vách gỗ', roof_gable_tile:'Mái ngói', roof_gable_ton:'Mái tôn',
  roof_slope_ton:'Mái một dốc', roof_flat:'Mái bằng', floor:'Nền'
};
export type Tool = keyof typeof models;
export type Mark = Vec3 & {anchor?:string};
export type Sketch = {
  tool:Tool; points:Mark[]; height:number; eave:number; flip:boolean;
  closed:boolean; sill:number; elevation?:number; width?:number;
};
export const column = (t:string)=>t.startsWith('column_');
export const roof = (t:string)=>t.startsWith('roof_');
export const frame = (t:string)=>roof(t)||t==='floor';
export const truss = (t:string)=>t==='truss'||t==='truss_half';
export const linked = (t:string)=>t==='beam'||truss(t);
export const round = (n:number)=>Math.round(n*1000)/1000;
export const distance = (a:Vec3,b:Vec3)=>Math.hypot(b.x-a.x,b.z-a.z);
const angle = (a:Vec3,b:Vec3)=>Math.atan2(b.z-a.z,b.x-a.x);
const yaw = (r:number)=>round((360-r*180/Math.PI)%360);
export function startSketch(tool:Tool):Sketch {
  return {tool,points:[],height:CATALOG_ITEMS.find(c=>c.type===tool)!.defaultSize.y,
    eave:roof(tool) ? .35 : 0,flip:false,closed:false,sill:.9};
}

export function within(p:Vec3, origin:Vec3, rotation:number,w:number,d:number) {
  const a=rotation*Math.PI/180, x=p.x-origin.x,z=p.z-origin.z;
  return Math.abs(x*Math.cos(a)-z*Math.sin(a))<=w/2+.001 &&
    Math.abs(x*Math.sin(a)+z*Math.cos(a))<=d/2+.001;
}
export function baseAt(p:Vec3,parts:HousePart[]) {
  let y=0;
  for(const f of parts) if(f.type==='floor' && within(p,f.position,f.rotationY,f.size.x,f.size.z))
    y=Math.max(y,f.position.y+f.size.y);
  return round(y);
}
export function resizeSpan(points:Mark[],i:number,length:number) {
  const a=points[i], b=points[i+1], r=angle(a,b);
  const delta=length-distance(a,b);
  return points.map((p,j)=>j<=i?p:{x:round(p.x+Math.cos(r)*delta),z:round(p.z+Math.sin(r)*delta),y:p.y});
}

// Fit a rotated rectangle to four unordered corners or a sampled outline.
export function fitFrame(points:Mark[]) {
  let best={area:Infinity,x:0,z:0,w:0,d:0,r:0};
  for(let i=0;i<points.length;i++) for(let j=i+1;j<points.length;j++) {
    if(distance(points[i],points[j])<.05) continue;
    const r=angle(points[i],points[j]), c=Math.cos(r),s=Math.sin(r);
    let l=Infinity,b=Infinity,h=-Infinity,t=-Infinity;
    for(const p of points) {
      const u=p.x*c+p.z*s, v=p.z*c-p.x*s;
      l=Math.min(l,u);h=Math.max(h,u);b=Math.min(b,v);t=Math.max(t,v);
    }
    const w=h-l,d=t-b,area=w*d;
    if(area>=best.area-.00001) continue;
    best={area,x:((l+h)*c-(b+t)*s)/2,z:((l+h)*s+(b+t)*c)/2,w,d,r};
  }
  if(best.w<best.d) best={...best,w:best.d,d:best.w,r:best.r+Math.PI/2};
  best.r=Math.atan2(Math.sin(2*best.r),Math.cos(2*best.r))/2;
  if(Math.abs(best.r)<.035) best.r=0;
  return best;
}
export function rectangle(points:Mark[],width:number,depth:number) {
  const a=points[0],r=angle(a,points[1]),c=Math.cos(r),s=Math.sin(r);
  const sign=points.slice(2).reduce((sum,p)=>sum+(p.z-a.z)*c-(p.x-a.x)*s,0)<0?-1:1;
  return [[0,0],[width,0],[width,depth],[0,depth]].map(([u,v])=>({
    x:round(a.x+c*u-sign*s*v),y:a.y,z:round(a.z+s*u+sign*c*v)
  }));
}

export function draft(sketch:Sketch,parts:HousePart[]) {
  const {tool,points,height,eave,closed,flip,sill,elevation}=sketch;
  const item=CATALOG_ITEMS.find(c=>c.type===tool)!;
  const additions:HousePart[]=[];
  const problem=(message:string)=>({additions:[] as HousePart[],message});
  function add(position:Vec3,rotationY=0,x=item.defaultSize.x,z=item.defaultSize.z) {
    additions.push({id:'sketch-'+additions.length,name:models[tool],type:tool,
      position:{x:round(position.x),y:round(position.y),z:round(position.z)},
      size:{x:round(x),y:height,z:round(z)},rotationY,material:item.defaultMaterial,isRoof:item.isRoof});
  }
  if(!points.length) return problem(column(tool)?'Chấm từng chân cột trên nền':frame(tool)?
    'Chấm 4 góc hoặc kéo vẽ khung':linked(tool)?'Chọn hai đầu cột hoặc chấm hai điểm':
    opening(tool)?'Chạm tường xây để đặt cửa hoặc kéo một nét':'Chấm hai đầu hoặc kéo một nét');
  if(column(tool)) {
    for(const p of points) {
      const y=baseAt(p,parts);
      if([...parts,...additions].some(o=>column(o.type)&&distance(o.position,p)<(o.size.x+item.defaultSize.x)/2-.001 &&
        o.position.y<y+height && o.position.y+o.size.y>y)) return problem('Hai cột trùng nhau. Lùi điểm hoặc chỉnh khoảng cách.');
      add({...p,y});
    }
  } else if(frame(tool)) {
    if(points.length!==4) return problem('Đã chấm '+points.length+'/4 góc');
    const rect=fitFrame(points);
    if(rect.w<.25||rect.d<.25) return problem('Khung quá hẹp. Chấm lại các góc.');
    const center={x:rect.x,z:rect.z,y:0};
    const supports=parts.filter(p=>within(p.position,center,yaw(rect.r),rect.w+.1,rect.d+.1));
    let y=0;
    if(roof(tool)) {
      for(const p of supports) {
        if(column(p.type)||p.type==='beam'||wall(p.type)) y=Math.max(y,p.position.y+p.size.y);
        if(truss(p.type)) y=Math.max(y,p.position.y,p.position.y+p.size.y-height);
      }
      y=elevation??(y||baseAt(center,parts)+3);
    }
    const rotated=flip && tool!=='roof_slope_ton';
    add({...center,y},yaw(rect.r+(flip?(rotated?Math.PI/2:Math.PI):0)),
      (rotated?rect.d:rect.w)+2*eave,(rotated?rect.w:rect.d)+2*eave);
  } else if(opening(tool)&&points[0].anchor){
    const host=parts.find(p=>p.type==='wall_solid'&&p.id===points[0].anchor);
    if(!host)return problem('Chọn lại tường xây.');
    const axis=wallAxis(host);
    const u=axis.along(points[0]),v=points[1]?axis.along(points[1]):u;
    const width=sketch.width??(points[1]?round(Math.abs(v-u)):item.defaultSize.x);
    const bottom=tool==='window'?sill:0,top=bottom+height;
    if(width<.4||height<.4||width>host.size.x||top>host.size.y+.001)
      return problem('Cửa không vừa tường. Chỉnh chiều rộng, cao hoặc bậu cửa.');
    const limit=(host.size.x-width)/2;
    const center=Math.max(-limit,Math.min(limit,(u+v)/2));
    if(holes(host,parts).some(o=>o.left<center+width/2&&o.right>center-width/2&&o.bottom<top&&o.top>bottom))
      return problem('Trùng ô cửa. Chọn vị trí khác.');
    const pos=axis.point(center);
    add({x:pos.x,y:host.position.y+bottom,z:pos.z},host.rotationY,width,Math.max(host.size.z+.03,item.defaultSize.z));
  } else {
    if(points.length<2) return problem('Chọn điểm thứ hai');
    const path=closed&&points.length>2?[...points,points[0]]:points;
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i],len=distance(a,b);
      if(len<.15) return problem('Hai điểm quá gần nhau.');
      const mid={x:(a.x+b.x)/2,z:(a.z+b.z)/2,y:0};
      const base=baseAt(mid,parts);
      let y=base+(tool==='window'?sill:0);
      if(linked(tool)) {
        const ends=[a,b].filter(p=>p.anchor);
        if(ends.length===2 && Math.abs(a.y-b.y)>.01 && elevation===undefined)
          return problem('Hai đầu cột lệch cao độ. Nhập cao độ đặt thanh.');
        y=ends[0]?.y??base+3;
        if(truss(tool)) {
          for(const p of parts) if(p.type==='beam'&&[a,b].some(pt=>within(pt,p.position,p.rotationY,p.size.x+.15,p.size.z+.15)))
            y=Math.max(y,p.position.y+p.size.y);
        }
      }
      const width=opening(tool)?sketch.width??len:len;
      if(opening(tool)&&(width<.4||height<.4))return problem('Cửa cần rộng và cao ít nhất 40 cm.');
      add({...mid,y:elevation??y},yaw(angle(a,b)+(flip?Math.PI:0)),width);
    }
  }
  if(additions.some(p=>![...Object.values(p.position),...Object.values(p.size)].every(Number.isFinite)||
    p.size.x>50.001||p.size.z>50.001||p.size.y<.08||p.size.y>20||p.position.y<0))
    return problem('Kiểm tra kích thước. Giới hạn mỗi cạnh 50 m, cao 20 m.');
  const first=additions[0];
  const sizes=frame(tool)?first.size.x+' × '+first.size.z+' m':column(tool)?'cao '+height+' m':
    opening(tool)?first.size.x+' × '+height+' m':round(additions.reduce((n,p)=>n+p.size.x,0))+' m';
  return {additions,message:additions.length+' '+models[tool].toLowerCase()+' · '+sizes+
    (linked(tool)||roof(tool)?' · đặt ở '+first.position.y+' m':'')};
}
