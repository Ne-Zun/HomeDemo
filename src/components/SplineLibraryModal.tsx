import React, { useState } from 'react';
import { CATALOG_ITEMS, CATEGORY_LABELS } from '../data/catalog';
import {
  ComponentCategory,
  ComponentModelMap,
  ComponentType,
  CustomModelConfig,
} from '../types/model';
import {
  getCustomModelStatus,
  invalidateCustomModelCache,
} from '../three/splineModelCache';
import { deleteModelBuffer, saveModelBuffer } from '../utils/idbModels';
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

interface SplineLibraryModalProps {
  lockedTypes: Set<ComponentType>;
  isOpen: boolean;
  componentModels: ComponentModelMap;
  onClose: () => void;
  onSetComponentModel: (
    type: ComponentType,
    cfg: CustomModelConfig | null
  ) => void;
}

export const SplineLibraryModal: React.FC<SplineLibraryModalProps> = ({
  lockedTypes,
  isOpen,
  componentModels,
  onClose,
  onSetComponentModel,
}) => {
  const [activeCat, setActiveCat] = useState<'all' | ComponentCategory>('all');
  const [urlDrafts, setUrlDrafts] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const filtered = CATALOG_ITEMS.filter(
    (item) => activeCat === 'all' || item.category === activeCat
  );

  const handleApplyUrl = (type: ComponentType) => {
    const raw = (urlDrafts[type] ?? componentModels[type]?.source ?? '').trim();
    if (!raw) {
      setErrorMsg('Vui lòng dán link .splinecode hoặc .glb từ Spline trước.');
      return;
    }
    const lower = raw.toLowerCase();
    const format: 'splinecode' | 'glb' =
      lower.includes('.glb') || lower.includes('.gltf') ? 'glb' : 'splinecode';

    const cfg: CustomModelConfig = {
      sourceType: 'url',
      format,
      source: raw,
      label: raw.split('/').slice(-2).join('/') || 'Spline URL',
      keepOriginalMaterial: componentModels[type]?.keepOriginalMaterial ?? true,
    };
    invalidateCustomModelCache(cfg);
    setErrorMsg(null);
    onSetComponentModel(type, cfg);
  };

  const handleUploadFile = async (
    type: ComponentType,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const lower = file.name.toLowerCase();
    if (
      !lower.endsWith('.splinecode') &&
      !lower.endsWith('.glb') &&
      !lower.endsWith('.gltf')
    ) {
      setErrorMsg(
        'Vui lòng chọn file .splinecode hoặc .glb / .gltf xuất từ Spline!'
      );
      return;
    }

    const format: 'splinecode' | 'glb' = lower.endsWith('.splinecode')
      ? 'splinecode'
      : 'glb';

    try {
      const buf = await file.arrayBuffer();
      const idbKey = `slot_${type}_${Date.now()}`;
      // Clean previous idb buffer if any
      const prev = componentModels[type];
      if (prev?.sourceType === 'idb') {
        await deleteModelBuffer(prev.source).catch(() => {});
      }
      await saveModelBuffer(idbKey, buf);

      const cfg: CustomModelConfig = {
        sourceType: 'idb',
        format,
        source: idbKey,
        label: file.name,
        keepOriginalMaterial:
          componentModels[type]?.keepOriginalMaterial ?? true,
      };
      invalidateCustomModelCache(cfg);
      setErrorMsg(null);
      onSetComponentModel(type, cfg);
    } catch {
      setErrorMsg('Không thể lưu file model vào trình duyệt.');
    }
  };

  const handleReset = async (type: ComponentType) => {
    const prev = componentModels[type];
    if (prev?.sourceType === 'idb') {
      await deleteModelBuffer(prev.source).catch(() => {});
    }
    if (prev) invalidateCustomModelCache(prev);
    setUrlDrafts((d) => {
      const next = { ...d };
      delete next[type];
      return next;
    });
    onSetComponentModel(type, null);
  };

  const toggleKeepMat = (type: ComponentType) => {
    const cur = componentModels[type];
    if (!cur) return;
    onSetComponentModel(type, {
      ...cur,
      keepOriginalMaterial: !cur.keepOriginalMaterial,
    });
  };

  const activeCount = Object.keys(componentModels).length;

  return (
    <div className="model-dialog fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[88vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center shadow">
              <Sparkles className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-bold text-sm sm:text-base flex items-center gap-2">
                Nâng cấp từng vật thể bằng Spline 3D
                <span className="text-[11px] font-semibold bg-violet-500/30 text-violet-200 px-2 py-0.5 rounded-full">
                  {activeCount} khối đang dùng Spline
                </span>
              </h2>
              <p className="text-xs text-slate-300">
                Gắn mỗi loại (cột, xà, cửa, mái, giường, bàn...) một file hoặc link Spline riêng biệt.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="https://app.spline.design/"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition"
            >
              Mở Spline Studio
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              aria-label="Đóng thư viện model" onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Guide strip */}
        <div className="px-5 py-2.5 bg-violet-50 border-b border-violet-200 text-xs text-violet-950 flex flex-wrap items-center justify-between gap-2">
          <div>
            <strong>Cách làm:</strong> Vào{' '}
            <span className="font-mono bg-white px-1.5 py-0.5 rounded border border-violet-200">
              app.spline.design
            </span>{' '}
            tạo từng vật thể riêng → bấm <strong>Export</strong> → chọn{' '}
            <strong>Three.js (.splinecode)</strong> hoặc <strong>GLB (.glb)</strong> → dán link hoặc tải file vào từng ô bên dưới. Hệ thống sẽ tự căn đáy và co giãn theo kích thước mét!
          </div>
        </div>

        {errorMsg && (
          <div className="mx-5 mt-3 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
            {errorMsg}
          </div>
        )}

        {/* Category Filter */}
        <div className="px-5 py-2.5 border-b border-slate-200 flex flex-wrap gap-1.5 bg-slate-50">
          <button
            onClick={() => setActiveCat('all')}
            className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
              activeCat === 'all'
                ? 'bg-violet-600 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Tất cả ({CATALOG_ITEMS.length})
          </button>
          {(Object.keys(CATEGORY_LABELS) as ComponentCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCat(cat)}
              className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                activeCat === cat
                  ? 'bg-violet-600 text-white'
                  : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        {/* Component Slots */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((item) => {
            if (lockedTypes.has(item.type)) return (
              <div key={item.type} className="rounded-xl border border-slate-200 p-4 text-xs">
                <strong>{item.label}</strong>
                <p className="mt-2">Mở khóa các cấu kiện dùng chung mẫu này để thay đổi model.</p>
              </div>
            );
            const cfg = componentModels[item.type];
            const status = cfg ? getCustomModelStatus(cfg) : null;
            const inputVal =
              urlDrafts[item.type] ??
              (cfg?.sourceType === 'url' ? cfg.source : '');

            return (
              <div
                key={item.type}
                className={`p-3.5 rounded-xl border transition flex flex-col gap-2.5 ${
                  cfg
                    ? 'border-violet-400 bg-violet-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                      {item.label}
                      {cfg && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-violet-600 text-white px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" />
                          {cfg.format === 'splinecode' ? 'Spline' : 'GLB'}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {item.shortDesc} • Mặc định: {item.defaultSize.x}×
                      {item.defaultSize.y}×{item.defaultSize.z}m
                    </div>
                  </div>

                  {cfg && (
                    <button
                      onClick={() => handleReset(item.type)}
                      title="Trở về model mặc định"
                      className="flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:bg-red-50 px-2 py-1 rounded-lg border border-red-200"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Gỡ
                    </button>
                  )}
                </div>

                {/* Paste Spline URL */}
                <div className="flex items-center gap-1.5">
                  <div className="relative flex-1">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={inputVal}
                      onChange={(e) =>
                        setUrlDrafts((prev) => ({
                          ...prev,
                          [item.type]: e.target.value,
                        }))
                      }
                      placeholder="https://prod.spline.design/.../scene.splinecode"
                      className="w-full pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-500"
                    />
                  </div>
                  <button
                    onClick={() => handleApplyUrl(item.type)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold shrink-0"
                  >
                    Gắn link
                  </button>
                </div>

                {/* Upload local .splinecode / .glb + material toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-violet-100 text-slate-700 hover:text-violet-900 border border-slate-300 text-xs font-semibold cursor-pointer transition">
                    <Upload className="w-3.5 h-3.5" />
                    Chọn file .splinecode / .glb
                    <input
                      type="file"
                      accept=".splinecode,.glb,.gltf"
                      onChange={(e) => handleUploadFile(item.type, e)}
                      className="hidden"
                    />
                  </label>

                  {cfg && (
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cfg.keepOriginalMaterial}
                        onChange={() => toggleKeepMat(item.type)}
                        className="accent-violet-600 rounded"
                      />
                      Giữ màu gốc Spline
                    </label>
                  )}
                </div>

                {cfg && (
                  <div className="text-[11px] text-slate-600 flex items-center justify-between bg-white/80 px-2.5 py-1 rounded-lg border border-slate-200">
                    <span className="truncate pr-2">
                      Nguồn: <strong>{cfg.label}</strong>
                    </span>
                    <span
                      className={`font-semibold shrink-0 ${
                        status?.status === 'error'
                          ? 'text-red-600'
                          : status?.status === 'loading'
                          ? 'text-amber-600'
                          : 'text-emerald-600'
                      }`}
                    >
                      {status?.status === 'error'
                        ? 'Lỗi tải file/link'
                        : status?.status === 'loading'
                        ? 'Đang tải...'
                        : 'Đã sẵn sàng'}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
