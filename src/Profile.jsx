// src/Profile.jsx
import React, { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { useTheme } from './ThemeContext'
import { cardStyles } from './stylePresets'
import Avatar from './Avatar.jsx'
import Settings from './Settings.jsx'
import VipPage from './VipPage.jsx'
import PointsPage from './PointsPage.jsx'
import ShopPage from './ShopPage.jsx'
import ProfileSettings from './ProfileSettings.jsx'
import FavoriteList from './FavoriteList.jsx'
import AvatarFrame from './AvatarFrame.jsx'
import HomepageStylePage from './HomepageStylePage.jsx'
import ThemePage from './ThemePage.jsx'
import CardStylePage from './CardStylePage.jsx'
import BubbleStylePage from './BubbleStylePage.jsx'
import UserHomePage from './UserHomePage.jsx'
import BadgeIcon from './BadgeIcon.jsx'
import BadgeManage from './BadgeManage.jsx'
import { getActiveDisplayedBadges, syncBadges } from './badgeService.js'

const COIN_ICON = (
  <img
    src="/golden-bean.png"
    alt="搭豆"
    style={{ width: 24, height: 24, verticalAlign: 'middle', display: 'inline-block' }}
  />
);

const Profile = ({ user, onLogout, onNavigate }) => {
  const { cardStyle } = useTheme()
  const [profile, setProfile] = useState(null)
  const [coins, setCoins] = useState(0)
  const [myBadges, setMyBadges] = useState([])
  const [loading, setLoading] = useState(true)
  const [subPage, setSubPage] = useState(null)
  const [dressUpSubPage, setDressUpSubPage] = useState(null)
  const [userId, setUserId] = useState(null)

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) setUserId(user.id)
      fetchProfile()
    }
    fetchUser()
  }, [])

  const fetchProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { setLoading(false); return }
      const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single()
      setProfile(data || {})
      setCoins(data?.coins || 0)

      // 加载勋章
      await syncBadges(user.id)
      const b = await getActiveDisplayedBadges(user.id)
      setMyBadges(b)
    } catch (e) { console.error('获取用户信息失败', e.message) }
    finally { setLoading(false) }
  }

  const handleLogoutClick = async () => {
    if (window.confirm('确定退出登录吗？')) {
      if (onLogout) onLogout()
      else { await supabase.auth.signOut() }
    }
  }

  const goBack = () => {
    setSubPage(null);
    fetchProfile();
  };
  const goBackToDressUp = () => {
    setDressUpSubPage(null);
    fetchProfile();
  };

  if (subPage === 'settings') return <Settings onBack={goBack} onLogout={handleLogoutClick} />
  if (subPage === 'vip') return <VipPage onBack={goBack} />
  if (subPage === 'points') return <PointsPage onBack={goBack} />
  if (subPage === 'shop') return <ShopPage onBack={goBack} />
  if (subPage === 'profile-edit') return <ProfileSettings onBack={goBack} />
  if (subPage === 'favorites') return <FavoriteList user={user} onBack={goBack} />
  if (subPage === 'badges') return <BadgeManage onBack={goBack} />

  if (subPage === 'homepage') {
    return <UserHomePage userId={userId} currentUserId={userId} onBack={goBack} />
  }

  if (dressUpSubPage === 'avatar-frame') return <AvatarFrame user={user} onBack={goBackToDressUp} />
  if (dressUpSubPage === 'card-style') return <CardStylePage onBack={goBackToDressUp} />
  if (dressUpSubPage === 'homepage-style') return <HomepageStylePage onBack={goBackToDressUp} />
  if (dressUpSubPage === 'theme') return <ThemePage onBack={goBackToDressUp} />
  if (dressUpSubPage === 'bubble') return <BubbleStylePage onBack={goBackToDressUp} />

  if (subPage === 'dress-up') {
    return (
      <div style={{ padding: '0 16px 40px', maxWidth: 480, margin: '0 auto' }}>
        <button onClick={goBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15, color: 'var(--primary)', padding: '15px 0' }}>
          ← 返回
        </button>
        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14, margin: '0 0 20px' }}>自定义你的应用外观</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {[
            { icon: '🖼️', label: '头像框', page: 'avatar-frame' },
            { icon: '🃏', label: '资料卡', page: 'card-style' },
            { icon: '🏠', label: '个人主页', page: 'homepage-style' },
            { icon: '🎨', label: '主题', page: 'theme' },
            { icon: '💬', label: '对话框', page: 'bubble' },
          ].map(item => (
            <div key={item.label} onClick={() => { if (item.page) setDressUpSubPage(item.page) }}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                padding: '24px 12px 16px', borderRadius: 16,
                background: 'var(--bg-card)', cursor: 'pointer',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              }}>
              <div style={{
                width: 48, height: 48, borderRadius: '50%', background: 'var(--bg)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 24, marginBottom: 8,
              }}>{item.icon}</div>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)' }}>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }

  const isVip = profile?.is_vip && new Date(profile?.vip_expires_at) > new Date()
  if (loading) return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '80vh', color: '#999' }}>加载中...</div>

  const cardStyleData = cardStyles[cardStyle] || cardStyles.blue

  return (
    <div style={{ padding: '0 0 20px' }}>
      <div style={{
        background: cardStyleData.headerBg, borderRadius: 16, padding: 20, marginBottom: 12,
        display: 'flex', alignItems: 'center', gap: 16, boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
      }}>
        <div onClick={() => setSubPage('avatar-frame')} style={{ cursor: 'pointer', flexShrink: 0 }}>
          <Avatar userId={user?.id} size={64} profile={profile} frameId={profile?.frame_id} />
        </div>
        <div style={{ flex: 1, color: '#fff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span style={{ fontSize: 18, fontWeight: 'bold' }}>{profile?.nickname || '测试'}</span>
            {isVip && <span style={{ fontSize: 10, padding: '2px 8px', borderRadius: 8, background: 'rgba(255,255,255,0.2)', fontWeight: 600 }}>大会员</span>}
          </div>
          <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 4 }}>ID: {(profile?.id || '').slice(0, 8)}...</div>
          <span style={{ fontSize: 12, padding: '2px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.15)' }}>当前领域：{profile?.field || '绘画'}</span>
        </div>
      </div>

      {/* 勋章行 + 搭豆 */}
      <div style={{ textAlign: 'center', padding: '4px 0 12px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
          {myBadges.map(b => (
            <BadgeIcon key={b.id} badge={b} size="large" />
          ))}
          <span style={{ fontSize: 22, fontWeight: 'bold', color: '#8D6E63', marginLeft: 4 }}>
            {COIN_ICON} {coins}
          </span>
        </div>
      </div>

      <div style={{
        background: 'var(--bg)', borderRadius: 16, padding: 16, marginBottom: 12,
      }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {[
            { icon: '📋', label: '资料', page: 'profile-edit' },
            { icon: '🏠', label: '个人主页', page: 'homepage' },
            { icon: '❤️', label: '收藏', page: 'favorites' },
            { icon: '🎨', label: '装扮', page: 'dress-up' },
            { icon: COIN_ICON, label: '搭豆', page: 'points' },
            { icon: '🛒', label: '商城', page: 'shop' },
            { icon: '👑', label: '会员', page: 'vip' },
            { icon: '🏅', label: '勋章', page: 'badges' },
            { icon: '⚙️', label: '设置', page: 'settings' },
          ].map((item, index) => (
            <button key={item.label} onClick={() => setSubPage(item.page)}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8,
                padding: '16px', border: 'none', borderRadius: 14, cursor: 'pointer',
                background: 'var(--bg-card)', fontSize: 13, color: 'var(--text)',
                boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
                aspectRatio: '1',
              }}>
              <div style={{
                width: 44, height: 44, borderRadius: 12,
                background: 'linear-gradient(135deg, var(--gradient-start), var(--gradient-end))',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 22,
              }}>
                {item.icon}
              </div>
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <button onClick={handleLogoutClick}
        style={{
          width: '100%', padding: 12, borderRadius: 12, cursor: 'pointer',
          background: 'none', border: '1px solid #FF4444', color: '#FF4444',
          fontSize: 14, fontWeight: 600,
        }}>
        退出登录
      </button>
    </div>
  )
}

export default Profile
