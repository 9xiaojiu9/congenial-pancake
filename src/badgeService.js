// src/badgeService.js
import { supabase } from './supabaseClient';

// 获取能力均分
export async function getAbilityAvg(userId) {
  const { data: p } = await supabase
    .from('profiles')
    .select('ability_perspective, ability_structure, ability_proportion, ability_light, ability_color, ability_composition, ability_completeness')
    .eq('id', userId)
    .maybeSingle();

  if (!p) return 0;
  const fields = ['ability_perspective', 'ability_structure', 'ability_proportion', 'ability_light', 'ability_color', 'ability_composition', 'ability_completeness'];
  const vals = fields.map(f => p[f] || 0).filter(v => v > 0);
  return vals.length === 0 ? 0 : vals.reduce((a, b) => a + b, 0) / vals.length;
}

// 检查VIP状态
export async function checkVipStatus(userId) {
  const { data: p } = await supabase
    .from('profiles')
    .select('is_vip, vip_expires_at')
    .eq('id', userId)
    .maybeSingle();

  if (!p || !p.is_vip) return false;
  return new Date(p.vip_expires_at) > new Date();
}

// 获取用户全部勋章（含点亮/熄灭状态）
export async function getUserBadgesWithStatus(userId) {
  const [allBadges, { data: userBadges }, abilityAvg, isVip] = await Promise.all([
    supabase.from('badges').select('*').order('sort_order'),
    supabase.from('user_badges').select('*').eq('user_id', userId),
    getAbilityAvg(userId),
    checkVipStatus(userId),
  ]);

  const ownedMap = {};
  (userBadges || []).forEach(b => { ownedMap[b.badge_id] = b; });

  return (allBadges.data || []).map(badge => {
    let active = false;
    if (badge.condition_type === 'vip') active = isVip;
    else if (badge.condition_type === 'ability_avg') active = abilityAvg >= (badge.condition_value || 0);

    return {
      ...badge,
      owned: !!ownedMap[badge.id],
      is_displayed: ownedMap[badge.id]?.is_displayed ?? true,
      isActive: active,
    };
  });
}

// 只获取点亮且已展示的勋章（外部展示用）
export async function getActiveDisplayedBadges(userId) {
  const all = await getUserBadgesWithStatus(userId);
  return all.filter(b => b.isActive && b.owned && b.is_displayed);
}

// 自动同步发放
export async function syncBadges(userId) {
  const badges = await getUserBadgesWithStatus(userId);
  for (const b of badges) {
    if (b.isActive && !b.owned) {
      await supabase.from('user_badges').insert({
        id: Date.now() + Math.floor(Math.random() * 1000),
        user_id: userId,
        badge_id: b.id,
        is_displayed: true,
      });
    }
  }
}

// 切换展示
export async function toggleBadgeDisplay(userId, badgeId, current) {
  await supabase.from('user_badges').update({ is_displayed: !current }).eq('user_id', userId).eq('badge_id', badgeId);
}
