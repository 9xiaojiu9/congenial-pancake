import React, { useState, useEffect } from 'react'
import { useTheme } from './ThemeContext'
import { loadDressupItems } from './dressupService'

function ThemePage({ onBack }) {
  const { themeId, updateTheme } = useTheme()
  const [themes, setThemes] = useState([])
  const [selected, setSelected] = useState('default')
  const [saved, setSaved] = useState('default')
  const [saveSuccess, setSaveSuccess] = useState(false)

  useEffect(() => {
    loadDressupItems('theme').then(items => {
      setThemes(items)
      setSelected(themeId)
      setSaved(themeId)
    })
  }, [themeId])

  const handleSave = () => {
    setSaved(selected)
    updateTheme(selected)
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
          <h2 style={{ fontSize: '17px', fontWeight: 600, margin: 0 }}>主题</h2><div style={{ width: 60 }} />
        </div>
        <p style={{ color: '#aaa', fontSize: 13, marginBottom: 20 }}>更改整个应用的颜色风格</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
          {themes.map(theme => {
            const isActive = selected === theme.item_id
            const sv = theme.style_value || {}
            return (
              <div key={theme.item_id} onClick={() => setSelected(theme.item_id)}
                style={{ borderRadius: 12, overflow: 'hidden', cursor: 'pointer', border: isActive ? '3px solid var(--primary)' : '1px solid var(--border)' }}>
                <div style={{ display: 'flex', height: 60 }}>
                  <div style={{ flex: 1, background: sv.bg || '#eee', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: sv.text || '#333' }}>{theme.name}</div>
                  <div style={{ flex: 1, background: sv.primary || '#999' }} />
                  <div style={{ flex: 1, background: sv.card || '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <div style={{ width: 20, height: 20, borderRadius: '50%', background: sv.text || '#333' }} />
                  </div>
                </div>
                <div style={{ padding: '8px 15px', background: 'var(--bg-card)', fontSize: 13, color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between' }}>
                  <div><span style={{ fontWeight: 'bold', color: 'var(--text)' }}>{theme.name}</span><span style={{ marginLeft: 8 }}>{sv.desc || ''}</span></div>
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

export default ThemePage
