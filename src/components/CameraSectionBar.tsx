import React from 'react';
import { CameraPreset, ClipMode, SectionState } from '../types/model';
import { RoofMode } from './Viewport3D';
import {
  ArrowLeftRight,
  Box,
  Eye,
  EyeOff,
  Home,
  Scissors,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

interface CameraSectionBarProps {
  roofMode: RoofMode;
  onChangeRoofMode: (mode: RoofMode) => void;
  section: SectionState;
  onChangeSection: (next: SectionState) => void;
  onSelectCamera: (preset: CameraPreset) => void;
  onZoom: (factor: number) => void;
}

const CAMERA_BUTTONS: { preset: CameraPreset; label: string }[] = [
  { preset: 'iso', label: '3D' },
  { preset: 'front', label: 'Trước' },
  { preset: 'back', label: 'Sau' },
  { preset: 'left', label: 'Trái' },
  { preset: 'right', label: 'Phải' },
  { preset: 'top', label: 'Trên' },
  { preset: 'bottom', label: 'Dưới' },
];

export const CameraSectionBar: React.FC<CameraSectionBarProps> = ({
  roofMode,
  onChangeRoofMode,
  section,
  onChangeSection,
  onSelectCamera,
  onZoom,
}) => {
  const handleModeChange = (mode: ClipMode) => {
    if (mode === 'none') {
      onChangeSection({ mode: 'none', value: 3, inverted: false });
    } else if (mode === 'horizontal_top') {
      onChangeSection({ mode, value: 2.3, inverted: false });
    } else {
      onChangeSection({ mode, value: 0, inverted: false });
    }
  };

  const minVal = section.mode === 'horizontal_top' ? 0.3 : -5.5;
  const maxVal = section.mode === 'horizontal_top' ? 6.0 : 5.5;

  return (
    <div className="dock pointer-events-none absolute inset-x-2 bottom-2.5 z-20 flex flex-col items-center gap-1.5">
      {/* Row 1: Tách mái & Mặt cắt */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 bg-white/95 backdrop-blur-md border border-slate-200 shadow-lg rounded-xl px-2.5 py-1.5 max-w-full">
        {/* Tách mái nhà */}
        <div className="flex items-center gap-1 pr-2 border-r border-slate-200">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 whitespace-nowrap">
            <Home className="w-3.5 h-3.5 text-orange-600" />
            Mái:
          </span>
          <button
            onClick={() => onChangeRoofMode('normal')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
              roofMode === 'normal'
                ? 'bg-slate-800 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Đóng mái
          </button>
          <button
            onClick={() => onChangeRoofMode('lifted')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
              roofMode === 'lifted'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'bg-orange-50 text-orange-800 border border-orange-200 hover:bg-orange-100'
            }`}
          >
            Nhấc mái lên
          </button>
          <button
            onClick={() => onChangeRoofMode('hidden')}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap flex items-center gap-1 transition ${
              roofMode === 'hidden'
                ? 'bg-amber-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {roofMode === 'hidden' ? (
              <EyeOff className="w-3 h-3" />
            ) : (
              <Eye className="w-3 h-3" />
            )}
            Ẩn mái
          </button>
        </div>

        {/* Mặt cắt */}
        <div className="flex flex-wrap items-center justify-center gap-1">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1 whitespace-nowrap">
            <Scissors className="w-3.5 h-3.5 text-blue-600" />
            Cắt:
          </span>
          {(
            [
              ['none', 'Không cắt'],
              ['horizontal_top', 'Từ trên'],
              ['vertical_x', 'Cắt dọc'],
              ['vertical_z', 'Cắt ngang'],
            ] as const
          ).map(([mode, label]) => (
            <button
              key={mode}
              onClick={() => handleModeChange(mode)}
              className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition ${
                section.mode === mode
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}

          {section.mode !== 'none' && (
            <div className="flex items-center gap-1.5 ml-1 pl-1.5 border-l border-slate-200">
              <input
                type="range"
                min={minVal}
                max={maxVal}
                step={0.1}
                value={section.value}
                onChange={(e) =>
                  onChangeSection({
                    ...section,
                    value: parseFloat(e.target.value),
                  })
                }
                className="w-24 accent-blue-600 cursor-pointer"
                title="Kéo để trượt mặt cắt"
              />
              <span className="text-[11px] font-mono font-semibold text-blue-700 w-9">
                {section.value.toFixed(1)}m
              </span>
              <button
                onClick={() =>
                  onChangeSection({ ...section, inverted: !section.inverted })
                }
                title="Đảo chiều bên bị cắt"
                className="px-2 py-1 rounded-md bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100 text-[11px] font-semibold whitespace-nowrap flex items-center gap-1"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Đảo
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Row 2: Góc nhìn & Zoom */}
      <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 bg-slate-900/90 text-white backdrop-blur-md shadow-lg rounded-xl px-2.5 py-1 max-w-full">
        <span className="text-[11px] text-slate-300 font-medium mr-0.5 flex items-center gap-1 whitespace-nowrap">
          <Box className="w-3.5 h-3.5 text-amber-400" />
          Góc:
        </span>
        {CAMERA_BUTTONS.map((btn) => (
          <button
            key={btn.preset}
            onClick={() => onSelectCamera(btn.preset)}
            className="px-2 py-0.5 rounded-md text-[11px] font-medium whitespace-nowrap bg-white/10 hover:bg-amber-500 hover:text-slate-950 transition"
          >
            {btn.label}
          </button>
        ))}
        <div className="h-3.5 w-px bg-white/20 mx-0.5" />
        <button
          onClick={() => onZoom(0.8)}
          title="Phóng to"
          className="p-1 rounded-md bg-white/10 hover:bg-white/25 transition"
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => onZoom(1.25)}
          title="Thu nhỏ"
          className="p-1 rounded-md bg-white/10 hover:bg-white/25 transition"
        >
          <ZoomOut className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
