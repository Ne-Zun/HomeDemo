import { HouseTemplate } from '../types/model';

export const HOUSE_TEMPLATES: HouseTemplate[] = [
  {
    id: 'nha_go_3_gian',
    name: 'Nhà gỗ 3 gian mẫu (có nội thất)',
    description: 'Nhà gỗ truyền thống 8 cột, vách ván, mái ngói đỏ, bên trong có bàn ghế, giường, tủ và WC.',
    parts: [
      // Nền nhà (8.4 x 0.2 x 5.4)
      {
        type: 'floor',
        name: 'Nền nhà chính',
        material: 'floral',
        position: { x: 0, y: 0, z: 0 },
        size: { x: 8.4, y: 0.2, z: 5.4 },
        rotationY: 0,
      },
      { type: 'stairs', name: 'Tam cấp trước hiên', material: 'concrete', position: { x: 0, y: 0, z: 3.1 }, size: { x: 3, y: 0.2, z: 0.8 }, rotationY: 0 },
      // 8 cột tròn gỗ Lim
      { type: 'column_round', name: 'Cột cái trước trái', material: 'wood_lim', position: { x: -3.8, y: 0.2, z: 2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột giữa trước trái', material: 'wood_lim', position: { x: -1.3, y: 0.2, z: 2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột giữa trước phải', material: 'wood_lim', position: { x: 1.3, y: 0.2, z: 2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột cái trước phải', material: 'wood_lim', position: { x: 3.8, y: 0.2, z: 2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },

      { type: 'column_round', name: 'Cột cái sau trái', material: 'wood_lim', position: { x: -3.8, y: 0.2, z: -2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột giữa sau trái', material: 'wood_lim', position: { x: -1.3, y: 0.2, z: -2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột giữa sau phải', material: 'wood_lim', position: { x: 1.3, y: 0.2, z: -2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột cái sau phải', material: 'wood_lim', position: { x: 3.8, y: 0.2, z: -2.3 }, size: { x: 0.3, y: 3.0, z: 0.3 }, rotationY: 0 },

      // Xà ngang dọc (trước & sau)
      { type: 'beam', name: 'Xà dọc trước', material: 'wood_lim', position: { x: 0, y: 3.05, z: 2.3 }, size: { x: 8.0, y: 0.22, z: 0.22 }, rotationY: 0 },
      { type: 'beam', name: 'Xà dọc sau', material: 'wood_lim', position: { x: 0, y: 3.05, z: -2.3 }, size: { x: 8.0, y: 0.22, z: 0.22 }, rotationY: 0 },

      // Vì kèo
      { type: 'truss', name: 'Vì kèo trái', material: 'wood_lim', position: { x: -3.8, y: 3.2, z: 0 }, size: { x: 5.0, y: 1.5, z: 0.18 }, rotationY: 90 },
      { type: 'truss', name: 'Vì kèo giữa trái', material: 'wood_lim', position: { x: -1.3, y: 3.2, z: 0 }, size: { x: 5.0, y: 1.5, z: 0.18 }, rotationY: 90 },
      { type: 'truss', name: 'Vì kèo giữa phải', material: 'wood_lim', position: { x: 1.3, y: 3.2, z: 0 }, size: { x: 5.0, y: 1.5, z: 0.18 }, rotationY: 90 },
      { type: 'truss', name: 'Vì kèo phải', material: 'wood_lim', position: { x: 3.8, y: 3.2, z: 0 }, size: { x: 5.0, y: 1.5, z: 0.18 }, rotationY: 90 },

      // Vách bao quanh & vách ngăn phòng
      { type: 'wall_plank', name: 'Vách hậu', material: 'wood_xoan', position: { x: 0, y: 0.2, z: -2.3 }, size: { x: 7.6, y: 2.9, z: 0.14 }, rotationY: 0 },
      { type: 'wall_plank', name: 'Vách hồi trái', material: 'wood_xoan', position: { x: -3.8, y: 0.2, z: 0 }, size: { x: 4.6, y: 2.9, z: 0.14 }, rotationY: 90 },
      { type: 'wall_plank', name: 'Vách hồi phải', material: 'wood_xoan', position: { x: 3.8, y: 0.2, z: 0 }, size: { x: 4.6, y: 2.9, z: 0.14 }, rotationY: 90 },
      { type: 'wall_plank', name: 'Vách mặt tiền trái', material: 'wood_thong', position: { x: -2.55, y: 0.2, z: 2.3 }, size: { x: 2.5, y: 2.9, z: 0.14 }, rotationY: 0 },
      { type: 'wall_plank', name: 'Vách mặt tiền phải', material: 'wood_thong', position: { x: 2.55, y: 0.2, z: 2.3 }, size: { x: 2.5, y: 2.9, z: 0.14 }, rotationY: 0 },
      { type: 'wall_half', name: 'Vách ngăn phòng ngủ', material: 'wood_thong', position: { x: -1.3, y: 0.2, z: -0.4 }, size: { x: 3.6, y: 2.5, z: 0.12 }, rotationY: 90 },

      // Cửa đi & Cửa sổ
      { type: 'door', name: 'Cửa chính 2 cánh', material: 'wood_huong', position: { x: 0, y: 0.2, z: 2.3 }, size: { x: 2.4, y: 2.9, z: 0.18 }, rotationY: 0 },
      { type: 'window', name: 'Cửa sổ trái', material: 'wood_huong', position: { x: -2.55, y: 1.0, z: 2.32 }, size: { x: 1.2, y: 1.2, z: 0.2 }, rotationY: 0 },
      { type: 'window', name: 'Cửa sổ phải', material: 'wood_huong', position: { x: 2.55, y: 1.0, z: 2.32 }, size: { x: 1.2, y: 1.2, z: 0.2 }, rotationY: 0 },

      // Nội thất bên trong
      { type: 'table_set', name: 'Bộ bàn ghế gian giữa', material: 'wood_lim', position: { x: 0, y: 0.2, z: 0.2 }, size: { x: 1.8, y: 0.78, z: 1.3 }, rotationY: 0 },
      { type: 'cabinet', name: 'Tủ thờ gian giữa', material: 'wood_huong', position: { x: 0, y: 0.2, z: -1.85 }, size: { x: 1.8, y: 1.9, z: 0.6 }, rotationY: 0 },
      { type: 'bed', name: 'Giường ngủ gian trái', material: 'wood_huong', position: { x: -2.6, y: 0.2, z: -1.1 }, size: { x: 1.6, y: 0.8, z: 2.0 }, rotationY: 0 },
      { type: 'wc_box', name: 'Phòng vệ sinh khép kín', material: 'concrete', position: { x: 2.75, y: 0.2, z: -1.25 }, size: { x: 1.8, y: 2.1, z: 1.8 }, rotationY: 0 },
      { type: 'kitchen', name: 'Bệ bếp gian phải', material: 'wood_xoan', position: { x: 2.6, y: 0.2, z: 1.2 }, size: { x: 1.8, y: 0.85, z: 0.65 }, rotationY: 90 },

      // Mái ngói (isRoof: true)
      { type: 'roof_gable_tile', name: 'Mái ngói chính', material: 'tile_red', position: { x: 0, y: 3.18, z: 0 }, size: { x: 8.8, y: 1.75, z: 5.8 }, rotationY: 0, isRoof: true },
    ],
  },
  {
    id: 'nha_san_mai_ton',
    name: 'Nhà sàn gỗ mái tôn',
    description: 'Nhà sàn 6 cột cao, cầu thang gỗ lên hiên, mái tôn xanh thoáng mát.',
    parts: [
      // Sàn dưới đất
      { type: 'floor', name: 'Nền bê tông tầng dưới', material: 'concrete', position: { x: 0, y: 0, z: 0 }, size: { x: 7.0, y: 0.15, z: 5.5 }, rotationY: 0 },
      // 6 cột tầng dưới (cao 2.2m)
      { type: 'column_square', name: 'Cột trụ 1', material: 'concrete', position: { x: -3.0, y: 0.15, z: 2.2 }, size: { x: 0.28, y: 2.2, z: 0.28 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột trụ 2', material: 'concrete', position: { x: 0, y: 0.15, z: 2.2 }, size: { x: 0.28, y: 2.2, z: 0.28 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột trụ 3', material: 'concrete', position: { x: 3.0, y: 0.15, z: 2.2 }, size: { x: 0.28, y: 2.2, z: 0.28 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột trụ 4', material: 'concrete', position: { x: -3.0, y: 0.15, z: -2.2 }, size: { x: 0.28, y: 2.2, z: 0.28 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột trụ 5', material: 'concrete', position: { x: 0, y: 0.15, z: -2.2 }, size: { x: 0.28, y: 2.2, z: 0.28 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột trụ 6', material: 'concrete', position: { x: 3.0, y: 0.15, z: -2.2 }, size: { x: 0.28, y: 2.2, z: 0.28 }, rotationY: 0 },

      // Sàn gỗ tầng trên
      { type: 'floor', name: 'Sàn gỗ tầng trên', material: 'wood_lim', position: { x: 0, y: 2.35, z: 0 }, size: { x: 6.8, y: 0.18, z: 5.2 }, rotationY: 0 },
      { type: 'stairs', name: 'Cầu thang lên nhà sàn', material: 'wood_lim', position: { x: 0, y: 0.15, z: 3.6 }, size: { x: 1.2, y: 2.25, z: 2.2 }, rotationY: 180 },

      // Cột gỗ tầng trên
      { type: 'column_round', name: 'Cột gỗ 1', material: 'wood_xoan', position: { x: -2.9, y: 2.53, z: 2.1 }, size: { x: 0.26, y: 2.7, z: 0.26 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột gỗ 2', material: 'wood_xoan', position: { x: 2.9, y: 2.53, z: 2.1 }, size: { x: 0.26, y: 2.7, z: 0.26 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột gỗ 3', material: 'wood_xoan', position: { x: -2.9, y: 2.53, z: -2.1 }, size: { x: 0.26, y: 2.7, z: 0.26 }, rotationY: 0 },
      { type: 'column_round', name: 'Cột gỗ 4', material: 'wood_xoan', position: { x: 2.9, y: 2.53, z: -2.1 }, size: { x: 0.26, y: 2.7, z: 0.26 }, rotationY: 0 },

      // Vách & Lan can
      { type: 'wall_plank', name: 'Vách sau', material: 'wood_thong', position: { x: 0, y: 2.53, z: -2.1 }, size: { x: 5.8, y: 2.6, z: 0.12 }, rotationY: 0 },
      { type: 'wall_plank', name: 'Vách trái', material: 'wood_thong', position: { x: -2.9, y: 2.53, z: 0 }, size: { x: 4.2, y: 2.6, z: 0.12 }, rotationY: 90 },
      { type: 'wall_plank', name: 'Vách phải', material: 'wood_thong', position: { x: 2.9, y: 2.53, z: 0 }, size: { x: 4.2, y: 2.6, z: 0.12 }, rotationY: 90 },
      { type: 'wall_half', name: 'Lan can hiên trái', material: 'wood_xoan', position: { x: -1.8, y: 2.53, z: 2.1 }, size: { x: 2.0, y: 0.9, z: 0.1 }, rotationY: 0 },
      { type: 'wall_half', name: 'Lan can hiên phải', material: 'wood_xoan', position: { x: 1.8, y: 2.53, z: 2.1 }, size: { x: 2.0, y: 0.9, z: 0.1 }, rotationY: 0 },

      // Nội thất tầng trên
      { type: 'bed', name: 'Giường ngủ', material: 'wood_huong', position: { x: -1.7, y: 2.53, z: -0.9 }, size: { x: 1.5, y: 0.75, z: 1.9 }, rotationY: 0 },
      { type: 'table_set', name: 'Bàn tiếp khách', material: 'wood_lim', position: { x: 1.3, y: 2.53, z: 0.2 }, size: { x: 1.6, y: 0.75, z: 1.2 }, rotationY: 0 },
      { type: 'wc_box', name: 'Khu vệ sinh tầng dưới', material: 'concrete', position: { x: 2.0, y: 0.15, z: -1.2 }, size: { x: 1.8, y: 2.1, z: 1.8 }, rotationY: 0 },

      // Mái tôn 2 mái
      { type: 'roof_gable_ton', name: 'Mái tôn xanh', material: 'ton_blue', position: { x: 0, y: 5.2, z: 0 }, size: { x: 7.4, y: 1.4, z: 5.4 }, rotationY: 0, isRoof: true },
    ],
  },
  {
    id: 'nha_pha_thep_polo',
    name: 'Nhà xưởng / Nhà vườn pha thép - gỗ - Polo',
    description: 'Khung cột thép hộp kết hợp vách gỗ & mái tấm lợp Polo tiết kiệm.',
    parts: [
      { type: 'floor', name: 'Nền xi măng', material: 'concrete', position: { x: 0, y: 0, z: 0 }, size: { x: 6.4, y: 0.16, z: 5.0 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột thép 1', material: 'steel', position: { x: -2.9, y: 0.16, z: 2.2 }, size: { x: 0.2, y: 3.1, z: 0.2 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột thép 2', material: 'steel', position: { x: 2.9, y: 0.16, z: 2.2 }, size: { x: 0.2, y: 3.1, z: 0.2 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột thép 3', material: 'steel', position: { x: -2.9, y: 0.16, z: -2.2 }, size: { x: 0.2, y: 3.1, z: 0.2 }, rotationY: 0 },
      { type: 'column_square', name: 'Cột thép 4', material: 'steel', position: { x: 2.9, y: 0.16, z: -2.2 }, size: { x: 0.2, y: 3.1, z: 0.2 }, rotationY: 0 },
      { type: 'beam', name: 'Xà thép trước', material: 'steel', position: { x: 0, y: 3.15, z: 2.2 }, size: { x: 6.0, y: 0.18, z: 0.18 }, rotationY: 0 },
      { type: 'beam', name: 'Xà thép sau', material: 'steel', position: { x: 0, y: 3.15, z: -2.2 }, size: { x: 6.0, y: 0.18, z: 0.18 }, rotationY: 0 },
      { type: 'wall_plank', name: 'Vách gạch sau', material: 'brick', position: { x: 0, y: 0.16, z: -2.2 }, size: { x: 5.8, y: 3.0, z: 0.16 }, rotationY: 0 },
      { type: 'wall_plank', name: 'Vách gỗ trái', material: 'wood_thong', position: { x: -2.9, y: 0.16, z: 0 }, size: { x: 4.4, y: 3.0, z: 0.14 }, rotationY: 90 },
      { type: 'wall_plank', name: 'Vách gỗ phải', material: 'wood_thong', position: { x: 2.9, y: 0.16, z: 0 }, size: { x: 4.4, y: 3.0, z: 0.14 }, rotationY: 90 },
      { type: 'door', name: 'Cửa gỗ', material: 'wood_xoan', position: { x: -1.2, y: 0.16, z: 2.2 }, size: { x: 1.4, y: 2.2, z: 0.18 }, rotationY: 0 },
      { type: 'window', name: 'Cửa sổ', material: 'wood_xoan', position: { x: 1.4, y: 1.1, z: 2.2 }, size: { x: 1.3, y: 1.2, z: 0.18 }, rotationY: 0 },
      { type: 'bed', name: 'Giường', material: 'wood_xoan', position: { x: -1.7, y: 0.16, z: -0.9 }, size: { x: 1.5, y: 0.78, z: 1.9 }, rotationY: 0 },
      { type: 'wc_box', name: 'Nhà vệ sinh', material: 'concrete', position: { x: 1.8, y: 0.16, z: -1.1 }, size: { x: 1.7, y: 2.1, z: 1.7 }, rotationY: 0 },
      { type: 'roof_polo', name: 'Mái tấm Polo', material: 'polo_gray', position: { x: 0, y: 3.28, z: 0 }, size: { x: 6.6, y: 0.7, z: 5.2 }, rotationY: 0, isRoof: true },
    ],
  },
];
