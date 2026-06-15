// src/dressupService.js
import { supabase } from './supabaseClient';

const cache = new Map();

const DEFAULTS = {
  frame: [
    { item_id: 'none', name: '默认', style_value: { color: 'transparent', border: 'none', size: 0 }, is_vip: false },
    { item_id: 'gold', name: '黄金', style_value: { color: 'linear-gradient(135deg, #ffd700, #ffb800)', border: 'none', size: 4 }, is_vip: false },
    { item_id: 'silver', name: '白银', style_value: { color: 'linear-gradient(135deg, #c0c0c0, #a8a8a8)', border: 'none', size: 4 }, is_vip: false },
    { item_id: 'rainbow', name: '彩虹', style_value: { color: 'linear-gradient(135deg, #ff6b6b, #ffd93d, #6bcb77, #4d96ff)', border: 'none', size: 4 }, is_vip: false },
    { item_id: 'starry', name: '星空', style_value: { color: 'linear-gradient(135deg, #0f0c29, #302b63, #24243e)', border: 'none', size: 4 }, is_vip: false },
    { item_id: 'cherry', name: '樱花', style_value: { color: 'linear-gradient(135deg, #ffecd2, #fcb69f)', border: 'none', size: 4 }, is_vip: false },
    { item_id: 'diamond', name: '钻石', style_value: { color: 'linear-gradient(135deg, #b8c6db, #f5f7fa)', border: 'none', size: 5 }, is_vip: false },
    { item_id: 'ruby', name: '红宝石', style_value: { color: 'linear-gradient(135deg, #e74c3c, #c0392b)', border: 'none', size: 5 }, is_vip: false },
    { item_id: 'vip_gold', name: '金色传说', style_value: { color: 'linear-gradient(135deg, #ffd700, #ff6b00, #ffd700)', border: 'none', size: 6 }, is_vip: true },
    { item_id: 'vip_glow', name: '璀璨星光', style_value: { color: 'linear-gradient(135deg, #667eea, #764ba2, #667eea)', border: 'none', size: 6 }, is_vip: true },
  ],
  card: [
    { item_id: 'blue', name: '默认蓝', style_value: { headerBg: 'linear-gradient(135deg, #4A90D9, #357ABD)', headerTextColor: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.2)', badgeText: '#FFFFFF', tagBg: 'rgba(255,255,255,0.15)', tagText: '#FFFFFF', accentColor: '#4A90D9' } },
    { item_id: 'warmSun', name: '暖阳', style_value: { headerBg: 'linear-gradient(135deg, #FF8C42, #FFB347)', headerTextColor: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.2)', badgeText: '#FFFFFF', tagBg: 'rgba(255,255,255,0.15)', tagText: '#FFFFFF', accentColor: '#FF8C42' } },
    { item_id: 'aurora', name: '极光', style_value: { headerBg: 'linear-gradient(135deg, #6C5CE7, #A29BFE, #00CEC9)', headerTextColor: '#FFFFFF', badgeBg: 'rgba(255,255,255,0.2)', badgeText: '#FFFFFF', tagBg: 'rgba(255,255,255,0.15)', tagText: '#FFFFFF', accentColor: '#6C5CE7' } },
  ],
  homepage: [
    { item_id: 'blue', name: '默认蓝', style_value: { bg: 'linear-gradient(135deg, #4A90D9, #357ABD)', desc: '沉稳的蓝色渐变' } },
    { item_id: 'dark', name: '暗夜', style_value: { bg: 'linear-gradient(135deg, #2C3E50, #1A1A2E)', desc: '深邃的暗夜风格' } },
    { item_id: 'nature', name: '自然', style_value: { bg: 'linear-gradient(135deg, #11998e, #38ef7d)', desc: '清新的自然风格' } },
  ],
  theme: [
    { item_id: 'default', name: '默认蓝', style_value: { previewColor: '#4A90D9', bg: '#F5F7FA', primary: '#4A90D9', card: '#FFFFFF', text: '#333333', desc: '经典的蓝色主题' } },
    { item_id: 'peach', name: '蜜桃粉', style_value: { previewColor: '#FF6B9D', bg: '#FFF5F7', primary: '#FF6B9D', card: '#FFFFFF', text: '#4A3740', desc: '甜美的粉色主题' } },
    { item_id: 'dark', name: '暗黑', style_value: { previewColor: '#BB86FC', bg: '#121212', primary: '#BB86FC', card: '#1E1E1E', text: '#E0E0E0', desc: '酷炫的暗黑主题' } },
  ],
  bubble: [
    { item_id: 'default', name: '默认', style_value: { bgColor: '#FFFFFF', textColor: '#333333', borderRadius: '12px', desc: '经典的白色气泡' } },
    { item_id: 'rounded', name: '圆润', style_value: { bgColor: '#F0F0F0', textColor: '#333333', borderRadius: '20px', desc: '更加圆润的气泡' } },
    { item_id: 'gradient', name: '渐变', style_value: { bg: 'linear-gradient(135deg, #667eea, #764ba2)', textColor: '#FFFFFF', borderRadius: '12px', desc: '炫彩渐变气泡' } },
  ],
};

export async function loadDressupItems(type) {
  if (cache.has(type)) return cache.get(type);
  try {
    const { data, error } = await supabase
      .from('dressup_items')
      .select('*')
      .eq('type', type)
      .eq('is_active', true)
      .order('sort_order');
    if (!error && data?.length > 0) {
      cache.set(type, data);
      return data;
    }
  } catch (_) {}
  const d = DEFAULTS[type] || [];
  cache.set(type, d);
  return d;
}

export function getCachedItems(type) {
  return cache.get(type) || null;
}

export function getDefaultItems(type) {
  return DEFAULTS[type] || [];
}
