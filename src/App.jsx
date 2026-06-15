// src/App.jsx
import React, { useState, useEffect } from 'react'
import { supabase } from './supabaseClient.js'
import Auth from './Auth.jsx'
import Square from './Square.jsx'
import Match from './Match.jsx'
import Practice from './Practice.jsx'
import Ability from './Ability.jsx'
import Profile from './Profile.jsx'
import { ThemeProvider, useTheme } from './ThemeContext.jsx'
import { Toaster } from 'react-hot-toast'
import PCWatcher from './PCWatcher'
import PCChat from './PCChat'

// ============================================================
// BottomNav — 底部导航
// ============================================================
function BottomNav({ tabs, currentTab, onTabChange, unreadMap, icons, footerBg }) {
  const redDotStyle = {
    position: 'absolute', top: 2, right: 2, background: '#d9534f', color: '#fff',
    borderRadius: '50%', width: 18, height: 18, display: 'flex',
    alignItems: 'center', justifyContent: 'center', fontSize: 11,
  }

  return (
    <div style={{
      display: 'flex', borderTop: '1px solid var(--border)',
      background: 'var(--bg-card)',
      backgroundImage: footerBg ? `url(${footerBg})` : undefined,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    }}>
      {tabs.map(tab => {
        const iconValue = icons?.[tab.key] || tab.icon
        const isImageIcon = typeof iconValue === 'string' &&
          (iconValue.startsWith('http') || iconValue.startsWith('data:'))
        const isActive = currentTab === tab.key

        return (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            style={{
              flex: 1, padding: '10px 0', textAlign: 'center',
              background: isActive ? 'var(--tab-active-bg)' : 'transparent',
              color: isActive ? 'var(--primary)' : 'var(--text-secondary)',
              border: 'none', fontSize: 13, fontWeight: 'bold',
              cursor: 'pointer', position: 'relative',
              transition: 'all 0.2s',
            }}
          >
            <div style={{
              width: 28, height: 28, borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 2px',
              background: isActive
                ? 'linear-gradient(135deg, var(--gradient-start), var(--gradient-end))'
                : 'transparent',
            }}>
              {isImageIcon ? (
                <img src={iconValue} alt={tab.label} style={{ width: 22, height: 22, objectFit: 'contain' }} />
              ) : (
                <span style={{ fontSize: 18 }}>{iconValue}</span>
              )}
            </div>
            <span style={{ fontSize: 10 }}>{tab.label}</span>
            {unreadMap?.[tab.key] > 0 && (
              <span style={redDotStyle}>{unreadMap[tab.key] > 99 ? '99+' : unreadMap[tab.key]}</span>
            )}
          </button>
        )
      })}
    </div>
  )
}

// ============================================================
// AppContent — 手机端应用主体
// ============================================================
function AppContent({ user, mainTab, onTabChange, onLogout, unreadMap }) {
  const { themeConfig } = useTheme()
  const icons = themeConfig?.icons || {}
  const images = themeConfig?.images || {}
  const animations = themeConfig?.animations || {}

  const tabs = [
    { key: 'square', icon: '🏠', label: '广场' },
    { key: 'partner', icon: '🤝', label: '搭子' },
    { key: 'practice', icon: '⏱️', label: '练习' },
    { key: 'ability', icon: '📊', label: '能力' },
    { key: 'profile', icon: '👤', label: '我的' },
  ]

  return (
    <div style={{
      maxWidth: 400, margin: '0 auto', fontFamily: 'sans-serif',
      minHeight: '100vh', display: 'flex', flexDirection: 'column',
      background: images.appBg
        ? `url(${images.appBg}) center / cover fixed`
        : 'var(--bg)',
      color: 'var(--text)',
    }}>
      <Toaster position="top-center" />

      <div style={{
        padding: '15px', textAlign: 'center',
        background: images.headerBg
          ? `url(${images.headerBg}) center / cover`
          : 'linear-gradient(135deg, var(--gradient-start), var(--gradient-end))',
        color: '#fff', minHeight: 50,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        position: 'relative', overflow: 'hidden',
      }}>
        <h2 style={{ margin: 0, position: 'relative', zIndex: 1 }}>🪐 半度星球</h2>
      </div>

      <div style={{ flex: 1, padding: '10px' }}>
        {mainTab === 'square' && <Square />}
        {mainTab === 'partner' && <Match />}
        {mainTab === 'practice' && <Practice />}
        {mainTab === 'ability' && <Ability user={user} />}
        {mainTab === 'profile' && (
          <Profile user={user} onLogout={onLogout} onNavigate={onTabChange} />
        )}
      </div>

      <BottomNav
        tabs={tabs}
        currentTab={mainTab}
        onTabChange={onTabChange}
        unreadMap={unreadMap}
        icons={icons}
        footerBg={images.footerBg}
      />

      {animations.footer === 'squirrel' && (
        <div style={{
          position: 'fixed', bottom: 60, left: -50, zIndex: 101,
          fontSize: 30, animation: 'squirrelWalk 8s linear infinite',
        }}>🐿️</div>
      )}
    </div>
  )
}

// ============================================================
// App — 根组件
// ============================================================
function App() {
  // ── PC 端独立窗口路由（Electron 加载的 URL） ──
  const hash = window.location.hash;
  if (hash === '#/pc-watcher') return <PCWatcher />;
  if (hash === '#/pc-chat') return <PCChat />;

  // ── 手机端逻辑 ──
  const [user, setUser] = useState(null)
  const [mainTab, setMainTab] = useState('square')
  const [showDomainSelect, setShowDomainSelect] = useState(false)
  const [checkingDomain, setCheckingDomain] = useState(true)
  const [squareUnread, setSquareUnread] = useState(0)
  const [partnerUnread, setPartnerUnread] = useState(0)

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        syncProfile(session.user)
        checkDomain(session.user.id)
      } else {
        setCheckingDomain(false)
      }
    })
    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      setUser(session?.user ?? null)
      if (session?.user) {
        syncProfile(session.user)
        checkDomain(session.user.id)
      } else {
        setCheckingDomain(false)
      }
    })
    return () => authListener.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!user) return
    const updateOnlineStatus = async () => {
      try {
        await supabase.from('profiles').update({ last_active_at: new Date().toISOString() }).eq('id', user.id)
      } catch (e) {}
    }
    updateOnlineStatus()
    const interval = setInterval(updateOnlineStatus, 60000)
    return () => clearInterval(interval)
  }, [user])

  const checkDomain = async (userId) => {
    try {
      const { data } = await supabase.from('profiles').select('domain').eq('id', userId).single()
      if (!data?.domain) { setShowDomainSelect(true) }
      else { localStorage.setItem('user_domain', data.domain); setShowDomainSelect(false) }
    } catch (err) {
      const localDomain = localStorage.getItem('user_domain')
      setShowDomainSelect(!localDomain)
    }
    setCheckingDomain(false)
  }

  const syncProfile = async (user) => {
    const nickname = localStorage.getItem('user_nickname') || '画师小明'
    await supabase.from('profiles').upsert({
      id: user.id, nickname: nickname,
      domain: localStorage.getItem('user_domain') || '绘画',
      updated_at: new Date().toISOString(),
    })
  }

  const selectDomain = async (domain) => {
    localStorage.setItem('user_domain', domain)
    setShowDomainSelect(false)
    if (user) {
      await supabase.from('profiles').upsert({ id: user.id, domain, updated_at: new Date().toISOString() })
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    setUser(null)
  }

  if (!user) return <Auth onLogin={() => {}} />

  if (checkingDomain) {
    return <div style={{ maxWidth: 400, margin: '40px auto', textAlign: 'center', fontFamily: 'sans-serif', color: '#999' }}><p>加载中...</p></div>
  }

  if (showDomainSelect) {
    return (
      <div style={{ maxWidth: 400, margin: '40px auto', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h2>欢迎加入半度星球</h2>
        <p style={{ color: '#666', marginBottom: 30 }}>你想提升哪项技能？</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button onClick={() => selectDomain('绘画')} style={{ padding: '15px 20px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, cursor: 'pointer' }}>🎨 绘画</button>
          <button disabled style={{ padding: '15px 20px', background: '#e0e0e0', color: '#999', border: 'none', borderRadius: 8, fontSize: 16 }}>💻 编程（即将开放）</button>
          <button disabled style={{ padding: '15px 20px', background: '#e0e0e0', color: '#999', border: 'none', borderRadius: 8, fontSize: 16 }}>🎵 音乐（即将开放）</button>
          <button disabled style={{ padding: '15px 20px', background: '#e0e0e0', color: '#999', border: 'none', borderRadius: 8, fontSize: 16 }}>✍️ 写作（即将开放）</button>
          <button disabled style={{ padding: '15px 20px', background: '#e0e0e0', color: '#999', border: 'none', borderRadius: 8, fontSize: 16 }}>✋ 手工（即将开放）</button>
        </div>
      </div>
    )
  }

  const unreadMap = { square: squareUnread, partner: partnerUnread }

  return (
    <ThemeProvider>
      <AppContent
        user={user}
        mainTab={mainTab}
        onTabChange={setMainTab}
        onLogout={handleLogout}
        unreadMap={unreadMap}
      />
    </ThemeProvider>
  )
}

export default App
