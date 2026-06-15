// src/DressUpPage.jsx
import React from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTheme } from './ThemeContext'
import { cardStyles, homepageStyles, themes } from './stylePresets'

const DressUpPage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const { themeId, cardStyle, homepageStyle, loaded } = useTheme()
  const from = location.state?.from || '/profile'

  const currentCardStyle = cardStyles[cardStyle] || cardStyles.blue
  const currentHomepageStyle = homepageStyles[homepageStyle] || homepageStyles.blue
  const currentTheme = themes[themeId] || themes.default

  const menuItems = [
    { id: 'avatar-frame',   label: '头像框',  icon: '🖼️', current: '无',             path: '/avatar-frame' },
    { id: 'card-style',     label: '资料卡',   icon: '🪪', current: currentCardStyle.name,     path: '/card-style' },
    { id: 'homepage-style', label: '个人主页', icon: '🏠', current: currentHomepageStyle.name, path: '/homepage-style' },
    { id: 'theme',          label: '主题',     icon: '🎨', current: currentTheme.name,         path: '/theme' },
    { id: 'chat-bubble',    label: '对话框',   icon: '💬', current: '即将上线',        path: null, disabled: true },
  ]

  const handleNav = (item) => {
    if (item.disabled || !item.path) return
    navigate(item.path, { state: { from: '/dress-up' } })
  }

  if (!loaded) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: 'var(--text-secondary)' }}>
        加载中...
      </div>
    )
  }

  return (
    <div style={{ padding: '0 16px 40px', maxWidth: 480, margin: '0 auto' }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '16px 0', borderBottom: '1px solid var(--border)',
      }}>
        <button
          style={{ background: 'none', border: 'none', fontSize: 16, color: 'var(--primary)', cursor: 'pointer', padding: 0 }}
          onClick={() => navigate(from)}
        >
          ← 返回
        </button>
        <h2 style={{ margin: 0, fontSize: 18, color: 'var(--text)' }}>装扮</h2>
        <div style={{ width: 60 }}></div>
      </div>

      <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14, margin: '16px 0 24px' }}>
        自定义你的应用外观
      </p>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
        {menuItems.map(item => (
          <div
            key={item.id}
            onClick={() => handleNav(item)}
            style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              padding: '24px 12px 16px', borderRadius: 16,
              background: 'var(--bg-card)', cursor: item.disabled ? 'not-allowed' : 'pointer',
              opacity: item.disabled ? 0.5 : 1,
              boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
            }}
          >
            <div style={{
              width: 48, height: 48, borderRadius: '50%',
              background: 'var(--bg)', display: 'flex',
              alignItems: 'center', justifyContent: 'center',
              fontSize: 24, marginBottom: 8,
            }}>
              {item.icon}
            </div>
            <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>
              {item.label}
            </span>
            <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
              {item.current}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default DressUpPage
