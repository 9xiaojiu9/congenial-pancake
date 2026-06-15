// src/ShopPage.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';

const COIN_NAME = '搭豆';
const COIN_ICON = (
  <img
    src="/golden-bean.png"
    alt="搭豆"
    style={{ width: 36, height: 36, verticalAlign: 'middle', display: 'inline-block' }}
  />
);
const COIN_ICON_SM = (
  <img
    src="/golden-bean.png"
    alt="搭豆"
    style={{ width: 18, height: 18, verticalAlign: 'middle', display: 'inline-block' }}
  />
);

const CUSTOM_PRICES = {
  'match_times_1': { name: '匹配次数×1', price: 10, type: 'match_times', amount: 1 },
  'match_times_5': { name: '匹配次数×5', price: 40, type: 'match_times', amount: 5 },
};

const VIP_PRODUCTS = [
  { key: 'vip_7d', name: '会员 7天', price: 1500, days: 7 },
  { key: 'vip_30d', name: '会员 30天', price: 5000, days: 30 },
];

function ShopPage({ onBack }) {
  const [coins, setCoins] = useState(0);
  const [loading, setLoading] = useState(true);
  const [shopItems, setShopItems] = useState([]);
  const [shopType, setShopType] = useState('all');
  const [buying, setBuying] = useState(null);
  const [buyMsg, setBuyMsg] = useState('');
  const [ownedItems, setOwnedItems] = useState(new Set());

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    const { data: profile } = await supabase.from('profiles').select('coins').eq('id', user.id).single();
    setCoins(profile?.coins || 0);

    const { data: items } = await supabase.from('dressup_items').select('*').eq('is_active', true).order('sort_order');
    setShopItems(items || []);

    const owned = new Set();
    const { data: purchases } = await supabase.from('user_purchases').select('*').eq('user_id', user.id);
    const now = new Date();
    (purchases || []).forEach(p => {
      if (!p.expires_at || new Date(p.expires_at) > now) owned.add(p.item_id || p.item_type);
    });
    ['default', 'none', 'blue'].forEach(id => owned.add(id));
    setOwnedItems(owned);
    setLoading(false);
  };

  const handleBuyDressup = async (item) => {
    const price = item.price || 100;
    if (coins < price) { setBuyMsg('❌ 搭豆不足'); setTimeout(() => setBuyMsg(''), 2000); return; }
    if (!window.confirm(`用 ${price} 🫘 购买「${item.name}」7天使用权？`)) return;
    setBuying(item.item_id); setBuyMsg('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
      await supabase.from('user_purchases').insert({ user_id: user.id, item_type: item.type, item_id: item.item_id, coins_spent: price, expires_at: expiresAt });
      await supabase.from('coin_transactions').insert({ user_id: user.id, type: 'spend', action: 'purchase', coins: -price, description: `购买${item.name}(7天)` });
      await supabase.rpc('decrement_coins', { amount: price });
      setCoins(c => c - price);
      setOwnedItems(prev => new Set([...prev, item.item_id]));
      setBuyMsg('✅ 购买成功！');
      setTimeout(() => setBuyMsg(''), 2000);
    } catch (e) { setBuyMsg('❌ 失败: ' + e.message); }
    setBuying(null);
  };

  const handleBuyVip = async (plan) => {
    if (coins < plan.price) { setBuyMsg('❌ 搭豆不足'); setTimeout(() => setBuyMsg(''), 2000); return; }
    if (!window.confirm(`用 ${plan.price} 🫘 兑换「${plan.name}」？`)) return;
    setBuying(plan.key); setBuyMsg('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const expiresAt = new Date(Date.now() + plan.days * 86400000).toISOString();
      await supabase.from('user_purchases').insert({ user_id: user.id, item_type: 'vip', item_id: plan.key, coins_spent: plan.price, expires_at: expiresAt });
      await supabase.from('coin_transactions').insert({ user_id: user.id, type: 'spend', action: 'purchase', coins: -plan.price, description: `兑换${plan.name}` });
      await supabase.rpc('decrement_coins', { amount: plan.price });
      await supabase.from('profiles').upsert({ id: user.id, is_vip: true, vip_expires_at: expiresAt, updated_at: new Date().toISOString() });
      setCoins(c => c - plan.price);
      setBuyMsg('✅ 兑换成功！');
      setTimeout(() => setBuyMsg(''), 2000);
    } catch (e) { setBuyMsg('❌ 失败: ' + e.message); }
    setBuying(null);
  };

  const handleBuyMatch = async (product) => {
    if (coins < product.price) { setBuyMsg('❌ 搭豆不足'); setTimeout(() => setBuyMsg(''), 2000); return; }
    if (!window.confirm(`用 ${product.price} 🫘 兑换「${product.name}」？`)) return;
    setBuying(product.name); setBuyMsg('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from('user_purchases').insert({ user_id: user.id, item_type: 'match_times', item_id: product.name, coins_spent: product.price });
      await supabase.from('coin_transactions').insert({ user_id: user.id, type: 'spend', action: 'purchase', coins: -product.price, description: `兑换${product.name}` });
      await supabase.rpc('decrement_coins', { amount: product.price });
      setCoins(c => c - product.price);
      setBuyMsg('✅ 兑换成功！');
      setTimeout(() => setBuyMsg(''), 2000);
    } catch (e) { setBuyMsg('❌ 失败: ' + e.message); }
    setBuying(null);
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '70vh', color: 'var(--text-secondary)' }}>加载中...</div>;

  const shopTypeLabels = { all: '全部', frame: '头像框', card: '资料卡', homepage: '主页', theme: '主题', bubble: '气泡' };
  const filteredItems = shopType === 'all' ? shopItems.filter(i => i.price && i.price > 0) : shopItems.filter(i => i.type === shopType && i.price && i.price > 0);

  return (
    <div style={{ padding: '0 16px 24px', maxWidth: 480, margin: '0 auto' }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: 'var(--primary)', padding: '15px 0' }}>← 返回</button>

      <div style={{ background: 'linear-gradient(135deg, #8D6E63, #A1887F)', borderRadius: 16, padding: '20px', marginBottom: 15, textAlign: 'center', color: '#fff' }}>
        <div style={{ fontSize: 13, opacity: 0.85 }}>我的搭豆</div>
        <div style={{ fontSize: 36, fontWeight: 'bold' }}>{COIN_ICON} {coins}</div>
      </div>

      {buyMsg && <div style={{ padding: 8, marginBottom: 10, borderRadius: 8, fontSize: 13, textAlign: 'center', background: buyMsg.includes('✅') ? '#e8f5e9' : '#ffebee', color: buyMsg.includes('✅') ? '#2e7d32' : '#c62828' }}>{buyMsg}</div>}

      {/* 匹配次数 */}
      <div style={{ marginBottom: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 'bold', color: 'var(--text)', marginBottom: 10 }}>🔄 匹配次数</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {Object.values(CUSTOM_PRICES).map(product => (
            <div key={product.name} style={{ borderRadius: 14, padding: 16, textAlign: 'center', background: 'var(--bg-card)', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize: 28 }}>🔄</div>
              <div style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text)', marginBottom: 4 }}>{product.name}</div>
              <div style={{ fontSize: 18, fontWeight: 'bold', color: '#8D6E63', marginBottom: 8 }}>{COIN_ICON_SM} {product.price}</div>
              <button onClick={() => handleBuyMatch(product)} disabled={buying === product.name || coins < product.price}
                style={{ width: '100%', padding: '8px', borderRadius: 12, fontSize: 13, border: 'none', cursor: coins >= product.price ? 'pointer' : 'not-allowed', background: coins >= product.price ? 'linear-gradient(135deg, #8D6E63, #A1887F)' : '#ccc', color: '#fff', fontWeight: 'bold' }}>
                {buying === product.name ? '⏳' : '兑换'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 装扮 */}
      <div style={{ fontSize: 15, fontWeight: 'bold', color: 'var(--text)', marginBottom: 10 }}>🎨 装扮（7天）</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 15 }}>
        {Object.entries(shopTypeLabels).map(([key, label]) => (
          <button key={key} onClick={() => setShopType(key)} style={{ padding: '6px 14px', borderRadius: 16, fontSize: 12, border: shopType === key ? '2px solid var(--primary)' : '1px solid var(--border)', background: shopType === key ? 'var(--primary)' + '18' : 'var(--bg-card)', color: shopType === key ? 'var(--primary)' : 'var(--text-secondary)', cursor: 'pointer', fontWeight: shopType === key ? 'bold' : 'normal' }}>{label}</button>
        ))}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
        {filteredItems.map(item => {
          const owned = ownedItems.has(item.item_id);
          const sv = item.style_value || {};
          const previewBg = item.image_url ? `url(${item.image_url})` : (sv.color || sv.headerBg || sv.bg || sv.previewColor || 'var(--primary)');
          return (
            <div key={item.item_id} style={{ borderRadius: 14, overflow: 'hidden', background: 'var(--bg-card)', boxShadow: '0 2px 8px rgba(0,0,0,0.06)', opacity: owned ? 0.6 : 1 }}>
              <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center', background: previewBg, backgroundSize: 'cover', backgroundPosition: 'center' }}>
                {item.type === 'frame' && <div style={{ width: 44, height: 44, borderRadius: '50%', border: sv.border || '3px solid rgba(255,255,255,0.5)', background: sv.color || 'transparent' }} />}
                {item.type !== 'frame' && <span style={{ fontSize: 12, color: '#fff', fontWeight: 'bold', textShadow: '0 1px 2px rgba(0,0,0,0.3)' }}>{item.name}</span>}
              </div>
              <div style={{ padding: '10px 12px' }}>
                <div style={{ fontSize: 12, fontWeight: 'bold', color: 'var(--text)', marginBottom: 4 }}>{item.name}{item.is_vip && <span style={{ fontSize: 10, color: '#f0ad4e', marginLeft: 4 }}>👑</span>}</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 14, fontWeight: 'bold', color: '#8D6E63' }}>{COIN_ICON_SM} {item.price || 100}</span>
                  {owned ? <span style={{ fontSize: 11, color: '#5cb85c' }}>✅ 已拥有</span> :
                    <button onClick={() => handleBuyDressup(item)} disabled={buying === item.item_id || coins < (item.price || 100)}
                      style={{ padding: '4px 10px', borderRadius: 10, fontSize: 11, border: 'none', cursor: 'pointer', background: coins >= (item.price || 100) ? 'linear-gradient(135deg, #8D6E63, #A1887F)' : '#ccc', color: '#fff', fontWeight: 'bold' }}>
                      {buying === item.item_id ? '⏳' : '购买'}
                    </button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 会员 */}
      <div style={{ marginTop: 20 }}>
        <div style={{ fontSize: 15, fontWeight: 'bold', color: 'var(--text)', marginBottom: 10 }}>👑 会员兑换</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
          {VIP_PRODUCTS.map(plan => (
            <div key={plan.key} style={{ borderRadius: 14, padding: 16, textAlign: 'center', background: 'var(--bg-card)', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <div style={{ fontSize: 28 }}>👑</div>
              <div style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text)', marginBottom: 4 }}>{plan.name}</div>
              <div style={{ fontSize: 18, fontWeight: 'bold', color: '#8D6E63', marginBottom: 8 }}>{COIN_ICON_SM} {plan.price}</div>
              <button onClick={() => handleBuyVip(plan)} disabled={buying === plan.key || coins < plan.price}
                style={{ width: '100%', padding: '8px', borderRadius: 12, fontSize: 13, border: 'none', cursor: coins >= plan.price ? 'pointer' : 'not-allowed', background: coins >= plan.price ? 'linear-gradient(135deg, #f0ad4e, #f7c466)' : '#ccc', color: '#fff', fontWeight: 'bold' }}>
                {buying === plan.key ? '⏳' : '兑换'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default ShopPage;
