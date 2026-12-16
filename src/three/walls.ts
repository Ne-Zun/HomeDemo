import type {HousePart,Vec3} from '../types/model';

export const opening=(t:string)=>t==='door'||t==='window';
export const wall=(t:string)=>t==='wall_solid'||t==='wall_plank';

export function wallAxis(p:HousePart){
  const r=p.rotationY*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  const {x,y,z}=p.position;
  return {
    along:(q:Vec3)=>(q.x-x)*c-(q.z-z)*s,
    normal:(q:Vec3)=>(q.x-x)*s+(q.z-z)*c,
    point:(u:number)=>({x:x+c*u,y,z:z-s*u,anchor:p.id})
  };
}

export function holes(p:HousePart,parts:HousePart[]){
  const axis=wallAxis(p);
  return parts.flatMap(q=>{
    if(!opening(q.type)||Math.abs(axis.normal(q.position))>.02||
      Math.abs(Math.sin((p.rotationY-q.rotationY)*Math.PI/180))>.002)return [];
    const u=axis.along(q.position),bottom=q.position.y-p.position.y;
    const left=u-q.size.x/2,right=u+q.size.x/2,top=bottom+q.size.y;
    if(left< -p.size.x/2-.002||right>p.size.x/2+.002||bottom<-.002||top>p.size.y+.002)return [];
    return [{left,right,bottom,top}];
  });
}

// Split the wall at jambs and fill only the vertical spans outside openings.
export function panels(p:HousePart,parts:HousePart[]){
  const cuts=holes(p,parts).sort((a,b)=>a.bottom-b.bottom);
  const edges=[-p.size.x/2,p.size.x/2,...cuts.flatMap(o=>[o.left,o.right])].sort((a,b)=>a-b);
  const boxes=[];
  for(let i=1;i<edges.length;i++){
    const l=edges[i-1],r=edges[i],x=(l+r)/2;
    if(r-l<.001)continue;
    let y=0;
    for(const o of cuts){
      if(x<=o.left||x>=o.right)continue;
      if(o.bottom>y+.001)boxes.push({x,y:(y+o.bottom)/2,w:r-l,h:o.bottom-y});
      y=Math.max(y,o.top);
    }
    if(y<p.size.y-.001)boxes.push({x,y:(y+p.size.y)/2,w:r-l,h:p.size.y-y});
  }
  return boxes;
}
