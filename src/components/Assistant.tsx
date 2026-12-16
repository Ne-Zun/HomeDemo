import { useEffect, useRef, useState } from 'react';
import { Sparkles, X, ArrowRight, LoaderCircle } from 'lucide-react';
import { isColumn, propose, type Plan, type Preview } from '../assistant';
import type { HousePart } from '../types/model';

type Props = {
  parts:HousePart[];
  selected:HousePart|null;
  preview:Preview|null;
  onPreview:(next:Preview|null)=>void;
  onApply:()=>void;
  onClose:()=>void;
};

export function Assistant({parts,selected,preview,onPreview,onApply,onClose}:Props) {
  const [prompt,setPrompt]=useState('');
  const [code,setCode]=useState(()=>sessionStorage.getItem('moc-access')||'');
  const [editCode,setEditCode]=useState(!code);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const controller=useRef<AbortController|null>(null);
  useEffect(()=>()=>controller.current?.abort(),[]);
  const columns=parts.filter(isColumn).length;
  const quick:[string,Plan][]=[
    ['Nền 12 × 8 m',{action:'floor',width:12,depth:8,material:'floral'}],
    ['Thêm 8 cột · 2 hàng',{action:'add',count:8,rows:2,type:'column_round'}],
  ];
  if (columns>1) {
    quick.push(['Chia đều '+columns+' cột',{action:'arrange',rows:1}]);
    if (columns%2===0) quick.push(['Xếp thành 2 hàng',{action:'arrange',rows:2}]);
  }
  if (selected && selected.type!=='floor') quick.push(['Căn giữa nền',{action:'center'}],['Xoay 90°',{action:'rotate'}]);
  function show(plan:Plan) {
    setError('');
    try { onPreview(propose(plan,parts,selected?.id??null)); }
    catch(e) { setError(e instanceof Error?e.message:'Chưa thể thực hiện.'); }
  }
  async function request() {
    if (busy || !prompt.trim()) return;
    if (!code.trim()) {setEditCode(true);setError('Nhập mã truy cập AI của nhóm.');return;}
    const abort=new AbortController();
    controller.current=abort;
    setBusy(true);setError('');
    try {
      const response=await fetch('/api/assistant',{
        method:'POST',signal:abort.signal,
        headers:{'Content-Type':'application/json','x-moc-code':code.trim()},
        body:JSON.stringify({prompt:prompt.trim(),selected:selected?.type,columns})
      });
      if (response.status===401) {sessionStorage.removeItem('moc-access');setEditCode(true);}
      const data=await response.json();
      if (!response.ok || !data.plan) {setError(data.error || 'Chưa nhận được phương án.');return;}
      sessionStorage.setItem('moc-access',code.trim());setEditCode(false);
      show(data.plan);
    } catch {
      if (!abort.signal.aborted) setError('Không kết nối được trợ lý. Thử thao tác nhanh bên trên.');
    } finally {setBusy(false);}
  }
  return <div className="assistant-layer" data-preview={!!preview}
    onKeyDown={e=>{
      if(e.key!=='Tab')return;
      const controls=e.currentTarget.querySelectorAll<HTMLElement>('button:enabled,textarea:enabled,input:enabled');
      const end=controls[controls.length-1];
      if(e.shiftKey && e.target===controls[0]) {e.preventDefault();end.focus();}
      if(!e.shiftKey && e.target===end) {e.preventDefault();controls[0].focus();}
    }}
    onClick={e=>{if(e.target===e.currentTarget && !preview)onClose();}}>
    <section className="assistant" role="dialog" aria-modal="true" aria-label="Trợ lý Mộc">
      <div className="ai-title"><Sparkles size={19}/>{preview?'Xem trước · Chưa lưu':'Trợ lý Mộc'}
        <button autoFocus onClick={onClose} aria-label="Đóng trợ lý"><X size={19}/></button>
      </div>
      {preview ? <>
        <p className="ai-summary">{preview.summary}</p>
        <div className="ai-actions">
          <button onClick={()=>onPreview(null)}>Sửa yêu cầu</button>
          <button className="ai-submit" onClick={onApply}>Áp dụng</button>
        </div>
      </> : <>
        <p>{selected?'Đang chọn '+selected.name+(selected.locked?' · Đã khóa':''):'Bản vẽ có '+columns+' cột'} · Đơn vị mét</p>
        <h3>Thao tác nhanh</h3>
        <div className="ai-quick">{quick.map(([label,plan])=>
          <button disabled={busy} key={label} onClick={()=>show(plan)}>{label}</button>)}</div>
        <form onSubmit={e=>{e.preventDefault();void request();}}>
          <label htmlFor="ai-prompt">Yêu cầu bằng tiếng Việt</label>
          <textarea id="ai-prompt" rows={3} value={prompt} disabled={busy} maxLength={400}
            placeholder="Ví dụ, xếp 8 cột thành 2 hàng, cách nhau 3 m. Có thể dùng mic trên bàn phím."
            onChange={e=>setPrompt(e.target.value)}/>
          {editCode ? <input type="password" aria-label="Mã truy cập AI" autoComplete="off" maxLength={64}
            placeholder="Mã truy cập AI của nhóm" value={code} onChange={e=>setCode(e.target.value)}/>
            : <button type="button" onClick={()=>{sessionStorage.removeItem('moc-access');setCode('');setEditCode(true);}}>Quên mã trên tab này</button>}
          <p>Gemini nhận câu lệnh, loại khối đang chọn và số cột. Mã chỉ lưu trong tab này.</p>
          {error && <p role="alert">{error}</p>}
          <button className="ai-submit" disabled={busy||!prompt.trim()}>
            {busy?<><LoaderCircle className="animate-spin" size={16}/> Đang tính…</>:<>Xem phương án <ArrowRight size={16}/></>}
          </button>
        </form>
      </>}
    </section>
  </div>;
}
