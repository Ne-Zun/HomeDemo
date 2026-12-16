import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CATALOG_ITEMS } from './data/catalog';
import { HOUSE_TEMPLATES } from './data/templates';
import {
  CameraPreset,
  ComponentModelMap,
  ComponentType,
  CustomModelConfig,
  HousePart,
  HouseTemplate,
  SectionState,
} from './types/model';
import { computeSmartDropPosition } from './three/snapUtils';
import { ShapePalette } from './components/ShapePalette';
import { Assistant } from './components/Assistant';
import { PaintDraw } from './components/PaintDraw';
import type { Preview } from './assistant';
import { InspectorPanel } from './components/InspectorPanel';
import { RoofMode, Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { CameraSectionBar } from './components/CameraSectionBar';
import { SplineLibraryModal } from './components/SplineLibraryModal';
import {
  Box,
  Camera,
  FolderOpen,
  Grid,
  House,
  Menu, X, RotateCw, Layers, SlidersHorizontal, View, PanelsTopLeft,
  AlignCenterHorizontal,
  Ruler,
  Lock,
  Unlock,
  Magnet,
  MonitorPlay,
  Pencil,
  Save,
  Sparkles,
  Trash2,
  Undo2,
} from 'lucide-react';

const STORAGE_KEY = 'moc3d_nhago_autosave_v1';
const SPLINE_MODELS_KEY = 'moc3d_spline_models_v1';

let idCounter = 1;
function makeId(): string {
  idCounter += 1;
  return `part_${Date.now()}_${idCounter}_${Math.random().toString(36).slice(2, 6)}`;
}

function instantiateTemplate(tpl: HouseTemplate): HousePart[] {
  return tpl.parts.map((p) => ({
    ...p,
    position: { ...p.position },
    size: { ...p.size },
    id: makeId(),
  }));
}

export function App() {
  const [parts, setParts] = useState<HousePart[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return instantiateTemplate(HOUSE_TEMPLATES[0]);
  });

  const [history, setHistory] = useState<HousePart[][]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [roofMode, setRoofMode] = useState<RoofMode>('normal');
  const [section, setSection] = useState<SectionState>({
    mode: 'none',
    value: 2.3,
    inverted: false,
  });
  const [gridStep, setGridStep] = useState<number>(0.2);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [presentationMode, setPresentationMode] = useState<boolean>(false);
  const [splineModalOpen, setSplineModalOpen] = useState<boolean>(false);
  const [componentModels, setComponentModels] = useState<ComponentModelMap>(
    () => {
      try {
        const raw = localStorage.getItem(SPLINE_MODELS_KEY);
        if (raw) return JSON.parse(raw);
      } catch {
        // ignore
      }
      return {};
    }
  );
  const [guidesEnabled, setGuidesEnabled] = useState(true);
  const [measuring, setMeasuring] = useState(false);
  type Panel = 'library' | 'details' | 'menu' | 'view' | 'tools';
  const [panel, setPanel] = useState<Panel | null>(null);
  const [sideways, setSideways] = useState(false);
  const [assistantOpen,setAssistantOpen] = useState(false);
  const [drawing,setDrawing] = useState(false);
  const [preview,setPreview] = useState<Preview|null>(null);
  const closeAssistant = () => {setAssistantOpen(false); setPreview(null);};
  useEffect(()=>{
    if (!preview) return;
    const frame=requestAnimationFrame(()=>viewportRef.current?.setCameraPreset('top'));
    return ()=>cancelAnimationFrame(frame);
  },[preview]);
  const togglePanel = (name: Panel) => setPanel(prev => prev === name ? null : name);
  useEffect(() => {
    const portrait = window.matchMedia('(orientation: portrait)');
    const desktop = window.matchMedia('(min-width: 1101px) and (min-height: 561px)');
    const resetLayout = () => { setSideways(false); setPanel(null); };
    portrait.addEventListener('change', resetLayout);
    desktop.addEventListener('change', resetLayout);
    return () => {
      portrait.removeEventListener('change', resetLayout);
      desktop.removeEventListener('change', resetLayout);
    };
  }, []);
  const [toast, setToast] = useState<string | null>(null);

  const viewportRef = useRef<Viewport3DHandle>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Auto-save parts & Spline component models
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parts));
    } catch {
      // ignore
    }
  }, [parts]);

  useEffect(() => {
    try {
      localStorage.setItem(SPLINE_MODELS_KEY, JSON.stringify(componentModels));
    } catch {
      // ignore
    }
  }, [componentModels]);

  const lockedTypes = new Set(parts.filter(p => p.locked && !p.customModel).map(p => p.type));
  const confirmReplacement = () => !parts.some(p => p.locked) ||
    window.confirm('Thiết kế có cấu kiện đã khóa. Thay thế toàn bộ thiết kế hiện tại?');

  const toggleLock = useCallback((id: string) => {
    setParts(prev => prev.map(p => p.id === id ? {...p, locked: !p.locked} : p));
  }, []);

  const handleSetComponentModel = useCallback(
    (type: ComponentType, cfg: CustomModelConfig | null) => {
      setComponentModels((prev) => {
        const next = { ...prev };
        if (cfg) {
          next[type] = cfg;
        } else {
          delete next[type];
        }
        return next;
      });
      showToast(
        cfg
          ? 'Đã gắn model Spline mới cho loại khối này!'
          : 'Đã khôi phục về model 3D mặc định.'
      );
    },
    [showToast]
  );

  const pushHistory = useCallback((snapshot: HousePart[]) => {
    setHistory((prev) => [...prev.slice(-24), snapshot]);
  }, []);

  const handleUndo = useCallback(() => {
    const last = history[history.length-1];
    if (!last) return showToast('Không còn bước nào để hoàn tác');
    // Undo edits without unlocking, moving or removing protected parts.
    const current = new Map(parts.map(p => [p.id,p]));
    const restored = last.map(p => {
      const existing = current.get(p.id);
      if (!existing) return p;
      return existing.locked ? existing : {...p, locked:existing.locked};
    });
    const previousIds = new Set(last.map(p => p.id));
    setParts([...restored,...parts.filter(p => p.locked && !previousIds.has(p.id))]);
    setHistory(prev => prev.slice(0,-1));
    setSelectedId(null);
  }, [history,parts,showToast]);

  const addPartAt = useCallback(
    (type: ComponentType, worldX = 0, worldZ = 0) => {
      const item = CATALOG_ITEMS.find((c) => c.type === type);
      if (!item) return;

      setParts((prev) => {
        pushHistory(prev);
        const pos = computeSmartDropPosition(
          item,
          worldX,
          worldZ,
          prev,
          gridStep
        );
        const newPart: HousePart = {
          id: makeId(),
          type: item.type,
          name: item.label,
          material: item.defaultMaterial,
          position: pos,
          size: { ...item.defaultSize },
          rotationY: 0,
          isRoof: item.isRoof,
        };
        setSelectedId(newPart.id);
        return [...prev, newPart];
      });
      showToast(`Đã thêm "${item.label}" — kéo trên hình 3D để chỉnh vị trí`);
    },
    [gridStep, pushHistory, showToast]
  );

  const handleMovePart = useCallback((id: string, x: number, z: number) => {
    const part = parts.find(p => p.id === id);
    if (!part || part.locked || (part.position.x === x && part.position.z === z)) return;
    pushHistory(parts);
    setParts(parts.map(p => p.id === id ? { ...p, position: { ...p.position, x, z } } : p));
  }, [parts, pushHistory]);

  const handleUpdatePart = useCallback(
    (id: string, patch: Partial<HousePart>) => {
      setParts((prev) => {
        if (prev.find(p => p.id === id)?.locked) return prev;
        pushHistory(prev);
        return prev.map((p) => (p.id === id ? { ...p, ...patch } : p));
      });
    },
    [pushHistory]
  );

  const handleDeletePart = useCallback(
    (id: string) => {
      if (parts.find(p => p.id === id)?.locked) return;
      setParts((prev) => {
        pushHistory(prev);
        return prev.filter((p) => p.id !== id);
      });
      setSelectedId((cur) => (cur === id ? null : cur));
    },
    [parts, pushHistory]
  );

  const handleDuplicatePart = useCallback(
    (id: string) => {
      setParts((prev) => {
        const src = prev.find((p) => p.id === id);
        if (!src) return prev;
        pushHistory(prev);
        const clone: HousePart = {
          ...src,
          locked: false,
          id: makeId(),
          name: `${src.name} (bản sao)`,
          position: {
            x: Math.round((src.position.x + 0.6) * 100) / 100,
            y: src.position.y,
            z: Math.round((src.position.z + 0.6) * 100) / 100,
          },
          size: { ...src.size },
        };
        setSelectedId(clone.id);
        return [...prev, clone];
      });
    },
    [pushHistory]
  );

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (drawing) return;
      if (assistantOpen) {
        if (e.key==='Escape') closeAssistant();
        return;
      }
      const target = e.target as HTMLElement | null;
      const isInput =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';
      if (isInput || splineModalOpen) return;
      if (e.key === 'Escape') { setMeasuring(false); setPanel(null); }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (!selectedId || presentationMode) return;

      if (e.key.toLowerCase() === 'l' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if (!e.repeat) toggleLock(selectedId);
        return;
      }
      if (parts.find(p => p.id === selectedId)?.locked &&
          ['Delete','Backspace','r','R','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) {
        e.preventDefault();
        showToast('Đã khóa · Nhấn L để mở khóa');
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDeletePart(selectedId);
      } else if (e.key.toLowerCase() === 'r') {
        e.preventDefault();
        const cur = parts.find((p) => p.id === selectedId);
        if (cur) {
          handleUpdatePart(selectedId, {
            rotationY: (cur.rotationY + 90) % 360,
          });
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicatePart(selectedId);
      } else if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const cur = parts.find((p) => p.id === selectedId);
        if (!cur || cur.locked) return;
        const step = 0.2;
        const dx =
          e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dz =
          e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        handleMovePart(
          selectedId,
          Math.round((cur.position.x + dx) * 100) / 100,
          Math.round((cur.position.z + dz) * 100) / 100
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedId,
    parts,
    presentationMode,
    handleUndo,
    toggleLock, splineModalOpen, showToast,
    assistantOpen, drawing,
    handleDeletePart,
    handleUpdatePart,
    handleDuplicatePart,
    handleMovePart,
  ]);

  const handleLoadTemplate = (tplId: string) => {
    if (!tplId || !confirmReplacement()) return;
    if (tplId === 'empty') {
      pushHistory(parts);
      setParts([]);
      setSelectedId(null);
      setRoofMode('normal');
      showToast('Đã tạo mặt bằng trống để tự lắp ghép từ đầu');
      return;
    }
    const tpl = HOUSE_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    pushHistory(parts);
    setParts(instantiateTemplate(tpl));
    setSelectedId(null);
    setRoofMode('normal');
    setSection({ mode: 'none', value: 2.3, inverted: false });
    viewportRef.current?.setCameraPreset('iso');
    showToast(`Đã mở mẫu: ${tpl.name}`);
  };

  const handleSaveFile = () => {
    const data = JSON.stringify({ version: 1, parts }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mo-hinh-nha-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã lưu file thiết kế (.json)');
  };

  const handleOpenFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        const loaded: HousePart[] = Array.isArray(parsed)
          ? parsed
          : parsed.parts;
        if (!Array.isArray(loaded)) throw new Error('Invalid format');
        if (!confirmReplacement()) return;
        pushHistory(parts);
        setParts(loaded);
        setSelectedId(null);
        viewportRef.current?.setCameraPreset('iso');
        showToast(`Đã mở file: ${file.name}`);
      } catch {
        showToast('File không hợp lệ! Vui lòng chọn đúng file .json đã lưu.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCaptureImage = () => {
    const dataUrl = viewportRef.current?.captureSnapshot();
    if (!dataUrl) return;
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `demo-nha-3d-${new Date().toISOString().slice(0, 10)}.png`;
    a.click();
    showToast('Đã chụp ảnh 3D (.png) để gửi cho chủ nhà!');
  };

  const selectedPart = parts.find((p) => p.id === selectedId) ?? null;
  if (drawing) return <PaintDraw parts={parts} modelsMap={componentModels} sideways={sideways}
    onTurn={()=>setSideways(v=>!v)}
    onExit={()=>setDrawing(false)}
    canUndo={history.length>0} onUndo={handleUndo}
    onApply={items=>{
      pushHistory(parts);
      const added=items.map(item=>({...item,id:makeId()}));
      setParts([...parts,...added]);
      setSelectedId(added[0].id);
      if(added[0].isRoof)setRoofMode('normal');
    }}/>;

  return (
    <div data-open={panel} data-sideways={sideways} className="editor h-screen w-screen flex flex-col overflow-hidden bg-slate-100">
      {/* Top Toolbar */}
      <header className="h-14 shrink-0 bg-slate-900 text-white px-3 flex items-center justify-between gap-2 border-b border-slate-800 z-30">
        {/* Brand */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="logo"><House size={21}/></div>
          <strong className="text-xl tracking-tight">Mộc3D</strong>
        </div>

        {/* Center Actions */}
        <div className="file-actions flex items-center gap-1 py-1 whitespace-nowrap min-w-0"
          onClick={e => { if ((e.target as Element).closest('button')) setPanel(null); }}>
          {!presentationMode && (
            <>
              {/* Templates */}
              <div className="flex items-center gap-1 bg-slate-800 rounded-lg px-2 py-1 border border-slate-700 shrink-0">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <select
                  defaultValue=""
                  onChange={(e) => {
                    setPanel(null);
                    handleLoadTemplate(e.target.value);
                    e.target.value = '';
                  }}
                  className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer max-w-[115px]"
                >
                  <option value="" disabled className="text-slate-900">
                    Nhà mẫu
                  </option>
                  {HOUSE_TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id} className="text-slate-900">
                      {t.name}
                    </option>
                  ))}
                  <option value="empty" className="text-red-700 font-semibold">
                    + Mặt bằng trống (tự ghép từ đầu)
                  </option>
                </select>
              </div>

              {/* Snap grid */}
              <div className="hidden md:flex items-center gap-1 bg-slate-800 rounded-lg px-2 py-1 border border-slate-700 shrink-0">
                <Magnet className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <select
                  value={gridStep}
                  onChange={(e) => setGridStep(parseFloat(e.target.value))}
                  className="bg-transparent text-xs font-medium text-slate-100 focus:outline-none cursor-pointer"
                  title="Độ nhạy bắt lưới khi kéo"
                >
                  <option value={0.2} className="text-slate-900">
                    Lưới 0.2m
                  </option>
                  <option value={0.5} className="text-slate-900">
                    Lưới 0.5m
                  </option>
                  <option value={0.05} className="text-slate-900">
                    Mịn 5cm
                  </option>
                </select>
              </div>

              <button
                onClick={() => setShowGrid((v) => !v)}
                className={`hidden md:flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium border transition shrink-0 whitespace-nowrap ${
                  showGrid
                    ? 'bg-slate-800 border-slate-600 text-slate-100'
                    : 'bg-slate-900 border-slate-800 text-slate-400'
                }`}
                title="Bật / Tắt lưới ô vuông trên nền"
              >
                <Grid className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Lưới</span>
              </button>

              <button
                onClick={() => setSplineModalOpen(true)}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold bg-violet-600 hover:bg-violet-500 text-white transition shrink-0 whitespace-nowrap"
                title="Gắn model riêng từ app.spline.design cho từng loại cột, xà, mái, nội thất..."
              >
                <Box className="w-3.5 h-3.5" />
                <span>Model 3D</span>
                {Object.keys(componentModels).length > 0 && (
                  <span className="ml-0.5 bg-white text-violet-700 text-[10px] px-1.5 rounded-full font-bold">
                    {Object.keys(componentModels).length}
                  </span>
                )}
              </button>

              <button
                onClick={handleUndo}
                disabled={history.length === 0}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 disabled:opacity-40 border border-slate-700 transition shrink-0 whitespace-nowrap"
                title="Hoàn tác bước vừa làm (Ctrl+Z)"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Hoàn tác</span>
              </button>

              <button
                onClick={() => {
                  if (!parts.some(p => !p.locked)) return;
                  pushHistory(parts);
                  setParts(parts.filter(p => p.locked));
                  setSelectedId(null);
                  showToast(parts.some(p => p.locked) ? 'Đã giữ lại các cấu kiện khóa' : 'Đã xóa hết mặt bằng');
                }}
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-red-900/70 border border-slate-700 text-red-300 transition shrink-0 whitespace-nowrap"
                title="Xóa các cấu kiện chưa khóa" disabled={!parts.some(p => !p.locked)}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Xóa khối mở</span>
              </button>
            </>
          )}

          {/* Save / Load / Snapshot */}
          <button
            onClick={handleSaveFile}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 transition shrink-0 whitespace-nowrap"
            title="Lưu mô hình thành file trên máy"
          >
            <Save className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden 2xl:inline">Lưu file</span>
          </button>

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 transition shrink-0 whitespace-nowrap"
            title="Mở file đã lưu (.json)"
          >
            <FolderOpen className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden 2xl:inline">Mở file</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json"
            onChange={handleOpenFile}
            className="hidden"
          />

          <button
            onClick={handleCaptureImage}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition shrink-0 whitespace-nowrap"
            title="Chụp ảnh góc nhìn hiện tại gửi cho chủ nhà"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Chụp ảnh</span>
          </button>
        </div>

        <button className="compact-only menu-toggle" aria-label="Menu công cụ" aria-expanded={panel==='menu'}
          onClick={() => togglePanel('menu')}>{panel==='menu' ? <X/> : <Menu/>}</button>
        <button className="compact-only turn-screen" aria-pressed={sideways}
          aria-label={sideways ? 'Xem dọc' : 'Xem ngang'}
          onClick={() => { setPanel(null); setSideways(v=>!v); }}>
          <RotateCw/> {sideways ? 'Dọc' : 'Ngang'}
        </button>
        {/* Homeowner Presentation Mode toggle */}
        <button
          onClick={() => {
            setMeasuring(false);
            setPanel(null);
            setPresentationMode((v) => !v);
            setSelectedId(null);
          }}
          className={`shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition shadow ${
            presentationMode
              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
              : 'bg-blue-600 text-white hover:bg-blue-500'
          }`}
        >
          {presentationMode ? (
            <>
              <Pencil className="w-3.5 h-3.5" />
              Chỉnh sửa
            </>
          ) : (
            <>
              <MonitorPlay className="w-3.5 h-3.5" />
              Trình chiếu
            </>
          )}
        </button>
      </header>

      {panel && <button className="compact-only shade" aria-label="Đóng bảng" onClick={() => setPanel(null)} />}
      {/* Main workspace */}
      <div data-panel={panel} className="workspace flex-1 flex min-h-0 relative">
        {!presentationMode && (
          <ShapePalette
            componentModels={componentModels}
            onAddPart={type => { addPartAt(type, 0, 0); setPanel(null); }}
          />
        )}

        {/* 3D Canvas Area */}
        <main className="flex-1 relative min-w-0 h-full">
          <Viewport3D
            ref={viewportRef}
            parts={preview?.parts ?? parts}
            highlights={preview?.highlights}
            componentModels={componentModels}
            selectedId={preview ? null : selectedId}
            roofMode={preview ? (preview.parts.find(p=>p.id===preview.focus)?.isRoof ? 'normal' : 'hidden') : roofMode}
            section={preview ? {mode:'none', value:0, inverted:false} : section}
            guidesEnabled={guidesEnabled}
            measuring={measuring}
            gridStep={gridStep}
            showGrid={showGrid}
            presentationMode={presentationMode}
            onSelectPart={id => { setSelectedId(id); setPanel(null); }}
            onMovePart={handleMovePart}
            onDropNewPart={addPartAt}
          />

          {!presentationMode && !assistantOpen && !measuring && !panel &&
            <div className="mode-launch">
              <button onClick={()=>setDrawing(true)}><Pencil size={16}/>Paint &amp; Draw AI</button>
              <button onClick={()=>setAssistantOpen(true)}><Sparkles size={16}/>Trợ lý AI</button>
            </div>}
          <div className="stage-info">
            {!presentationMode && <button className="measure-tool" aria-pressed={measuring}
              onClick={() => { setMeasuring(!measuring); setSelectedId(null); setPanel(null); }}>
              <Ruler size={16}/> {measuring ? 'Tắt đo' : 'Thước đo'}
            </button>}
            {!presentationMode && !measuring && <button className="measure-tool" aria-pressed={guidesEnabled}
              title="Dóng tâm, mép và khoảng cách trên mặt bằng. Giữ Alt khi kéo để di chuyển tự do."
              onClick={() => {setGuidesEnabled(v=>!v); setPanel(null);}}>
              <AlignCenterHorizontal size={16}/> Dóng hàng
            </button>}
            {selectedPart && !presentationMode && !measuring &&
              <button className="measure-tool lock-tool" aria-pressed={!!selectedPart.locked}
                title="Khóa hoặc mở khóa cấu kiện (L)" onClick={() => {toggleLock(selectedPart.id);setPanel(null);}}>
                {selectedPart.locked ? <Lock size={15}/> : <Unlock size={15}/>}
                {selectedPart.locked ? 'Mở khóa' : 'Khóa'}
              </button>}
            <span>{parts.length} cấu kiện · {parts.reduce((n,p) => n + (p.type === 'floor' ? p.size.x*p.size.z : 0),0).toFixed(1)} m²</span>
          </div>
          {measuring && <button className="compact-only stop-ruler" onClick={() => setMeasuring(false)}>Tắt đo <X size={15}/></button>}
          {toast && <div role="status" className="notice">{toast}</div>}
          <CameraSectionBar
            roofMode={roofMode}
            onChangeRoofMode={setRoofMode}
            section={section}
            onChangeSection={setSection}
            onSelectCamera={(preset: CameraPreset) => { setPanel(null); viewportRef.current?.setCameraPreset(preset); }}
            onZoom={(factor) => viewportRef.current?.zoomBy(factor)}
          />
        </main>

        {!presentationMode && (
          <InspectorPanel
            parts={parts}
            selectedPart={selectedPart}
            componentModels={componentModels}
            onOpenSplineModal={() => {setPanel(null);setSplineModalOpen(true);}}
            onToggleLock={toggleLock}
            onUpdatePart={handleUpdatePart}
            onDeletePart={handleDeletePart}
            onDuplicatePart={handleDuplicatePart}
            onSelectPart={setSelectedId}
          />
        )}
      </div>

      <nav className="compact-only mobile-nav" aria-label="Thanh công cụ">
        {!presentationMode && <>
          <button aria-expanded={panel==='library'} onClick={()=>togglePanel('library')}><Layers/>Thư viện</button>
          <button aria-expanded={panel==='tools'} onClick={()=>togglePanel('tools')}><SlidersHorizontal/>Căn chỉnh</button>
        </>}
        <button aria-expanded={panel==='view'} onClick={()=>togglePanel('view')}><View/>Góc nhìn</button>
        {!presentationMode && <button aria-expanded={panel==='details'} onClick={()=>togglePanel('details')}>
          {selectedPart?.locked ? <Lock/> : <PanelsTopLeft/>}{selectedPart ? 'Thuộc tính' : 'Chi tiết'}
        </button>}
      </nav>
      <footer><span>● &nbsp; {presentationMode ? 'Trình chiếu' : 'Thiết kế 3D'}</span><span>Chuột trái · Xoay　 Chuột phải · Dịch　 Cuộn · Thu phóng</span><span>Đơn vị · mét</span></footer>
      {assistantOpen && <Assistant parts={parts} selected={selectedPart} preview={preview}
        onClose={closeAssistant} onPreview={setPreview}
        onApply={()=>{
          if (!preview) return;
          pushHistory(parts);
          setParts(preview.parts);setSelectedId(preview.focus);
          closeAssistant();showToast('Đã áp dụng · Có thể hoàn tác');
        }}/>}
      <SplineLibraryModal
        lockedTypes={lockedTypes}
        isOpen={splineModalOpen}
        componentModels={componentModels}
        onClose={() => setSplineModalOpen(false)}
        onSetComponentModel={handleSetComponentModel}
      />
    </div>
  );
}

export default App;
