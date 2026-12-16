import * as THREE from 'three';
import type { Guide } from './snapUtils';

export function drawGuides(canvas:HTMLCanvasElement, camera:THREE.Camera, guides:Guide[], y:number) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w=canvas.clientWidth, h=canvas.clientHeight;
  const scale = Math.min(devicePixelRatio,2);
  if (canvas.width !== Math.round(w*scale) || canvas.height !== Math.round(h*scale)) {
    canvas.width=Math.round(w*scale);
    canvas.height=Math.round(h*scale);
  }
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,w,h);
  ctx.font='600 12px Segoe UI, sans-serif';
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  const labels:{x:number;y:number;text:string;color:string;width:number}[]=[];
  for (const g of guides) {
    const project = (n:number) => {
      const v = new THREE.Vector3(g.axis==='x'?n:g.cross,y,g.axis==='z'?n:g.cross).project(camera);
      return {x:(v.x+1)*w/2,y:(1-v.y)*h/2,depth:v.z};
    };
    const a=project(g.from), b=project(g.to);
    if (a.depth>1 || b.depth>1) continue;
    const align = g.kind==='align';
    const color = align ? '#ec2687' : g.kind==='equal' ? '#00836b' : '#b51965';
    const angle = Math.atan2(b.y-a.y,b.x-a.x);
    const dx=Math.sin(angle)*5, dy=Math.cos(angle)*5;
    ctx.beginPath();
    ctx.moveTo(a.x,a.y); ctx.lineTo(b.x,b.y);
    if (!align) for (const p of [a,b]) {
      ctx.moveTo(p.x-dx,p.y+dy); ctx.lineTo(p.x+dx,p.y-dy);
    }
    ctx.setLineDash(align?[6,4]:[]);
    ctx.strokeStyle='#ffffffbb'; ctx.lineWidth=3.5; ctx.stroke();
    ctx.strokeStyle=color; ctx.lineWidth=1.7; ctx.stroke();
    if (align) continue;
    const text=(g.kind==='equal'?'= ':'')+Math.abs(g.to-g.from).toLocaleString('vi-VN',{maximumFractionDigits:3})+' m';
    const width=ctx.measureText(text).width+16;
    const x=Math.max(width/2+3,Math.min(w-width/2-3,(a.x+b.x)/2));
    let top=Math.max(15,Math.min(h-15,(a.y+b.y)/2));
    for(let i=0;i<4 && labels.some(l=>Math.abs(l.x-x)<(width+l.width)/2+3 && Math.abs(l.y-top)<24);i++) top-=25;
    labels.push({x,y:top,text,width,color});
  }
  for (const label of labels) {
    ctx.fillStyle=label.color;
    ctx.beginPath();
    ctx.roundRect(label.x-label.width/2,label.y-11,label.width,22,6);
    ctx.fill();
    ctx.fillStyle='white';
    ctx.fillText(label.text,label.x,label.y);
  }
}
