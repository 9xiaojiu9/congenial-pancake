// src/PointsPage.jsx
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

const EARN_RULES = [
  { action: '每日签到', coins: '+1', desc: '每天签到领1搭豆，连续签到奖励递增', icon: '📅' },
  { action: '上传作品', coins: '+1', desc: '每日前3幅上传作品可获得搭豆', icon: '📤', dailyMax: 3 },
  { action: '为他人评分', coins: '+1', desc: '每日前5次评分可获得搭豆', icon: '⭐', dailyMax: 5 },
  { action: '作品获评', coins: '+2', desc: '作品被他人评分，每日最多10次', icon: '🏆', dailyMax: 10 },
];

function PointsPage({ onBack }) {
  const [coins, setCoins] = useState(0);
  const [loading, setLoading] = useState(true);
  const [signedToday, setSignedToday] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signMsg, setSignMsg] = useState('');
  const [consecutiveDays, setConsecutiveDays] = useState(0);

  const [todayUploads, setTodayUploads] = useState(0);
  const [todayReviews, setTodayReviews] = useState(0);
  const [todayRated, setTodayRated] = useState(0);

  const [transactions, setTransactions] = useState([]);

  useEffect(() => { loadAll(); }, []);

  const loadAll = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }

    const today = new Date().toISOString().slice(0, 10);

    // 余额
    const { data: profile } = await supabase.from('profiles').select('coins').eq('id', user.id).single();
    setCoins(profile?.coins || 0);

    // 签到
    const { data: signData } = await supabase.from('daily_sign_ins').select('*').eq('user_id', user.id).eq('sign_date', today).maybeSingle();
    if (signData) {
      setSignedToday(true);
      setConsecutiveDays(signData.consecutive_days || 1);
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      const { data: yData } = await supabase.from('daily_sign_ins').select('consecutive_days').eq('user_id', user.id).eq('sign_date', yesterday).maybeSingle();
      setConsecutiveDays(yData?.consecutive_days || 0);
    }

    // 每日计数
    const { count: uploadCount } = await supabase.from('coin_transactions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('action', 'upload').gte('created_at', today + 'T00:00:00');
    setTodayUploads(uploadCount || 0);

    const { count: reviewCount } = await supabase.from('coin_transactions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('action', 'review').gte('created_at', today + 'T00:00:00');
    setTodayReviews(reviewCount || 0);

    const { count: ratedCount } = await supabase.from('coin_transactions').select('*', { count: 'exact', head: true }).eq('user_id', user.id).eq('action', 'being_rated').gte('created_at', today + 'T00:00:00');
    setTodayRated(ratedCount || 0);

    // 流水
    const { data: txData } = await supabase.from('coin_transactions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(50);
    setTransactions(txData || []);

    setLoading(false);
  };

  const handleSignIn = async () => {
    if (signedToday || signingIn) return;
    setSigningIn(true);
    setSignMsg('');
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const today = new Date().toISOString().slice(0, 10);
      const newConsecutive = consecutiveDays + 1;
      const bonusMap = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 3, 7: 5 };
      const coinsEarned = bonusMap[Math.min(newConsecutive, 7)] || 1;

      await supabase.from('daily_sign_ins').insert({ user_id: user.id, sign_date: today, consecutive_days: newConsecutive, coins_earned: coinsEarned });
      await supabase.from('coin_transactions').insert({ user_id: user.id, type: 'earn', action: 'sign_in', coins: coinsEarned, description: `签到(连续${newConsecutive}天)` });
      await supabase.rpc('increment_coins', { amount: coinsEarned });

      setCoins(c => c + coinsEarned);
      setSignedToday(true);
      setConsecutiveDays(newConsecutive);
      setSignMsg(`✅ 签到成功！+${coinsEarned} ${COIN_NAME}`);
    } catch (e) {
      setSignMsg('❌ 签到失败: ' + e.message);
    }
    setSigningIn(false);
  };

  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '70vh', color: 'var(--text-secondary)' }}>加载中...</div>;

  return (
    <div style={{ padding: '0 16px 24px', maxWidth: 480, margin: '0 auto' }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: 'var(--primary)', padding: '15px 0' }}>← 返回</button>

      {/* 余额 */}
      <div style={{ background: 'linear-gradient(135deg, #8D6E63, #A1887F)', borderRadius: 16, padding: '20px', marginBottom: 15, textAlign: 'center', color: '#fff', boxShadow: '0 4px 15px rgba(141,110,99,0.3)' }}>
        <div style={{ fontSize: 13, opacity: 0.85, marginBottom: 4 }}>我的{COIN_NAME}</div>
        <div style={{ fontSize: 36, fontWeight: 'bold' }}>{COIN_ICON} {coins}</div>
      </div>

      {/* 签到 */}
      <div style={{ background: 'var(--bg-card)', borderRadius: 16, padding: 20, marginBottom: 15, textAlign: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
        <div style={{ fontSize: 40, marginBottom: 8 }}>📅</div>
        <div style={{ fontSize: 16, fontWeight: 'bold', color: 'var(--text)', marginBottom: 4 }}>每日签到</div>
        <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
          {signedToday ? `✅ 今日已签到 · 连续 ${consecutiveDays} 天` : consecutiveDays > 0 ? `🔥 连续 ${consecutiveDays} 天，今天别断！` : '每天签到领搭豆'}
        </div>
        <button onClick={handleSignIn} disabled={signedToday || signingIn}
          style={{ padding: '10px 32px', borderRadius: 20, fontSize: 15, fontWeight: 'bold', border: 'none', cursor: signedToday ? 'default' : 'pointer', background: signedToday ? '#ccc' : 'linear-gradient(135deg, #8D6E63, #A1887F)', color: signedToday ? '#999' : '#fff' }}>
          {signedToday ? '✅ 已签到' : signingIn ? '⏳...' : '📅 签到 +1'}
        </button>
        {signMsg && <div style={{ marginTop: 8, fontSize: 13, color: signMsg.includes('✅') ? '#2e7d32' : '#c62828' }}>{signMsg}</div>}
      </div>

      {/* 获取规则 */}
      <div style={{ fontSize: 15, fontWeight: 'bold', color: 'var(--text)', marginBottom: 12 }}>{COIN_NAME}获取规则</div>
      {EARN_RULES.map((rule, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 15px', borderRadius: 12, marginBottom: 8, background: 'var(--bg-card)', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
          <div style={{ fontSize: 28 }}>{rule.icon}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>{rule.action}</div>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{rule.desc}{rule.dailyMax && <span style={{ color: '#8D6E63', fontWeight: 'bold' }}>{' · '}每日上限 {rule.dailyMax} 次</span>}</div>
          </div>
          <span style={{ color: '#8D6E63', fontWeight: 'bold', fontSize: 18 }}>{rule.coins}</span>
        </div>
      ))}

      {/* 今日进度 */}
      <div style={{ marginTop: 15, marginBottom: 20, padding: '12px 15px', borderRadius: 12, background: 'var(--bg-card)', fontSize: 13, color: 'var(--text-secondary)', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
        <div style={{ fontWeight: 'bold', color: 'var(--text)', marginBottom: 8 }}>📊 今日进度</div>
        <div>📤 上传：{todayUploads}/3</div>
        <div>⭐ 评分：{todayReviews}/5</div>
        <div>🏆 获评：{todayRated}/10</div>
        <div style={{ marginTop: 6, color: '#8D6E63', fontWeight: 'bold' }}>今日已赚：{Math.min(todayUploads, 3) + Math.min(todayReviews, 5) + Math.min(todayRated, 10) * 2 + (signedToday ? 1 : 0)} {COIN_NAME}</div>
      </div>

      {/* 流水记录 */}
      <div style={{ fontSize: 15, fontWeight: 'bold', color: 'var(--text)', marginBottom: 12 }}>📋 搭豆记录</div>
      {transactions.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'var(--text-secondary)', padding: 30, fontSize: 14 }}>暂无记录</div>
      ) : (
        transactions.map(tx => (
          <div key={tx.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 15px', borderRadius: 12, marginBottom: 6, background: 'var(--bg-card)', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div>
              <div style={{ fontSize: 14, color: 'var(--text)' }}>{tx.description || tx.action}</div>
              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{new Date(tx.created_at).toLocaleString()}</div>
            </div>
            <span style={{ fontSize: 16, fontWeight: 'bold', color: tx.type === 'earn' ? '#5cb85c' : '#d9534f' }}>{tx.type === 'earn' ? '+' : ''}{tx.coins} {COIN_ICON}</span>
          </div>
        ))
      )}
    </div>
  );
}

export default PointsPage;
