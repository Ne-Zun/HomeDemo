import React from 'react';
import { MATERIAL_LIST, MATERIALS } from '../data/materials';
import {
  ComponentModelMap,
  CustomModelConfig,
  HousePart,
  MaterialId,
  Vec3,
} from '../types/model';
import { invalidateCustomModelCache } from '../three/splineModelCache';
import { saveModelBuffer } from '../utils/idbModels';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Copy,
  Lock,
  RotateCw,
  Sparkles,
  Trash2,
  Unlock,
  PackageCheck,
  HelpCircle,
} from 'lucide-react';

interface InspectorPanelProps {
  parts: HousePart[];
  selectedPart: HousePart | null;
  componentModels: ComponentModelMap;
  onOpenSplineModal: () => void;
  onUpdatePart: (id: string, patch: Partial<HousePart>) => void;
  onDeletePart: (id: string) => void;
  onDuplicatePart: (id: string) => void;
  onSelectPart: (id: string) => void;
}

const MATERIAL_GROUPS: Array<'Gỗ' | 'Kim loại' | 'Xây dựng' | 'Mái lợp'> = [
  'Gỗ',
  'Kim loại',
  'Xây dựng',
  'Mái lợp',
];

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  parts,
  selectedPart,
  componentModels,
  onOpenSplineModal,
  onUpdatePart,
  onDeletePart,
  onDuplicatePart,
  onSelectPart,
}) => {
  if (!selectedPart) {
    // Summary & quick carpenter guide
    const colCount = parts.filter(
      (p) => p.type === 'column_round' || p.type === 'column_square'
    ).length;
    const beamTrussCount = parts.filter(
      (p) => p.type === 'beam' || p.type === 'truss'
    ).length;
    const wallCount = parts.filter(
      (p) => p.type === 'wall_plank' || p.type === 'wall_half'
    ).length;
    const openingCount = parts.filter(
      (p) => p.type === 'door' || p.type === 'window'
    ).length;
    const roofArea = parts
      .filter((p) => p.isRoof)
      .reduce((sum, r) => sum + r.size.x * r.size.z, 0);
    const floorArea = parts
      .filter((p) => p.type === 'floor')
      .reduce((sum, f) => sum + f.size.x * f.size.z, 0);

    return (
      <aside className="w-64 lg:w-72 shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-y-auto">
        <div className="p-3.5 border-b border-slate-200 bg-slate-50">
          <h2 className="font-bold text-slate-800 text-sm flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-amber-600" />
            Hướng dẫn cho Thợ Mộc
          </h2>
          <ul className="mt-2 space-y-1.5 text-xs text-slate-600">
            <li>
              <strong className="text-slate-800">1. Thêm khối:</strong> Kéo khối từ bên trái thả vào nhà, hoặc bấm 1 lần để đặt.
            </li>
            <li>
              <strong className="text-slate-800">2. Di chuyển:</strong> Bấm chọn khối trên mô hình 3D, rồi kéo chuột để dời vị trí (tự hít thẳng hàng cột/vách).
            </li>
            <li>
              <strong className="text-slate-800">3. Xoay / Đổi vật liệu:</strong> Bấm vào khối bất kỳ để đổi Gỗ, Thép, Bê tông, Tôn, Ngói...
            </li>
            <li>
              <strong className="text-slate-800">4. Hỏi ý kiến chủ nhà:</strong> Bấm <em>Nhấc mái / Ẩn mái</em> hoặc <em>Mặt cắt</em> ở thanh dưới để xem rõ phòng ốc bên trong!
            </li>
          </ul>
        </div>

        {/* Thống kê sơ bộ */}
        <div className="p-3.5 border-b border-slate-200">
          <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-1.5 mb-2.5">
            <PackageCheck className="w-4 h-4 text-emerald-600" />
            Thống kê mô hình hiện tại
          </h3>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Tổng số khối</div>
              <div className="text-base font-bold text-slate-800">{parts.length} khối</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Cột nhà</div>
              <div className="text-base font-bold text-slate-800">{colCount} cây</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Xà & Vì kèo</div>
              <div className="text-base font-bold text-slate-800">{beamTrussCount} bộ</div>
            </div>
            <div className="p-2 rounded-lg bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Vách & Cửa</div>
              <div className="text-base font-bold text-slate-800">
                {wallCount} vách / {openingCount} cửa
              </div>
            </div>
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-800">Diện tích sàn</div>
              <div className="text-base font-bold text-amber-900">
                {floorArea.toFixed(1)} m²
              </div>
            </div>
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200">
              <div className="text-amber-800">Diện tích phủ mái</div>
              <div className="text-base font-bold text-amber-900">
                {roofArea.toFixed(1)} m²
              </div>
            </div>
          </div>
        </div>

        {/* Danh sách các khối để bấm chọn nhanh */}
        <div className="p-3.5 flex-1 overflow-y-auto">
          <h3 className="font-bold text-slate-800 text-xs uppercase tracking-wider mb-2">
            Danh sách khối trong nhà ({parts.length})
          </h3>
          {parts.length === 0 ? (
            <p className="text-xs text-slate-400 italic">
              Chưa có khối nào. Hãy kéo cột hoặc sàn vào mô hình!
            </p>
          ) : (
            <div className="space-y-1">
              {parts.map((p) => (
                <button
                  key={p.id}
                  onClick={() => onSelectPart(p.id)}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-100 hover:border-amber-400 hover:bg-amber-50/60 flex items-center justify-between text-xs transition"
                >
                  <span className="font-medium text-slate-700 truncate pr-2">
                    {p.name}
                  </span>
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-slate-300 shrink-0"
                    style={{ backgroundColor: MATERIALS[p.material].color }}
                    title={MATERIALS[p.material].label}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </aside>
    );
  }

  const updateSize = (axis: keyof Vec3, val: number) => {
    const clamped = Math.max(0.08, Math.min(20, Math.round(val * 100) / 100));
    onUpdatePart(selectedPart.id, {
      size: { ...selectedPart.size, [axis]: clamped },
    });
  };

  const updatePos = (axis: keyof Vec3, val: number) => {
    const rounded = Math.round(val * 100) / 100;
    onUpdatePart(selectedPart.id, {
      position: { ...selectedPart.position, [axis]: rounded },
    });
  };

  return (
    <aside className="w-64 lg:w-72 shrink-0 bg-white border-l border-slate-200 flex flex-col h-full overflow-y-auto">
      {/* Header */}
      <div className="p-3 border-b border-slate-200 bg-amber-50/70">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
            Đang chọn khối
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() =>
                onUpdatePart(selectedPart.id, { locked: !selectedPart.locked })
              }
              title={selectedPart.locked ? 'Mở khóa di chuyển' : 'Khóa vị trí khối này'}
              className={`p-1.5 rounded-md border text-xs ${
                selectedPart.locked
                  ? 'bg-amber-600 text-white border-amber-600'
                  : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {selectedPart.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => onDuplicatePart(selectedPart.id)}
              title="Nhân đôi khối này (Ctrl+D)"
              className="p-1.5 rounded-md bg-white border border-slate-300 text-slate-700 hover:bg-slate-100"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => onDeletePart(selectedPart.id)}
              title="Xóa khối này (Delete)"
              className="p-1.5 rounded-md bg-white border border-red-200 text-red-600 hover:bg-red-50"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <input
          type="text"
          value={selectedPart.name}
          onChange={(e) => onUpdatePart(selectedPart.id, { name: e.target.value })}
          className="mt-2 w-full px-2.5 py-1.5 text-sm font-semibold bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
        />

        <div className="mt-2 flex gap-1.5">
          <button
            onClick={() =>
              onUpdatePart(selectedPart.id, {
                rotationY: (selectedPart.rotationY + 90) % 360,
              })
            }
            className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-amber-100/60 hover:border-amber-400"
          >
            <RotateCw className="w-3.5 h-3.5" />
            Xoay 90° ({selectedPart.rotationY}°)
          </button>
          <button
            onClick={() =>
              onUpdatePart(selectedPart.id, {
                isRoof: !selectedPart.isRoof,
              })
            }
            className={`py-1.5 px-2.5 border rounded-lg text-xs font-semibold transition ${
              selectedPart.isRoof
                ? 'bg-orange-100 border-orange-300 text-orange-800'
                : 'bg-white border-slate-300 text-slate-600 hover:bg-slate-100'
            }`}
            title="Đánh dấu là mái nhà để Tách mái khi xem nội thất"
          >
            {selectedPart.isRoof ? 'Thuộc mái nhà' : 'Đặt làm mái'}
          </button>
        </div>
      </div>

      {/* Kích thước (Dài / Cao / Rộng) */}
      <div className="p-3.5 border-b border-slate-200 space-y-2.5">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          Kích thước (mét)
        </h3>

        {(
          [
            ['x', 'Dài / Ngang (X)'],
            ['y', 'Chiều cao (Y)'],
            ['z', 'Rộng / Dày (Z)'],
          ] as const
        ).map(([axis, label]) => (
          <div key={axis} className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-600 w-28">{label}</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => updateSize(axis, selectedPart.size[axis] - 0.1)}
                className="w-7 h-7 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-200 font-bold text-slate-700 text-sm"
              >
                -
              </button>
              <input
                type="number"
                step="0.1"
                min="0.08"
                max="20"
                value={selectedPart.size[axis]}
                onChange={(e) => updateSize(axis, parseFloat(e.target.value) || 0.2)}
                className="w-16 text-center py-1 text-xs font-semibold border border-slate-300 rounded-md"
              />
              <button
                onClick={() => updateSize(axis, selectedPart.size[axis] + 0.1)}
                className="w-7 h-7 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-200 font-bold text-slate-700 text-sm"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Vị trí & Độ cao */}
      <div className="p-3.5 border-b border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Vị trí & Độ cao (mét)
          </h3>
          <button
            onClick={() => updatePos('y', 0)}
            className="text-[11px] text-amber-700 hover:underline font-medium"
          >
            Hạ sát đất (Y=0)
          </button>
        </div>

        {/* Độ cao Y */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs text-slate-600">Độ cao từ đất (Y)</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => updatePos('y', selectedPart.position.y - 0.2)}
              className="px-2 h-7 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-200 text-xs font-semibold"
            >
              -0.2
            </button>
            <input
              type="number"
              step="0.1"
              value={selectedPart.position.y}
              onChange={(e) => updatePos('y', parseFloat(e.target.value) || 0)}
              className="w-16 text-center py-1 text-xs font-semibold border border-slate-300 rounded-md"
            />
            <button
              onClick={() => updatePos('y', selectedPart.position.y + 0.2)}
              className="px-2 h-7 rounded-md border border-slate-300 bg-slate-50 hover:bg-slate-200 text-xs font-semibold"
            >
              +0.2
            </button>
          </div>
        </div>

        {/* Nudge pad */}
        <div className="pt-1 flex items-center justify-between bg-slate-50 p-2 rounded-lg border border-slate-200">
          <span className="text-[11px] text-slate-600 leading-tight">
            Dịch chuyển<br />từng chút (0.2m)
          </span>
          <div className="grid grid-cols-3 gap-1 w-24">
            <div />
            <button
              onClick={() => updatePos('z', selectedPart.position.z - 0.2)}
              className="p-1.5 bg-white border border-slate-300 rounded hover:bg-amber-100 flex justify-center"
              title="Lùi ra sau"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
            <div />
            <button
              onClick={() => updatePos('x', selectedPart.position.x - 0.2)}
              className="p-1.5 bg-white border border-slate-300 rounded hover:bg-amber-100 flex justify-center"
              title="Sang trái"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => updatePos('z', selectedPart.position.z + 0.2)}
              className="p-1.5 bg-white border border-slate-300 rounded hover:bg-amber-100 flex justify-center"
              title="Tiến ra trước"
            >
              <ArrowDown className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => updatePos('x', selectedPart.position.x + 0.2)}
              className="p-1.5 bg-white border border-slate-300 rounded hover:bg-amber-100 flex justify-center"
              title="Sang phải"
            >
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Vật liệu (Gỗ, Thép, Bê tông, Tôn, Ngói, Polo) */}
      <div className="p-3.5 space-y-3">
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
          Chọn Vật Liệu (Pha vật liệu)
        </h3>
        {MATERIAL_GROUPS.map((group) => {
          const items = MATERIAL_LIST.filter((m) => m.group === group);
          return (
            <div key={group}>
              <div className="text-[11px] font-semibold text-slate-500 mb-1.5">
                {group}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {items.map((mat) => {
                  const active = selectedPart.material === mat.id;
                  return (
                    <button
                      key={mat.id}
                      onClick={() =>
                        onUpdatePart(selectedPart.id, {
                          material: mat.id as MaterialId,
                        })
                      }
                      className={`flex items-center gap-2 p-1.5 rounded-lg border text-left text-xs transition ${
                        active
                          ? 'border-amber-600 bg-amber-50 ring-1 ring-amber-500 font-semibold text-amber-950'
                          : 'border-slate-200 hover:border-slate-300 text-slate-700'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-md border border-black/15 shrink-0"
                        style={{ backgroundColor: mat.color }}
                      />
                      <span className="truncate leading-tight text-[11px]">
                        {mat.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Nâng cấp model riêng bằng Spline cho khối này */}
      <div className="p-3.5 border-t border-slate-200 bg-violet-50/50 space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold text-violet-900 uppercase tracking-wider flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-violet-600" />
            Model Spline riêng
          </h3>
          <button
            onClick={onOpenSplineModal}
            className="text-[11px] font-semibold text-violet-700 hover:underline"
          >
            Kho Spline chung
          </button>
        </div>
        <p className="text-[11px] text-slate-600 leading-snug">
          {selectedPart.customModel
            ? `Đang dùng riêng: ${selectedPart.customModel.label}`
            : componentModels[selectedPart.type]
            ? `Đang dùng Spline chung (${componentModels[selectedPart.type]?.label})`
            : 'Đang dùng mẫu dựng sẵn. Bạn có thể gắn file .splinecode / .glb riêng cho khối này.'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-[11px] font-semibold cursor-pointer">
            Tải file .splinecode / .glb
            <input
              type="file"
              accept=".splinecode,.glb,.gltf"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const lower = file.name.toLowerCase();
                const format: 'splinecode' | 'glb' = lower.endsWith('.splinecode')
                  ? 'splinecode'
                  : 'glb';
                const buf = await file.arrayBuffer();
                const key = `part_${selectedPart.id}_${Date.now()}`;
                await saveModelBuffer(key, buf);
                const cfg: CustomModelConfig = {
                  sourceType: 'idb',
                  format,
                  source: key,
                  label: file.name,
                  keepOriginalMaterial: true,
                };
                invalidateCustomModelCache(cfg);
                onUpdatePart(selectedPart.id, { customModel: cfg });
              }}
            />
          </label>
          {selectedPart.customModel && (
            <button
              onClick={() =>
                onUpdatePart(selectedPart.id, { customModel: undefined })
              }
              className="px-2 py-1 rounded-lg bg-white border border-red-200 text-red-600 text-[11px] font-semibold hover:bg-red-50"
            >
              Gỡ riêng
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
