import { CATALOG_ITEMS } from './data/catalog';
import { MATERIAL_LIST } from './data/materials';
import type { HousePart, Vec3 } from './types/model';
import { computeSmartDropPosition } from './three/snapUtils';

export type Plan = Record<string,unknown> & {action:string};
export type Preview = {parts:HousePart[]; summary:string; focus:string; highlights:Set<string>};
export const isColumn = (p:HousePart) => p.type==='column_round' || p.type==='column_square';
const round = (n:number) => Math.round(n*1000)/1000;
const center = {x:0,y:0,z:0};
function check(ok:unknown,message:string): asserts ok {
  if (!ok) throw new Error(message);
}
function dimensions(p:HousePart) {
  return p.rotationY%180===0 ? [p.size.x,p.size.z] : [p.size.z,p.size.x];
}
function describe(p:HousePart) {
  const {x,y,z}=p.size;
  return p.name+' · '+[x,z,y].join(' × ')+' m (ngang, sâu, cao) · '+
    MATERIAL_LIST.find(m=>m.id===p.material)?.label;
}

// Only translate supported operations. Never copy arbitrary model fields into the drawing.
export function propose(plan:Plan,parts:HousePart[],selectedId:string|null):Preview {
  const selected=parts.find(p=>p.id===selectedId);
  const floors=parts.filter(p=>p.type==='floor');
  const floor=selected?.type==='floor' ? selected : floors[0];
  const origin=floor?.position ?? center;
  const top=round(origin.y+(floor?.size.y ?? 0));
  const [width,depth]=floor ? dimensions(floor) : [0,0];
  const num=(key:string,fallback:number,min:number,max:number) => {
    const n=plan[key] ?? fallback;
    check(typeof n==='number' && Number.isFinite(n) && n>=min && n<=max,
      'Thông số ngoài phạm vi '+min+' đến '+max+'. Hãy kiểm tra lại.');
    return round(n);
  };
  const material=MATERIAL_LIST.find(m=>m.id===plan.material);
  check(!plan.material || material,'Chưa có vật liệu này trong thư viện.');
  const sized=(p:HousePart):HousePart => {
    const max=p.type==='floor'?50:20;
    check(material?.id!=='floral'||p.type==='floor','Chỉ lát gạch hoa trên sàn.');
    return {...p,material:material?.id??p.material,size:{
      x:num('width',p.size.x,.08,max),y:num('height',p.size.y,.08,20),z:num('depth',p.size.z,.08,max)
    }};
  };
  const make=(type:unknown):HousePart=>{
    const item=CATALOG_ITEMS.find(c=>c.type===type);
    check(item,'Chưa có cấu kiện này trong thư viện.');
    const position=computeSmartDropPosition(item,origin.x,origin.z,parts,0);
    return sized({id:crypto.randomUUID(),name:item.label,type:item.type,material:item.defaultMaterial,
      size:item.defaultSize,position,rotationY:0,isRoof:item.isRoof});
  };
  function result(changes:HousePart[],summary:string):Preview {
    const patch=new Map(changes.map(p=>[p.id,p]));
    const ids=new Set(parts.map(p=>p.id));
    for (const p of parts) check(!p.locked || !patch.has(p.id),'“'+p.name+'” đã khóa. Mở khóa trước khi chỉnh.');
    const next=parts.map(p=>patch.get(p.id)??p).concat(changes.filter(p=>!ids.has(p.id)));
    check(changes.some(p=>JSON.stringify(parts.find(old=>old.id===p.id))!==JSON.stringify(p)),
      'Bản vẽ đã đúng yêu cầu này.');
    return {parts:next,summary,focus:changes[0].id,highlights:new Set(patch.keys())};
  }
  const action=plan.action;
  if (action==='clarify') throw new Error(typeof plan.question==='string'?plan.question.slice(0,180):'Hãy nói rõ hơn.');
  if (['floor','arrange','add','center'].includes(action) && floors.length>1 && selected?.type!=='floor')
    throw new Error('Có nhiều nền. Chọn nền cần dùng trước.');
  if (action==='floor') {
    check(plan.width||plan.depth||material,'Cho biết kích thước nền, ví dụ 12 × 8 m.');
    const p=floor?sized(floor):{...make('floor'),position:{...center}};
    return result([p],describe(p));
  }
  if (action==='add' || action==='arrange') {
    const existing=parts.filter(isColumn);
    const arrange=action==='arrange';
    if (arrange && floors.length>1) throw new Error('Chia lại cột hiện chỉ hỗ trợ bản vẽ một nền.');
    const type=plan.type??'column_round';
    if (!arrange && type!=='column_round' && type!=='column_square') {
      check(type!=='floor' && (plan.count??1)===1,'Hãy thêm từng khối hoặc dùng lệnh tạo nền.');
      const p=make(type);
      return result([p],'Thêm ở giữa · '+describe(p));
    }
    check(floor,'Tạo nền trước để có mốc xếp cột.');
    const count=num('count',arrange?existing.length:NaN,1,60);
    const rows=num('rows',1,1,count);
    check(Number.isInteger(count) && Number.isInteger(rows) && count%rows===0,'Số cột phải chia hết cho số hàng.');
    check(!arrange || count===existing.length,'Đang có '+existing.length+' cột. Hãy chọn chia lại đúng số cột này.');
    const columns=count/rows;
    const items=arrange?[...existing].sort((a,b)=>a.position.z-b.position.z||a.position.x-b.position.x)
      :Array.from({length:count},()=>make(type));
    const diameter=Math.max(...items.map(p=>Math.max(p.size.x,p.size.z)));
    const margin=num('margin',Math.max(.4,diameter/2),0,25);
    const step=(n:number,length:number,key:string)=>{
      if (n===1) return 0;
    const gap=plan[key] == null ? (length-2*margin)/(n-1) : num(key,0,diameter,50);
    check(gap>=diameter,'Không đủ chỗ trên nền. Hãy chia thêm hàng.');
      check(gap*(n-1)+diameter<=length+.001,'Không đủ chỗ trên nền. Giảm bước cột hoặc chia thêm hàng.');
      return gap;
    };
    const dx=step(columns,width,'spacingX'),dz=step(rows,depth,'spacingZ');
    const changes=items.map((p,i)=>({...p,name:arrange?p.name:p.name+' '+(existing.length+i+1),
      position:{x:round(origin.x+(i%columns-(columns-1)/2)*dx),
        z:round(origin.z+(Math.floor(i/columns)-(rows-1)/2)*dz),y:arrange?p.position.y:top}}));
    check(width>=diameter && depth>=diameter,'Nền nhỏ hơn tiết diện cột.');
    if (!arrange) check(!existing.some(p=>changes.some(c=>
      Math.abs(c.position.x-p.position.x)<(p.size.x+c.size.x)/2 &&
      Math.abs(c.position.z-p.position.z)<(p.size.z+c.size.z)/2 &&
      c.position.y<p.position.y+p.size.y && p.position.y<c.position.y+c.size.y)),
      'Vị trí mới trùng cột có sẵn. Thử “Xếp lại các cột” hoặc đổi khoảng cách.');
    return result(changes,[(arrange?'Xếp lại ':'Thêm ')+count+' cột',rows+' hàng × '+columns,
      dx?'Tim cột '+round(dx)+' m':'',dz?'Cách hàng '+round(dz)+' m':'',arrange?'':describe(items[0])].filter(Boolean).join(' · '));
  }
  check(selected,'Chọn một cấu kiện trên bản vẽ trước khi dùng lệnh này.');
  const p={...selected};
  if (action==='move'||action==='center') {
    check(action!=='center'||(floor&&selected.type!=='floor'),'Chọn khối cần căn giữa trên nền.');
    const before=selected.position;
    const pos:Vec3=action==='center'?{...before,x:origin.x,z:origin.z}:{
      x:round(before.x+num('dx',0,-50,50)),y:round(before.y+num('dy',0,-20,20)),z:round(before.z+num('dz',0,-50,50))
    };
    check(pos.y>=0,'Không thể đặt khối dưới mặt đất.');
    p.position=pos;
    return result([p],p.name+' · X '+pos.x+' m · Y '+pos.y+' m · Z '+pos.z+' m');
  }
  if (action==='rotate') {
    const degrees=num('degrees',90,-360,360);
    check(degrees%90===0,'Góc xoay cần là bội số của 90°.');
    p.rotationY=(p.rotationY+degrees+360)%360;
    return result([p],p.name+' · Góc mới '+p.rotationY+'°');
  }
  check(action==='resize'||action==='material','Chưa hỗ trợ yêu cầu này.');
  const updated=sized(p);
  return result([updated],describe(updated));
}
