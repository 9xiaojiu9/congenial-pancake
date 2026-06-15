// src/AvatarFramePage.jsx
import React, { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { supabase } from './supabaseClient'
import { FRAMES } from './frameData'

const AvatarFramePage = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from || '/dress-up'

  const [selected, setSelected] = useState('none')
  const [isVip, setIsVip] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    loadFrameAndVip()
  }, [])

  const loadFrameAndVip = async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoaded(true); return }

    const { data } = await supabase
      .from('profiles')
      .select('frame_id, is_vip')
      .eq('id', user.id)
      .single()

    if (data) {
      if (data.frame_id) {
        setSelected(data.frame_id)
        localStorage.setItem('user_frame', data.frame_id)
      }
      setIsVip(data.is_vip || false)
    } else {
      const local = localStorage.getItem('user_frame') || 'none'
      setSelected(local)
    }
    setLoaded(true)
  }

  const selectFrame = async (frameId) => {
    setSelected(frameId)
    localStorage.setItem('user_frame', frameId)
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('profiles').update({
        frame_id: frameId,
        updated_at: new Date().toISOString(),
      }).eq('id', user.id)
    }
  }

  const handleSave = () => {
    navigate(from)
  }

  if (!loaded) {
    return (
      <div style={{ padding: 15 }}>
        <p style={{ color: '#999', textAlign: 'center', marginTop: 30 }}>加载中...</p>
      </div>
    )
  }

  return (
    <div style={{ padding: '15px', maxWidth: 480, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 15 }}>
        <button onClick={() => navigate(from)} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', color: 'var(--primary)' }}>
          ← 返回
        </button>
        <h3 style={{ margin: 0 }}>头像框</h3>
      </div>

      <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 20 }}>
        选择一个头像框，展示在你的头像周围
      </p>

      {!isVip && (
        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#fff3e0', fontSize: 13, color: '#e65100', marginBottom: 15, textAlign: 'center' }}>
          👑 会员专属框需要开通会员
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 15 }}>
        {FRAMES.map(frame => {
          const isVipFrame = frame.vipOnly
          const locked = isVipFrame && !isVip
          const canSelect = !locked

          return (
            <div
              key={frame.id}
              onClick={() => { if (canSelect) selectFrame(frame.id) }}
              style={{
                textAlign: 'center', cursor: canSelect ? 'pointer' : 'not-allowed',
                padding: 10, borderRadius: 12, position: 'relative',
                background: selected === frame.id ? '#e8f0fe' : '#fff',
                border: selected === frame.id ? '2px solid var(--primary)' : '1px solid #eee',
                opacity: locked ? 0.6 : 1,
              }}
            >
              {locked && <div style={{ position: 'absolute', top: 4, right: 4, fontSize: 16 }}>🔒</div>}
              {isVipFrame && !locked && <div style={{ position: 'absolute', top: 4, right: 4, fontSize: 14 }}>👑</div>}
              
              <div style={{
                width: 60, height: 60, borderRadius: '50%',
                background: frame.color, margin: '0 auto 8px',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <div style={{
                  width: 44, height: 44, borderRadius: '50%',
                  background: 'var(--primary)', color: 'white',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: 20, fontWeight: 'bold',
                }}>
                  A
                </div>
              </div>
              
              <span style={{ fontSize: 13, color: 'var(--text)' }}>
                {frame.name}
                {isVipFrame && <span style={{ fontSize: 10, color: '#ffb800', display: 'block' }}>会员专属</span>}
              </span>
              
              {selected === frame.id && (
                <span style={{ display: 'block', fontSize: 12, color: '#5cb85c', marginTop: 4 }}>✓ 使用中</span>
              )}
              {locked && (
                <span style={{ display: 'block', fontSize: 11, color: '#e65100', marginTop: 4 }}>开通会员解锁</span>
              )}
            </div>
          )
        })}
      </div>

      {/* 底部保存按钮 */}
      <div style={{ position: 'fixed', bottom: 0, left: 0, right: 0, padding: 16, background: 'var(--bg-card)', borderTop: '1px solid var(--border)' }}>
        <button
          onClick={handleSave}
          style={{
            width: '100%', padding: 14, border: 'none', borderRadius: 12,
            fontSize: 16, fontWeight: 600, cursor: 'pointer',
            background: 'linear-gradient(135deg, var(--gradient-start), var(--gradient-end))',
            color: '#FFFFFF',
          }}
        >
          保存并返回
        </button>
      </div>
    </div>
  )
}

export default AvatarFramePage
