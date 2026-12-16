import React, { useState, useEffect } from 'react';
import { CATALOG_ITEMS, CATEGORY_LABELS } from '../data/catalog';
import {
  CatalogItem,
  ComponentCategory,
  ComponentModelMap,
  ComponentType,
} from '../types/model';
import { Search, Plus } from 'lucide-react';
import { renderCatalog } from '../three/catalogPreview';

interface ShapePaletteProps {
  componentModels: ComponentModelMap;
  onAddPart: (type: ComponentType) => void;
}

export const ShapePalette: React.FC<ShapePaletteProps> = ({
  componentModels,
  onAddPart,
}) => {
  const [activeCat, setActiveCat] = useState<'all' | ComponentCategory>('all');
  const [search, setSearch] = useState('');

  const palette = React.useRef<HTMLElement>(null);
  const [images, setImages] = useState<Record<string,string>>({});
  useEffect(() => {
    if (!palette.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      setImages(renderCatalog());
    });
    observer.observe(palette.current);
    return () => observer.disconnect();
  }, []);
  const filtered = CATALOG_ITEMS.filter((item) => {
    const matchCat = activeCat === 'all' || item.category === activeCat;
    const q = search.trim().toLowerCase();
    const matchText =
      !q ||
      item.label.toLowerCase().includes(q) ||
      item.shortDesc.toLowerCase().includes(q);
    return matchCat && matchText;
  });

  const handleDragStart = (e: React.DragEvent, item: CatalogItem) => {
    e.dataTransfer.setData('application/moc3d-type', item.type);
    e.dataTransfer.effectAllowed = 'copy';
  };

  return (
    <aside ref={palette} className="w-60 lg:w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col h-full">
      <div className="p-3 border-b border-slate-200 bg-amber-50/70">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-slate-800 text-sm">Thư viện</h2>
          <span className="text-[11px] bg-amber-200/80 text-amber-900 px-2 py-0.5 rounded-full font-medium">
            {filtered.length} mẫu
          </span>
        </div>
        <p className="text-xs text-slate-600 mt-1">
          Kéo vào bản vẽ hoặc bấm để thêm.
        </p>

        <div className="relative mt-2.5">
          <Search className="w-4 h-4 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm cấu kiện…"
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
          />
        </div>
      </div>

      {/* Category tabs */}
      <div className="px-2 py-2 border-b border-slate-200 flex flex-wrap gap-1 bg-slate-50">
        <button
          onClick={() => setActiveCat('all')}
          className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
            activeCat === 'all'
              ? 'bg-amber-600 text-white shadow-sm'
              : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
          }`}
        >
          Tất cả
        </button>
        {(Object.keys(CATEGORY_LABELS) as ComponentCategory[]).map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCat(cat)}
            className={`px-2.5 py-1 rounded-md text-xs font-medium transition ${
              activeCat === cat
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {/* Shapes grid */}
      <div className="flex-1 overflow-y-auto p-2.5 grid grid-cols-2 gap-2 content-start">
        {filtered.map((item) => (
          <button
            key={item.type}
            draggable
            onDragStart={(e) => handleDragStart(e, item)}
            onClick={() => onAddPart(item.type)}
            title={`${item.shortDesc} — ${item.snapHint}`}
            className="relative group flex flex-col items-center text-center p-2.5 rounded-xl border border-slate-200 bg-white hover:border-amber-500 hover:bg-amber-50/50 hover:shadow-sm active:scale-[0.98] transition cursor-grab active:cursor-grabbing"
          >
            {componentModels[item.type] && (
              <span className="absolute top-1.5 right-1.5 text-[9px] font-bold bg-violet-600 text-white px-1.5 py-0.5 rounded-full">
                Tuỳ chỉnh
              </span>
            )}
            <div className="preview">
              {images[item.type] && <img draggable={false} alt="" src={images[item.type]} />}
              <Plus size={14}/>
            </div>
            <span className="text-xs font-semibold text-slate-800 leading-tight">
              {item.label}
            </span>
            <span className="text-[10px] text-slate-500 mt-0.5 line-clamp-2 leading-tight">
              {[item.defaultSize.x,item.defaultSize.y,item.defaultSize.z].join(" × ")} m
            </span>
          </button>
        ))}

        {filtered.length === 0 && (
          <div className="col-span-2 text-center py-8 text-xs text-slate-500">
            Không tìm thấy khối nào phù hợp.
          </div>
        )}
      </div>
    </aside>
  );
};
