import React, { useState, useEffect } from 'react'
import { useTheme } from './ThemeContext'
import { loadDressupItems } from './dressupService'

function HomepageStylePage({ onBack }) {
  const { homepageStyleId, updateHomepageStyle } = useTheme()
  const [styles, setStyles] = useState([])
  const [selected, setSelected] = useState('blue')
  const [saved, setSaved] = useState('blue')
  const [saveSuccess, setSaveSuccess] = useState(false)

  useEffect(() => {
    loadDressupItems('homepage').then(items => {
      setStyles(items)
      setSelected(homepageStyleId)
      setSaved(homepageStyleId)
    })
  }, [homepageStyleId])

  const handleSave = () => {
    setSaved(selected)
    updateHomepageStyle(selected)
    setSaveSuccess(true)
    setTimeout(() => setSaveSuccess(false), 1500)
  }

  const handleBack = () => {
    setSelected(saved)
    onBack()
  }

  return (
    <div style={{ width: '100%', minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#1a1a2e', color: '#fff', padding: '16px 16px 0', boxSizing: 'border-box', position: 'relative' }}>
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0 16px' }}>
          <button onClick={handleBack} style={{ background: 'none', border: 'none', color: 'var(--primary, #667eea)', fontSize: '15px', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}>← 返回</button>
          <h2 style={{ fontSize: '17px', fontWeight: 600, margin: 0 }}>个人主页样式</h2><div style={{ width: 60 }} />
        </div>
        <p style={{ color: '#aaa', fontSize: 13, marginBottom: 20 }}>选择个人主页的头部背景风格</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
          {styles.map(style => {
            const isActive = selected === style.item_id
            const sv = style.style_value || {}
            const bgStyle = style.image_url
              ? { backgroundImage: `url(${style.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : { background: sv.bg || '#333' }
            return (
              <div key={style.item_id} onClick={() => setSelected(style.item_id)}
                style={{ borderRadius: 12, overflow: 'hidden', cursor: 'pointer', border: isActive ? '3px solid var(--primary)' : '1px solid var(--border)' }}>
                <div style={{ padding: '30px 15px', color: 'white', textAlign: 'center', ...bgStyle }}>
                  <div style={{ fontSize: 18, fontWeight: 'bold' }}>{style.name}</div>
                  <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{sv.desc || ''}</div>
                </div>
                <div style={{ padding: '8px 15px', background: 'var(--bg-card)', fontSize: 13, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{style.name}</span>
                  {isActive && <span style={{ color: 'var(--primary)' }}>✓ 使用中</span>}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <div style={{ position: 'sticky', bottom: 0, background: '#1a1a2e', padding: '12px 0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <button onClick={handleSave} style={{ padding: '6px 20px', fontSize: '13px', borderRadius: '8px', border: 'none', minWidth: '80px', background: 'linear-gradient(135deg, var(--gradient-start), var(--gradient-end))', color: '#fff', cursor: 'pointer' }}>保存</button>
        {saveSuccess && <span style={{ fontSize: '12px', color: '#4facfe' }}>✓ 已保存</span>}
      </div>
    </div>
  )
}

export default HomepageStylePage
