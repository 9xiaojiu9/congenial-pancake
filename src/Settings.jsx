// src/Settings.jsx
import React, { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

function Settings({ onBack, onLogout }) {
  const [page, setPage] = useState('main')
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)

  const [oldPassword, setOldPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [changingPassword, setChangingPassword] = useState(false)

  const [notifyPractice, setNotifyPractice] = useState(true)
  const [notifyInteract, setNotifyInteract] = useState(true)
  const [notifyReview, setNotifyReview] = useState(true)

  const [privacyOnline, setPrivacyOnline] = useState(true)
  const [privacyWorks, setPrivacyWorks] = useState(true)

  useEffect(() => { loadSettings() }, [])

  const loadSettings = async () => {
    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { setLoading(false); return }
    const { data } = await supabase.from('profiles').select('notify_practice, notify_interact, notify_review, privacy_online, privacy_works').eq('id', user.id).single()
    if (data) {
      setNotifyPractice(data.notify_practice !== false)
      setNotifyInteract(data.notify_interact !== false)
      setNotifyReview(data.notify_review !== false)
      setPrivacyOnline(data.privacy_online !== false)
      setPrivacyWorks(data.privacy_works !== false)
    }
    setLoading(false)
  }

  const handleChangePassword = async () => {
    if (!oldPassword.trim()) { setMessage('请输入旧密码'); return }
    if (!newPassword.trim() || newPassword.length < 6) { setMessage('新密码至少6位'); return }
    if (newPassword !== confirmPassword) { setMessage('两次密码输入不一致'); return }
    setChangingPassword(true); setMessage('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      const email = user?.email
      if (!email) { setMessage('❌ 无法获取用户信息'); setChangingPassword(false); return }
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: oldPassword })
      if (signInError) { setMessage('❌ 旧密码错误'); setChangingPassword(false); return }
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setMessage('✅ 密码修改成功')
      setOldPassword(''); setNewPassword(''); setConfirmPassword('')
      setTimeout(() => { setPage('main'); setMessage('') }, 1500)
    } catch (err) { setMessage('❌ 修改失败: ' + err.message) }
    setChangingPassword(false)
  }

  const toggleNotify = async (field, value) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('profiles').update({ [field]: value }).eq('id', user.id)
    if (field === 'notify_practice') setNotifyPractice(value)
    else if (field === 'notify_interact') setNotifyInteract(value)
    else if (field === 'notify_review') setNotifyReview(value)
  }

  const togglePrivacy = async (field, value) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return
    await supabase.from('profiles').update({ [field]: value }).eq('id', user.id)
    if (field === 'privacy_online') setPrivacyOnline(value)
    else if (field === 'privacy_works') setPrivacyWorks(value)
  }

  const handleLogoutClick = async () => {
    if (window.confirm('确定退出登录吗？')) {
      if (onLogout) onLogout()
      else await supabase.auth.signOut()
    }
  }

  const switchStyle = (on) => ({ width: 44, height: 24, borderRadius: 12, background: on ? '#4a90d9' : '#ccc', position: 'relative', cursor: 'pointer', flexShrink: 0, transition: 'background 0.2s' })
  const switchDotStyle = (on) => ({ width: 20, height: 20, borderRadius: '50%', background: '#fff', position: 'absolute', top: 2, left: on ? 22 : 2, transition: 'left 0.2s', boxShadow: '0 1px 3px rgba(0,0,0,0.2)' })
  const inputStyle = { width: '100%', padding: 12, marginBottom: 12, borderRadius: 8, border: '1px solid #ddd', fontSize: 15, outline: 'none', boxSizing: 'border-box' }

  if (loading) {
    return (<div style={{ padding: 15 }}><button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button><h3>设置</h3><p style={{ color: '#999', textAlign: 'center', marginTop: 30 }}>加载中...</p></div>)
  }

  if (page === 'password') {
    return (
      <div style={{ padding: 15 }}>
        <button onClick={() => { setPage('main'); setMessage('') }} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
        <h3>修改密码</h3>
        <div style={{ marginTop: 20 }}>
          <input type="password" value={oldPassword} onChange={e => setOldPassword(e.target.value)} placeholder="旧密码" style={inputStyle} />
          <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)} placeholder="新密码（至少6位）" style={inputStyle} />
          <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} placeholder="确认新密码" style={inputStyle} />
          <button onClick={handleChangePassword} disabled={changingPassword}
            style={{ width: '100%', padding: 12, marginTop: 10, background: changingPassword ? '#ccc' : '#4a90d9', color: 'white', border: 'none', borderRadius: 8, fontSize: 15, cursor: changingPassword ? 'not-allowed' : 'pointer' }}>
            {changingPassword ? '⏳ 修改中...' : '确认修改'}
          </button>
        </div>
        {message && <div style={{ marginTop: 10, padding: 8, borderRadius: 6, fontSize: 13, background: message.includes('✅') ? '#e8f5e9' : '#ffebee', color: message.includes('✅') ? '#2e7d32' : '#c62828' }}>{message}</div>}
      </div>
    )
  }

  if (page === 'notifications') {
    const items = [
      { key: 'notify_practice', label: '练习提醒', desc: '练习室开始前收到通知', value: notifyPractice },
      { key: 'notify_interact', label: '互动通知', desc: '收到喜欢、收藏、评论时通知', value: notifyInteract },
      { key: 'notify_review', label: '评分通知', desc: '作品被评分时收到通知', value: notifyReview },
    ]
    return (
      <div style={{ padding: 15 }}>
        <button onClick={() => setPage('main')} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
        <h3>通知设置</h3>
        <div style={{ marginTop: 15 }}>
          {items.map(item => (
            <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: '1px solid #f0f0f0' }}>
              <div style={{ flex: 1 }}><div style={{ fontSize: 15 }}>{item.label}</div><div style={{ fontSize: 12, color: '#999' }}>{item.desc}</div></div>
              <div onClick={() => toggleNotify(item.key, !item.value)} style={switchStyle(item.value)}><div style={switchDotStyle(item.value)} /></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  if (page === 'privacy') {
    const items = [
      { key: 'privacy_online', label: '展示在线状态', desc: '其他人可以看到你是否在线', value: privacyOnline },
      { key: 'privacy_works', label: '展示作品集', desc: '其他人可以在你的主页看到作品', value: privacyWorks },
    ]
    return (
      <div style={{ padding: 15 }}>
        <button onClick={() => setPage('main')} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
        <h3>隐私设置</h3>
        <div style={{ marginTop: 15 }}>
          {items.map(item => (
            <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: '1px solid #f0f0f0' }}>
              <div style={{ flex: 1 }}><div style={{ fontSize: 15 }}>{item.label}</div><div style={{ fontSize: 12, color: '#999' }}>{item.desc}</div></div>
              <div onClick={() => togglePrivacy(item.key, !item.value)} style={switchStyle(item.value)}><div style={switchDotStyle(item.value)} /></div>
            </div>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div style={{ padding: 15 }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
      <h3>设置</h3>
      <div style={{ marginTop: 15 }}>
        {[
          { icon: '🔒', label: '账号与安全', desc: '修改密码', action: () => setPage('password') },
          { icon: '🔔', label: '通知设置', desc: '管理练习提醒、互动通知', action: () => setPage('notifications') },
          { icon: '👁️', label: '隐私设置', desc: '管理在线状态、作品可见性', action: () => setPage('privacy') },
          { icon: '🌐', label: '语言', desc: '切换应用语言', action: () => alert('即将上线') },
          { icon: 'ℹ️', label: '关于我们', desc: '版本信息、用户协议', action: () => alert('半度星球 v1.0.0') },
        ].map((item, i) => (
          <div key={i} onClick={item.action} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 0', borderBottom: '1px solid #f0f0f0', cursor: 'pointer' }}>
            <div style={{ fontSize: 24 }}>{item.icon}</div>
            <div style={{ flex: 1 }}><div style={{ fontSize: 15 }}>{item.label}</div><div style={{ fontSize: 12, color: '#999' }}>{item.desc}</div></div>
            <span style={{ color: '#ccc' }}>›</span>
          </div>
        ))}
      </div>
      <button onClick={handleLogoutClick} style={{ width: '100%', padding: 12, marginTop: 30, background: '#d9534f', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer', fontSize: 14 }}>退出登录</button>
    </div>
  )
}

export default Settings
