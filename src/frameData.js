// 头像框公共数据
// 以后添加或修改头像框，只需要改这个数组
export const FRAMES = [
  // 通用头像框（所有人可用）
  { id: 'none', name: '默认', color: 'transparent', border: 'none', size: 0, vipOnly: false },
  { id: 'gold', name: '黄金', color: 'linear-gradient(135deg, #ffd700, #ffb800)', border: 'none', size: 4, vipOnly: false },
  { id: 'silver', name: '白银', color: 'linear-gradient(135deg, #c0c0c0, #a8a8a8)', border: 'none', size: 4, vipOnly: false },
  { id: 'rainbow', name: '彩虹', color: 'linear-gradient(135deg, #ff6b6b, #ffd93d, #6bcb77, #4d96ff)', border: 'none', size: 4, vipOnly: false },
  { id: 'starry', name: '星空', color: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', border: 'none', size: 4, vipOnly: false },
  { id: 'cherry', name: '樱花', color: 'linear-gradient(135deg, #ffecd2, #fcb69f)', border: 'none', size: 4, vipOnly: false },
  { id: 'diamond', name: '钻石', color: 'linear-gradient(135deg, #b8c6db, #f5f7fa)', border: 'none', size: 5, vipOnly: false },
  { id: 'ruby', name: '红宝石', color: 'linear-gradient(135deg, #e74c3c, #c0392b)', border: 'none', size: 5, vipOnly: false },
  // 会员专属头像框（仅VIP可用）
  { id: 'vip_gold', name: '金色传说', color: 'linear-gradient(135deg, #ffd700, #ff6b00, #ffd700)', border: 'none', size: 6, vipOnly: true },
  { id: 'vip_glow', name: '璀璨星光', color: 'linear-gradient(135deg, #667eea, #764ba2, #667eea)', border: 'none', size: 6, vipOnly: true },
];

