import { buildSync } from 'esbuild';
import assert from 'node:assert/strict';
import test from 'node:test';

const bundle=buildSync({entryPoints:['src/three/sketch.ts'],format:'esm',bundle:true,write:false});
const {startSketch,draft,rectangle,resizeSpan,distance,models}=await import(
  'data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
const corners=rectangle([{x:0,y:0,z:0},{x:3,y:0,z:4}],6,4);
const draw=(tool,points,parts=[],options={})=>draft({...startSketch(tool),points,...options},parts).additions;
const columns=draw('column_round',corners,[],{height:3.2});
const heads=columns.map(p=>({...p.position,y:p.size.y,anchor:p.id}));
test('Rotated wall openings follow wall level and reject overlaps and oversize',()=>{
  const [wall]=draw('wall_solid',corners.slice(0,2));
  wall.id='wall';wall.position.y=.2;
  const at=x=>({x:x*.6,y:.2,z:x*.8,anchor:wall.id});
  const [door]=draw('door',[at(1)], [wall]);
  assert.equal(door.rotationY,wall.rotationY);
  assert.equal(door.position.y,.2);
  assert.equal(draw('window',[at(1)],[wall,door]).length,0);
  assert.equal(draw('window',[at(4)],[wall,door],{sill:2.8}).length,0);
  const [win]=draw('window',[at(4)],[wall,door],{width:1.5});
  assert.equal(win.position.y,1.1);
  assert.equal(win.size.x,1.5);
});
test('Column spacing keeps the following spans intact',()=>{
  const moved=resizeSpan(corners,0,8);
  assert.equal(distance(moved[0],moved[1]),8);
  assert.equal(distance(corners[0],corners[1]),6);
  assert.ok(Math.abs(distance(moved[2],moved[3])-6)<.001);
  assert.equal(draw('column_square',corners,columns).length,0);
});
test('Beams, trusses and roof on a rotated frame',()=>{
  const beams=draw('beam',heads,columns,{closed:true});
  assert.deepEqual(beams.map(b=>b.size.x),[6,4,6,4]);
  assert.equal(beams[0].position.y,3.2);
  const parts=[...columns,...beams];
  const level=3.2+beams[0].size.y;
  for(const tool of ['truss','truss_half','roof_gable_tile','roof_gable_ton','roof_slope_ton','roof_flat']){
    const [p]=draw(tool,tool.startsWith('roof')?heads:heads.slice(0,2),parts);
    assert.ok(Math.abs(p.position.y-level)<.001);
    if(tool.startsWith('roof')) assert.deepEqual([p.size.x,p.size.z],[6.7,4.7]);
  }
  assert.equal(draw('beam',[heads[0],{...heads[1],y:4}],columns).length,0);
});
test('Reject degenerate outlines and support every tool',()=>{
  for(const tool of Object.keys(models))assert.equal(draw(tool,[]).length,0);
  assert.equal(draw('floor',Array(4).fill(corners[0])).length,0);
  assert.equal(draw('window',corners.slice(0,2))[0].position.y,.9);
});

