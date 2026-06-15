// src/BubbleStylePage.jsx
import React, { useState, useEffect } from 'react'
import { useTheme } from './ThemeContext'
import { loadDressupItems } from './dressupService'

function BubbleStylePage({ onBack }) {
  const { bubbleStyleId, updateBubbleStyle } = useTheme()
  const [styles, setStyles] = useState([])
  const [selected, setSelected] = useState('default')
  const [saved, setSaved] = useState('default')
  const [saveSuccess, setSaveSuccess] = useState(false)

  useEffect(() => {
    loadDressupItems('bubble').then(items => {
      setStyles(items)
      setSelected(bubbleStyleId)
      setSaved(bubbleStyleId)
    })
  }, [bubbleStyleId])

  const handleSave = () => {
    setSaved(selected)
    updateBubbleStyle(selected)
    setSaveSuccess(true)
    setTimeout(() => setSaveSuccess(false), 1500)
  }

  const handleBack = () => {
    setSelected(saved)
    onBack()
  }

  const getBubbleStyle = (item) => {
    const sv = item?.style_value || {}
    if (item?.image_url) {
      return { backgroundImage: `url(${item.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center', color: '#fff' }
    }
    if (sv.bg) {
      return { background: sv.bg, color: sv.textColor || '#fff' }
    }
    return { background: sv.bgColor || '#fff', color: sv.textColor || '#333' }
  }

  return (
    <div style={{ width: '100%', minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#1a1a2e', color: '#fff', padding: '16px 16px 0', boxSizing: 'border-box', position: 'relative' }}>
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0 16px' }}>
          <button onClick={handleBack} style={{ background: 'none', border: 'none', color: 'var(--primary, #667eea)', fontSize: '15px', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}>← 返回</button>
          <h2 style={{ fontSize: '17px', fontWeight: 600, margin: 0 }}>对话框样式</h2><div style={{ width: 60 }} />
        </div>
        <p style={{ color: '#aaa', fontSize: 13, marginBottom: 20 }}>选择聊天气泡的显示风格</p>

        {/* 实时预览 */}
        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '14px', color: '#aaa', margin: '0 0 12px 0', fontWeight: 500 }}>实时预览</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '16px', borderRadius: 12, background: 'rgba(255,255,255,0.05)' }}>
            {(() => {
              const curItem = styles.find(s => s.item_id === selected) || styles[0]
              const sv = curItem?.style_value || {}
              const bs = getBubbleStyle(curItem)
              const radius = sv.borderRadius || '12px'
              return (
                <>
                  {/* 左侧气泡 */}
                  <div style={{ display: 'flex', justifyContent: 'flex-start' }}>
                    <div style={{
                      maxWidth: '70%', padding: '10px 14px', fontSize: 14, lineHeight: 1.4,
                      borderTopLeftRadius: radius,
                      borderTopRightRadius: radius,
                      borderBottomLeftRadius: '4px',
                      borderBottomRightRadius: radius,
                      ...bs,
                    }}>
                      你好！今天画了什么呀？
                    </div>
                  </div>
                  {/* 右侧气泡 */}
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <div style={{
                      maxWidth: '70%', padding: '10px 14px', fontSize: 14, lineHeight: 1.4,
                      borderTopLeftRadius: radius,
                      borderTopRightRadius: radius,
                      borderBottomLeftRadius: radius,
                      borderBottomRightRadius: '4px',
                      ...bs,
                    }}>
                      刚画完一幅风景画 🌄
                    </div>
                  </div>
                </>
              )
            })()}
          </div>
        </div>

        {/* 选择样式 */}
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '14px', color: '#aaa', margin: '0 0 12px 0', fontWeight: 500 }}>选择样式</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {styles.map(style => {
              const isActive = selected === style.item_id
              const sv = style.style_value || {}
              const bs = getBubbleStyle(style)
              return (
                <div key={style.item_id} onClick={() => setSelected(style.item_id)}
                  style={{ borderRadius: 12, overflow: 'hidden', cursor: 'pointer', border: isActive ? '3px solid var(--primary)' : '1px solid var(--border)' }}>
                  <div style={{ padding: '16px', ...bs }}>
                    <div style={{ fontSize: 14, fontWeight: 'bold' }}>{style.name}</div>
                    <div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>{sv.desc || ''}</div>
                    <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: sv.borderRadius || '12px', background: 'rgba(255,255,255,0.15)', fontSize: 13, display: 'inline-block' }}>
                      聊天气泡示例
                    </div>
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
      </div>

      <div style={{ position: 'sticky', bottom: 0, background: '#1a1a2e', padding: '12px 0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <button onClick={handleSave} style={{ padding: '6px 20px', fontSize: '13px', borderRadius: '8px', border: 'none', minWidth: '80px', background: 'linear-gradient(135deg, var(--gradient-start), var(--gradient-end))', color: '#fff', cursor: 'pointer' }}>保存</button>
        {saveSuccess && <span style={{ fontSize: '12px', color: '#4facfe' }}>✓ 已保存</span>}
      </div>
    </div>
  )
}

export default BubbleStylePage
