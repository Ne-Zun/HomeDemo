import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Hand, Pencil, RotateCw, SlidersHorizontal, Sparkles, Undo2, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { ComponentModelMap, HousePart, CameraPreset } from '../types/model';
import { Viewport3D, type Viewport3DHandle } from './Viewport3D';
import { column, distance, draft, frame, linked, models, rectangle, resizeSpan, roof, round,
  startSketch, type Mark, type Sketch, type Tool } from '../three/sketch';
import './paint.css';
import {opening,wall} from '../three/walls';
import {CATALOG_ITEMS} from '../data/catalog';

type Props={
  parts:HousePart[]; modelsMap:ComponentModelMap; sideways:boolean; onTurn:()=>void;
  onApply:(items:HousePart[])=>void; onExit:()=>void; onUndo:()=>void; canUndo:boolean;
};
const idle=()=>{};
const noCut={mode:'none' as const,value:0,inverted:false};
function Meter({label,value,change,min=.08,max=50}:{label:string;value:number;change:(n:number)=>void;min?:number;max?:number}) {
  const [text,setText]=useState(String(round(value)));
  useEffect(()=>setText(String(round(value))),[value]);
  return <label>{label}<input inputMode="decimal" value={text} onChange={e=>setText(e.target.value)}
    onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur();}}
    onBlur={()=>{
      const n=Number(text.trim().replace(',','.'));
      if(text.trim()&&Number.isFinite(n)&&n>=min&&n<=max) change(round(n));
      else setText(String(round(value)));
    }}/></label>;
}

export function PaintDraw({parts,modelsMap,sideways,onTurn,onApply,onExit,onUndo,canUndo}:Props) {
  const view=useRef<Viewport3DHandle>(null);
  const [sketch,setSketch]=useState(()=>startSketch('column_round'));
  const {points,tool}=sketch;
  const [orbit,setOrbit]=useState(false);
  const [trace,setTrace]=useState(false);
  const [snap,setSnap]=useState(true);
  const [settings,setSettings]=useState(false);
  const [message,setMessage]=useState('');
  const [prompt,setPrompt]=useState('');
  const [code,setCode]=useState(()=>sessionStorage.getItem('moc-access')||'');
  const [busy,setBusy]=useState(false);
  const [showRoof,setShowRoof]=useState(false);
  const [recent,setRecent]=useState<Mark[]>([]);
  const patch=(change:Partial<Sketch>)=>{setMessage('');setSketch(prev=>({...prev,...change}));};
  const result=useMemo(()=>draft(sketch,parts),[sketch,parts]);
  const scene=useMemo(()=>parts.filter(p=>showRoof||!p.isRoof).concat(result.additions),[parts,result,showRoof]);
  const highlights=useMemo(()=>new Set(result.additions.map(p=>p.id)),[result]);
  const supports=parts.filter(p=>column(p.type));
  const anchors=recent.length===4?recent:supports.map(p=>({...p.position,y:p.position.y+p.size.y,anchor:p.id}));
  function followColumns(){
    const x=anchors.reduce((v,p)=>v+p.x,0)/4,z=anchors.reduce((v,p)=>v+p.z,0)/4;
    const angle=(p:Mark)=>Math.atan2(p.z-z,p.x-x);
    patch({points:[...anchors].sort((a,b)=>angle(a)-angle(b)),closed:tool==='beam'});
  }
  const corners=points.length===4 && (column(tool)||frame(tool));
  const chooseView=(preset:CameraPreset)=>view.current?.setCameraPreset(preset);
  useEffect(()=>{
    const id=requestAnimationFrame(()=>view.current?.setCameraPreset('top'));
    return ()=>cancelAnimationFrame(id);
  },[]);
  function discard(){
    return !points.length || window.confirm('Bỏ các điểm chưa dựng?');
  }
  function changeTool(next:Tool) {
    if(next===tool||!discard())return;
    setSketch(startSketch(next));setSettings(false);setOrbit(false);setTrace(false);
    setMessage('');setPrompt('');setShowRoof(false);
  }
  function onMarks(marks:Mark[]) {
    if(opening(tool)&&marks[0]?.anchor){
      const dragged=marks[1]?.anchor===marks[0].anchor;
      patch({points:dragged?marks:[marks[0]],width:dragged?undefined:sketch.width});return;
    }
    if(opening(tool)&&points[0]?.anchor){patch({points:marks});return;}
    if(!marks.length){setMessage('Kéo chéo khung hoặc vẽ quanh bốn cạnh.');return;}
    if(trace&&frame(tool)){patch({points:marks});setTrace(false);return;}
    if(frame(tool)&&points.length===4){setMessage('Đã đủ 4 góc. Dựng hoặc lùi điểm để sửa.');return;}
    if(!column(tool)&&!frame(tool)&&tool!=='beam'&&!wall(tool)&&points.length===2){
      setMessage('Đã có hai đầu. Bấm Dựng để lưu.');return;
    }
    if(points.length>=60){setMessage('Tối đa 60 điểm mỗi lượt.');return;}
    if((tool==='beam'||wall(tool))&&points.length>2&&distance(points[0],marks[0])<.05){
      patch({closed:true});return;
    }
    if(points.some(p=>distance(p,marks[0])<.05)){setMessage('Trùng điểm. Chọn vị trí khác.');return;}
    patch({points:[...points,...marks]});
  }
  function apply(){
    if(!result.additions.length)return;
    onApply(result.additions);
    if(column(tool))setRecent(result.additions.map(p=>({...p.position,y:p.position.y+p.size.y,anchor:'column'})));
    setShowRoof(roof(tool));setSettings(false);setPrompt('');
    setSketch({...sketch,points:[],closed:false});setTrace(false);
    setMessage('Đã dựng '+result.additions.length+' '+models[tool].toLowerCase()+'. Chọn mẫu tiếp theo.');
  }
  function adjust(data:Record<string,unknown>) {
    if(typeof data.question==='string'&&data.question)throw Error(data.question.slice(0,160));
    const changes:Partial<Sketch>={};
    function read(key:string,min:number,max:number){
      const v=data[key];
      if(typeof v!=='number'||!Number.isFinite(v)||v<min||v>max)throw Error('Số đo phải từ '+min+' đến '+max+' m.');
      return round(v);
    }
    if(data.height!=null)changes.height=read('height',.08,20);
    if(data.eave!=null&&roof(tool))changes.eave=read('eave',0,5);
    if(data.sill!=null&&tool==='window')changes.sill=read('sill',0,20);
    if(data.elevation!=null&&(roof(tool)||linked(tool)))changes.elevation=read('elevation',0,50);
    if(opening(tool)&&data.width!=null){
      changes.width=read('width',.4,50);
    } else if(data.width!=null||data.depth!=null){
      if(!corners)throw Error('Chấm 4 góc theo thứ tự quanh khung trước.');
      changes.points=rectangle(points,data.width==null?distance(points[0],points[1]):read('width',.2,50),
        data.depth==null?distance(points[1],points[2]):read('depth',.2,50));
    } else if(data.spacing!=null&&column(tool)&&points.length>1){
      const spacing=read('spacing',.2,50);
      changes.points=points.slice(1).reduce((arr,_,i)=>resizeSpan(arr,i,spacing),points);
    }
    if(!Object.keys(changes).length)throw Error('Hãy nêu số đo cho mẫu đang vẽ.');
    patch(changes);
  }
  async function ask(){
    if(busy||!prompt.trim()||!code.trim())return;
    setBusy(true);setMessage('');
    try{
      const res=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json','x-moc-code':code.trim()},
        body:JSON.stringify({sketch:true,prompt,selected:tool,columns:points.length})});
      const data=await res.json();
      if(!res.ok){setMessage(data.error);return;}
      sessionStorage.setItem('moc-access',code.trim());
      adjust(data.plan);
      setSettings(false);
    }catch(e){setMessage(e instanceof Error&&e.name==='Error'?e.message:'Không kết nối được Gemini. Có thể nhập số đo trực tiếp.');}
    finally{setBusy(false);}
  }
  return <div className="editor paint" data-sideways={sideways}>
    <div className="paint-head">
      <button onClick={()=>{if(discard())onExit();}} aria-label="Về kéo thả"><ArrowLeft size={18}/><span>Kéo thả</span></button>
      <strong>Paint &amp; Draw AI</strong>
      <select aria-label="Chọn mẫu vẽ" value={tool} onChange={e=>changeTool(e.target.value as Tool)}>
        {Object.entries(models).map(([type,label])=><option key={type} value={type}>{label}</option>)}
      </select>
      <button className="turn-screen compact-only" aria-label="Xoay màn hình" onClick={onTurn}><RotateCw size={17}/></button>
    </div>
    <div className="paint-tools">
      <button aria-pressed={!orbit} onClick={()=>setOrbit(false)}><Pencil size={15}/>Vẽ</button>
      <button aria-pressed={orbit} onClick={()=>setOrbit(true)}><Hand size={15}/>Xoay</button>
      <button onClick={()=>chooseView('top')}>Trên</button>
      <button onClick={()=>chooseView('iso')}>3D</button>
      <button aria-label="Phóng to" onClick={()=>view.current?.zoomBy(.8)}><ZoomIn size={17}/></button>
      <button aria-label="Thu nhỏ" onClick={()=>view.current?.zoomBy(1.25)}><ZoomOut size={17}/></button>
    </div>
    <div className="paint-stage">
      <Viewport3D ref={view} parts={scene} highlights={highlights} componentModels={modelsMap} selectedId={null}
        drawing={{sketch,parts,orbit,trace,snap,onMarks}} section={noCut} roofMode="normal" guidesEnabled={false}
        measuring={false} gridStep={.1} showGrid presentationMode={false}
        onSelectPart={idle} onMovePart={idle} onDropNewPart={idle}/>
    </div>
    <div className="paint-bottom">
      <div className="paint-options">
        {frame(tool)&&<button aria-pressed={trace} onClick={()=>{setTrace(!trace);setOrbit(false);setMessage('');}}>{trace?'Chấm góc':'Vẽ khung'}</button>}
        {(tool==='beam'||wall(tool))&&points.length>2&&<button aria-pressed={sketch.closed} onClick={()=>patch({closed:!sketch.closed})}>Khép kín</button>}
        {(roof(tool)||tool==='truss_half')&&<button onClick={()=>patch({flip:!sketch.flip})}>Đảo hướng</button>}
        {(roof(tool)||tool==='beam')&&!points.length&&anchors.length===4&&<button onClick={followColumns}>{recent.length===4?'Theo 4 cột vừa dựng':'Theo 4 cột'}</button>}
        {points.length>0&&<button onClick={()=>patch({points:[],closed:false})}>Bỏ nét</button>}
        <button aria-pressed={snap} onClick={()=>setSnap(!snap)}>Lưới 10 cm</button>
        {parts.some(p=>p.isRoof)&&<button onClick={()=>setShowRoof(!showRoof)}>{showRoof?'Ẩn mái đã dựng':'Hiện mái đã dựng'}</button>}
      </div>
      <div role="status">{orbit?'Kéo để đổi góc nhìn · Bấm Vẽ để tiếp tục':message||(trace?'Kéo chéo hoặc vẽ theo đường bao':result.message)}</div>
      <div className="paint-actions">
        <button disabled={!points.length&&!canUndo} onClick={()=>{
          if(points.length)patch({points:points.slice(0,-1),closed:false});
          else {onUndo();setMessage('');setRecent([]);}
        }}><Undo2 size={16}/>{points.length?'Lùi điểm':'Hoàn tác'}</button>
        <button onClick={()=>{setMessage('');setSettings(true);}}><SlidersHorizontal size={16}/>Số đo · AI</button>
        <button className="paint-save" onClick={apply} disabled={!result.additions.length}><Check size={16}/>Dựng {result.additions.length||''}</button>
      </div>
    </div>
    {settings&&<div className="assistant-layer" onClick={e=>{if(e.target===e.currentTarget&&!busy)setSettings(false);}}>
      <section className="assistant measures" role="dialog" aria-label="Chỉnh số đo">
        <div className="ai-title">{models[tool]} · mét<button aria-label="Đóng số đo" disabled={busy} onClick={()=>setSettings(false)}><X size={18}/></button></div>
        <fieldset disabled={busy}>
          <div className="meter-grid">
            <Meter label={tool==='floor'?'Dày':'Cao'} max={20} value={sketch.height} change={height=>patch({height})}/>
            {opening(tool)&&<Meter label="Rộng" min={.4} value={sketch.width??result.additions[0]?.size.x??CATALOG_ITEMS.find(c=>c.type===tool)!.defaultSize.x} change={width=>patch({width})}/>}
            {tool==='window'&&<Meter label="Cao bậu" min={0} value={sketch.sill} change={sill=>patch({sill})}/>}
            {roof(tool)&&<Meter label="Đua mỗi phía" min={0} max={5} value={sketch.eave} change={eave=>patch({eave})}/>}
            {(roof(tool)||linked(tool))&&<Meter label="Cao độ đáy" min={0} value={sketch.elevation??result.additions[0]?.position.y??3} change={elevation=>patch({elevation})}/>}
          </div>
          {sketch.elevation!==undefined&&<button onClick={()=>patch({elevation:undefined})}>Tự bắt cao độ</button>}
          {corners&&<>
            <h3>Chỉnh thành khung chữ nhật</h3>
            <p>Giữ góc 1 và hướng 1 → 2. Chấm theo thứ tự quanh khung.</p>
            <button onClick={()=>patch({points:rectangle(points,distance(points[0],points[1]),distance(points[1],points[2]))})}>Căn vuông 4 góc</button>
            <div className="meter-grid">
              <Meter label="Cạnh 1–2" min={.2} value={distance(points[0],points[1])} change={width=>adjust({width})}/>
              <Meter label="Cạnh 2–3" min={.2} value={distance(points[1],points[2])} change={depth=>adjust({depth})}/>
            </div>
          </>}
          {column(tool)&&points.length>1&&<>
            <h3>Khoảng cách tim cột</h3><p>Đổi từng đoạn sẽ dịch các điểm phía sau cùng hướng.</p>
            <div className="meter-grid">{points.slice(1).map((p,i)=><Meter key={i} label={'Cột '+(i+1)+' → '+(i+2)}
              value={distance(points[i],p)} change={n=>patch({points:resizeSpan(points,i,n)})}/>)}</div>
          </>}
          <h3>Chỉnh nhanh bằng Gemini</h3>
          <p>Gửi câu lệnh, mẫu đang vẽ và số điểm. Không gửi tọa độ.</p>
          <input aria-label="Yêu cầu chỉnh nét" maxLength={400} value={prompt} onChange={e=>setPrompt(e.target.value)}
            placeholder={corners?'Khung 6 × 4 m, cao 3,2 m':'Ví dụ, cao 3,2 m'}/>
          <input aria-label="Mã truy cập AI" type="password" maxLength={64} value={code} onChange={e=>setCode(e.target.value)} placeholder="Mã truy cập AI"/>
          <button disabled={!prompt.trim()||!code.trim()} onClick={ask}><Sparkles size={16}/>{busy?'Đang tính…':'Chỉnh theo lời nhắn'}</button>
          {message&&<p role="alert">{message}</p>}
          <button className="ai-submit" onClick={()=>setSettings(false)}>Xem bản vẽ</button>
        </fieldset>
      </section>
    </div>}
  </div>;
}
