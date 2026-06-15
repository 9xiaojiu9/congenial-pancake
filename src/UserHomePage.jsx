import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient.js';
import Avatar from './Avatar.jsx';
import { useTheme } from './ThemeContext.jsx';
import { loadDressupItems } from './dressupService.js';
import BadgeIcon from './BadgeIcon.jsx';
import { getActiveDisplayedBadges } from './badgeService.js';

const DIMENSION_NAMES = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];
const ABILITY_FIELDS = ['ability_perspective', 'ability_structure', 'ability_proportion', 'ability_light', 'ability_color', 'ability_composition', 'ability_completeness'];

function UserHomePage({ userId, currentUserId, onBack, onStartChat }) {
  const [profile, setProfile] = useState(null);
  const [artworks, setArtworks] = useState([]);
  const [abilities, setAbilities] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isPartner, setIsPartner] = useState(false);
  const [onlineStatus, setOnlineStatus] = useState(false);
  const [isVip, setIsVip] = useState(false);
  const [showAllWorks, setShowAllWorks] = useState(false);
  const [myBadges, setMyBadges] = useState([]);

  // 被查看用户的装扮设置
  const [viewedCardItem, setViewedCardItem] = useState(null);
  const [viewedHomepageItem, setViewedHomepageItem] = useState(null);
  const [viewedFrameId, setViewedFrameId] = useState('none');

  const [zoomImage, setZoomImage] = useState(null);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const lastDistance = useRef(null);
  const lastPos = useRef(null);

  const { currentHomepageStyle, cardStyle } = useTheme();

  useEffect(() => {
    if (userId) loadUserData();
  }, [userId]);

  const loadUserData = async () => {
    setLoading(true);

    // 加载勋章
    if (userId) {
      getActiveDisplayedBadges(userId).then(setMyBadges).catch(() => {});
    }

    const { data: profileData } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();
    setProfile(profileData);
    setIsVip(profileData?.is_vip || false);
    setViewedFrameId(profileData?.frame_id || 'none');

    // ✅ 加载被查看用户的装扮设置
    const isSelf = currentUserId && userId === currentUserId;
    if (isSelf) {
      // 看自己 → 用当前用户已保存的设置
      const cardItems = await loadDressupItems('card');
      const hpItems = await loadDressupItems('homepage');
      setViewedCardItem(cardItems.find(i => i.item_id === cardStyle) || cardItems[0]);
      setViewedHomepageItem(hpItems.find(i => i.item_id === currentHomepageStyle?.item_id) || hpItems[0] || {});
    } else {
      // 看别人 → 用对方的设置
      const viewedCardId = profileData?.card_style || 'blue';
      const viewedHpId = profileData?.homepage_style || 'blue';
      const cardItems = await loadDressupItems('card');
      const hpItems = await loadDressupItems('homepage');
      setViewedCardItem(cardItems.find(i => i.item_id === viewedCardId) || cardItems[0]);
      setViewedHomepageItem(hpItems.find(i => i.item_id === viewedHpId) || hpItems[0] || {});
    }

    if (profileData?.last_active_at) {
      const diff = Date.now() - new Date(profileData.last_active_at).getTime();
      setOnlineStatus(diff < 2 * 60 * 1000);
    }

    const abilityData = {};
    let hasAbility = false;
    ABILITY_FIELDS.forEach((field, i) => {
      const val = profileData?.[field];
      if (val !== null && val !== undefined) {
        abilityData[DIMENSION_NAMES[i]] = Math.round(val);
        hasAbility = true;
      }
    });
    if (hasAbility) setAbilities(abilityData);

    const { data: artworksData } = await supabase
      .from('artworks')
      .select('id, image_url, thumb_url, thumb_base64, image_base64, upload_time, ai_status')
      .eq('user_id', userId)
      .eq('status', 'settled')
      .order('upload_time', { ascending: false })
      .limit(50);
    setArtworks(artworksData || []);

    if (currentUserId && userId !== currentUserId) {
      const { data: partnerData } = await supabase
        .from('partners')
        .select('id')
        .or(`and(user_id.eq.${currentUserId},partner_id.eq.${userId}),and(user_id.eq.${userId},partner_id.eq.${currentUserId})`)
        .eq('status', 'accepted')
        .maybeSingle();
      setIsPartner(!!partnerData);
    }

    setLoading(false);
  };

  const getImageSrc = (aw, type) => {
    if (type === 'full') {
      if (aw.image_url) return aw.image_url;
      if (aw.image_base64) {
        return aw.image_base64.startsWith('data:') ? aw.image_base64 : `data:image/jpeg;base64,${aw.image_base64}`;
      }
      return null;
    }
    if (aw.thumb_url) return aw.thumb_url;
    if (aw.thumb_base64) {
      return aw.thumb_base64.startsWith('data:') ? aw.thumb_base64 : `data:image/jpeg;base64,${aw.thumb_base64}`;
    }
    if (aw.image_url) return aw.image_url;
    if (aw.image_base64) {
      return aw.image_base64.startsWith('data:') ? aw.image_base64 : `data:image/jpeg;base64,${aw.image_base64}`;
    }
    return null;
  };

  const openZoom = (aw) => {
    const src = getImageSrc(aw, 'full');
    if (src) { setZoomImage(src); setScale(1); setPosition({ x: 0, y: 0 }); }
  };
  const closeZoom = () => { setZoomImage(null); setScale(1); setPosition({ x: 0, y: 0 }); };
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) { const dx = e.touches[0].clientX - e.touches[1].clientX, dy = e.touches[0].clientY - e.touches[1].clientY; lastDistance.current = Math.hypot(dx, dy); }
    else if (e.touches.length === 1) lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchMove = (e) => {
    if (e.touches.length === 2) { e.preventDefault(); const dx = e.touches[0].clientX - e.touches[1].clientX, dy = e.touches[0].clientY - e.touches[1].clientY, d = Math.hypot(dx, dy); if (lastDistance.current) setScale(Math.min(Math.max(scale * (d / lastDistance.current), 0.5), 5)); lastDistance.current = d; }
    else if (e.touches.length === 1 && scale > 1 && lastPos.current) { const dx = e.touches[0].clientX - lastPos.current.x, dy = e.touches[0].clientY - lastPos.current.y; setPosition(p => ({ x: p.x + dx, y: p.y + dy })); lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }
  };
  const handleTouchEnd = () => { lastDistance.current = null; lastPos.current = null; };

  if (loading) {
    return (
      <div style={{ padding: 15, textAlign: 'center' }}>
        <p style={{ color: 'var(--text-secondary)' }}>加载中...</p>
      </div>
    );
  }

  const p = profile || {};
  const displayName = p.nickname || userId?.slice(0, 8) || '未知用户';
  const tags = Array.isArray(p.tags) ? p.tags : [];
  const displayArtworks = artworks.slice(0, 3);

  if (zoomImage) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        onClick={closeZoom} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
        <img src={zoomImage} alt="作品全屏"
          style={{ maxWidth: '100%', maxHeight: '100%', transform: `scale(${scale}) translate(${position.x / scale}px, ${position.y / scale}px)`, transition: 'transform 0.1s ease', objectFit: 'contain' }}
          onClick={e => e.stopPropagation()} />
        <div style={{ position: 'absolute', top: 20, right: 20, color: 'white', fontSize: 28, cursor: 'pointer', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} onClick={closeZoom}>✕</div>
        <div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center' }}>双指缩放 · 点击关闭</div>
      </div>
    );
  }

  if (showAllWorks) {
    return (
      <div style={{ padding: '10px' }}>
        <button onClick={() => setShowAllWorks(false)} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: 'var(--primary)' }}>← 返回个人主页</button>
        <h4>全部作品</h4>
        {artworks.length === 0 ? (
          <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: 20 }}>暂无作品</p>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
            {artworks.map(aw => (
              <div key={aw.id} onClick={() => openZoom(aw)} style={{ borderRadius: 8, overflow: 'hidden', cursor: 'pointer', background: '#f5f5f5', position: 'relative' }}>
                <img src={getImageSrc(aw, 'thumb')} alt="作品" style={{ width: '100%', display: 'block' }} loading="lazy" />
                {aw.ai_status === 'confirmed' && (
                  <span style={{ position: 'absolute', top: 4, right: 4, background: '#c62828', color: 'white', padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 'bold' }}>⛔ AI</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ✅ 使用被查看用户的装扮
  const headerBg = viewedCardItem?.image_url
    ? `url(${viewedCardItem.image_url})`
    : (viewedCardItem?.style_value?.headerBg || 'linear-gradient(135deg, #4A90D9, #357ABD)');

  const pageBg = viewedHomepageItem?.style_value?.bg || 'linear-gradient(135deg, #4A90D9, #357ABD)';

  return (
    <div style={{
      padding: '10px',
      background: pageBg,
      minHeight: '100vh',
    }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: 'var(--primary)' }}>← 返回</button>

      {/* 头部卡片——使用被查看用户的资料卡样式 */}
      <div style={{
        background: headerBg,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        borderRadius: 16, padding: '25px 20px', marginBottom: 15,
        color: 'white', textAlign: 'center',
      }}>
        <div style={{ position: 'relative', display: 'inline-block' }}>
          <Avatar userId={userId} size={80} profile={{ ...profile, frame_id: viewedFrameId }} />
          <div style={{
            width: 16, height: 16, borderRadius: '50%',
            background: onlineStatus ? '#4caf50' : '#bdbdbd',
            border: '3px solid white',
            position: 'absolute', bottom: 2, right: 2,
          }} />
        </div>

        {/* 勋章 */}
        {myBadges.length > 0 && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 4, marginTop: 10 }}>
            {myBadges.map(b => <BadgeIcon key={b.id} badge={b} size="large" />)}
          </div>
        )}

        <h3 style={{ marginTop: 8, marginBottom: 4 }}>{displayName}</h3>
        <div style={{ fontSize: 12, opacity: 0.8 }}>ID: {userId?.slice(0, 8)}...</div>
        {isVip && (
          <span style={{
            display: 'inline-block', marginTop: 6,
            background: 'linear-gradient(135deg, #ffd700, #ffb800)',
            color: '#8b5e00', fontSize: 11, fontWeight: 'bold',
            padding: '2px 10px', borderRadius: 8,
          }}>👑 大会员</span>
        )}
      </div>

      {p.bio && (
        <div style={{ padding: '12px 15px', background: 'var(--card)', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>简介</div>
          <div style={{ fontSize: 14, color: 'var(--text)' }}>{p.bio}</div>
        </div>
      )}

      {tags.length > 0 && (
        <div style={{ padding: '12px 15px', background: 'var(--card)', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>创作标签</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {tags.map((t, i) => (
              <span key={i} style={{ padding: '4px 12px', background: '#f0f8ff', borderRadius: 12, fontSize: 13, color: 'var(--primary)' }}>{t}</span>
            ))}
          </div>
        </div>
      )}

      {abilities && (
        <div style={{ padding: '12px 15px', background: 'var(--card)', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>七维能力</div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {DIMENSION_NAMES.map(d => (
              <span key={d} style={{
                padding: '4px 10px', borderRadius: 8, fontSize: 13,
                background: abilities[d] >= 70 ? '#e8f5e9' : abilities[d] >= 40 ? '#fff8e1' : '#ffebee',
                color: abilities[d] >= 70 ? '#2e7d32' : abilities[d] >= 40 ? '#e65100' : '#c62828',
                fontWeight: 'bold',
              }}>
                {d}: {abilities[d]}
              </span>
            ))}
          </div>
        </div>
      )}

      {isPartner && onStartChat && (
        <button onClick={onStartChat} style={{
          width: '100%', padding: 12, marginBottom: 15,
          background: 'var(--primary)', color: 'white', border: 'none', borderRadius: 8,
          fontSize: 15, fontWeight: 'bold', cursor: 'pointer',
        }}>
          💬 发消息
        </button>
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <h4 style={{ margin: 0 }}>作品集</h4>
        <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{artworks.length} 张作品</span>
      </div>

      {artworks.length === 0 ? (
        <p style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: 20 }}>暂无作品</p>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginBottom: 8 }}>
            {displayArtworks.map(aw => (
              <div key={aw.id} onClick={() => openZoom(aw)} style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', aspectRatio: '1/1', cursor: 'pointer' }}>
                <img src={getImageSrc(aw, 'thumb')} alt="作品" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
                {aw.ai_status === 'confirmed' && (
                  <span style={{ position: 'absolute', top: 2, right: 2, background: '#c62828', color: 'white', padding: '1px 4px', borderRadius: 3, fontSize: 8, fontWeight: 'bold' }}>⛔ AI</span>
                )}
              </div>
            ))}
          </div>

          <div onClick={() => setShowAllWorks(true)} style={{
            background: 'var(--card)', borderRadius: 12, padding: '14px 16px',
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)', cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            marginBottom: 10, border: '1px solid var(--border)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 20 }}>🖼️</span>
              <div>
                <div style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text)' }}>查看全部作品</div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>共 {artworks.length} 张</div>
              </div>
            </div>
            <span style={{ color: '#ccc', fontSize: 18 }}>›</span>
          </div>
        </>
      )}
    </div>
  );
}

export default UserHomePage;
