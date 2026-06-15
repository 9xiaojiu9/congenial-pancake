// src/BadgeManage.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { getUserBadgesWithStatus, toggleBadgeDisplay, syncBadges } from './badgeService';

function BadgeManage({ onBack }) {
  const [badges, setBadges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState(null);
  const [selectedBadge, setSelectedBadge] = useState(null);

  useEffect(() => {
    init();
  }, []);

  const init = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    setUserId(user.id);
    await syncBadges(user.id);
    const data = await getUserBadgesWithStatus(user.id);
    setBadges(data);
    if (data.length > 0) setSelectedBadge(data[0]);
    setLoading(false);
  };

  const handleToggle = async (badge) => {
    if (!badge.owned || !badge.isActive) return;
    await toggleBadgeDisplay(userId, badge.id, badge.is_displayed);
    const data = await getUserBadgesWithStatus(userId);
    setBadges(data);
    const updated = data.find(b => b.id === badge.id);
    if (updated) setSelectedBadge(updated);
  };

  if (loading) return <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>加载中...</div>;

  const activeCount = badges.filter(b => b.isActive && b.owned).length;
  const ownedCount = badges.filter(b => b.owned).length;

  const condLabel = (badge) => {
    if (badge.condition_type === 'vip') return '开通会员自动获得';
    return `七维能力均分 ≥ ${badge.condition_value}`;
  };

  return (
    <div style={{ padding: '0 16px 30px', maxWidth: 480, margin: '0 auto' }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: 'var(--primary)', padding: '15px 0' }}>
        ← 返回
      </button>

      {/* 标题 */}
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h2 style={{ margin: '0 0 4px', fontSize: 22 }}>🏅 我的勋章馆</h2>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', margin: 0 }}>
          已点亮 {activeCount}/{badges.length}
        </p>
      </div>

      {/* 勋章分类标签 */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
        {[
          { key: 'all', label: `全部 (${activeCount}/${badges.length})` },
          { key: 'vip', label: `会员 (${badges.filter(b => b.condition_type === 'vip' && b.isActive).length}/${badges.filter(b => b.condition_type === 'vip').length})` },
          { key: 'ability', label: `能力 (${badges.filter(b => b.condition_type === 'ability_avg' && b.isActive).length}/${badges.filter(b => b.condition_type === 'ability_avg').length})` },
        ].map(tab => (
          <button key={tab.key}
            style={{
              padding: '6px 14px', borderRadius: 16, fontSize: 12, border: '1px solid var(--border)',
              background: 'var(--bg-card)', color: 'var(--text-secondary)', cursor: 'pointer',
              fontWeight: 'normal',
            }}>
            {tab.label}
          </button>
        ))}
      </div>

      {/* 大勋章展示区 */}
      {selectedBadge && (
        <div style={{
          background: 'var(--bg-card)', borderRadius: 20, padding: '30px 20px',
          marginBottom: 20, textAlign: 'center',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
          border: selectedBadge.isActive ? '2px solid #ffd700' : '2px solid var(--border)',
        }}>
          {/* 大图 */}
          <div style={{
            width: 120, height: 120, margin: '0 auto 16px',
            borderRadius: 24,
            background: selectedBadge.isActive
              ? 'linear-gradient(135deg, #fff9e6, #fff3cc)'
              : '#f5f5f5',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            boxShadow: selectedBadge.isActive
              ? '0 8px 30px rgba(255, 215, 0, 0.3)'
              : '0 4px 12px rgba(0,0,0,0.05)',
          }}>
            <img
              src={selectedBadge.image_url}
              alt={selectedBadge.name}
              style={{
                width: 96, height: 96, objectFit: 'contain',
                filter: selectedBadge.isActive ? 'none' : 'grayscale(100%) opacity(0.35)',
              }}
            />
          </div>

          {/* 名称 + 状态 */}
          <div style={{ fontSize: 20, fontWeight: 'bold', color: 'var(--text)', marginBottom: 4 }}>
            {selectedBadge.name}
          </div>
          <div style={{
            display: 'inline-block', padding: '4px 16px', borderRadius: 12, fontSize: 13, fontWeight: 'bold', marginBottom: 12,
            background: selectedBadge.isActive ? '#e8f5e9' : '#ffebee',
            color: selectedBadge.isActive ? '#2e7d32' : '#c62828',
          }}>
            {selectedBadge.isActive ? '● 已点亮' : '○ 未点亮'}
          </div>

          {/* 条件描述 */}
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>
            {condLabel(selectedBadge)}
          </div>

          {/* 解锁日期 */}
          {selectedBadge.owned && (
            <div style={{ fontSize: 12, color: '#bbb', marginBottom: 16 }}>
              {new Date(selectedBadge.earned_at || Date.now()).toLocaleDateString()} 解锁
            </div>
          )}

          {/* 展示切换按钮 */}
          {selectedBadge.owned && selectedBadge.isActive ? (
            <button onClick={() => handleToggle(selectedBadge)}
              style={{
                padding: '10px 32px', borderRadius: 20, fontSize: 14, fontWeight: 'bold',
                border: 'none', cursor: 'pointer',
                background: selectedBadge.is_displayed
                  ? 'linear-gradient(135deg, #ff9800, #ffb74d)'
                  : 'linear-gradient(135deg, #4a90d9, #67b8f7)',
                color: '#fff',
              }}>
              {selectedBadge.is_displayed ? '隐藏勋章' : '展示勋章'}
            </button>
          ) : !selectedBadge.owned ? (
            <div style={{ fontSize: 13, color: '#bbb' }}>尚未解锁</div>
          ) : (
            <div style={{ fontSize: 13, color: '#f0ad4e' }}>条件不满足，已熄灭</div>
          )}
        </div>
      )}

      {/* 勋章列表 */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
        {badges.map(badge => (
          <div key={badge.id} onClick={() => setSelectedBadge(badge)}
            style={{
              background: 'var(--bg-card)', borderRadius: 14, padding: '16px 10px',
              textAlign: 'center', cursor: 'pointer',
              boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
              border: selectedBadge?.id === badge.id ? '2px solid var(--primary)' : '2px solid transparent',
              opacity: badge.isActive ? 1 : 0.55,
              transition: 'all 0.2s',
            }}>
            <img
              src={badge.image_url}
              alt={badge.name}
              style={{
                width: 56, height: 56, objectFit: 'contain', marginBottom: 8,
                filter: badge.isActive ? 'none' : 'grayscale(100%) opacity(0.4)',
              }}
            />
            <div style={{ fontSize: 13, fontWeight: 'bold', color: 'var(--text)', marginBottom: 2 }}>
              {badge.name}
            </div>
            <div style={{ fontSize: 11, color: badge.isActive ? '#5cb85c' : '#bbb' }}>
              {badge.isActive ? '● 点亮' : '○ 熄灭'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default BadgeManage;
