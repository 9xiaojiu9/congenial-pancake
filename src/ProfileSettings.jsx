// src/ProfileSettings.jsx
import React, { useState, useEffect, useRef } from 'react'
import { supabase } from './supabaseClient'
import ReactCrop from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

const CREATION_TAGS = ['厚涂', '日系', '写实', '场景', '角色设计', 'Q版', '古风', '二次元', '赛博朋克', '水墨', '油画', '水彩', '像素', '概念设计', '怪物设计', '线稿', '素描', '速写', '色彩', '构成', '光影']

function ProfileSettings({ onBack }) {
  const [user, setUser] = useState(null)
  const [avatarUrl, setAvatarUrl] = useState('')
  const [uploading, setUploading] = useState(false)

  const [showCrop, setShowCrop] = useState(false)
  const [srcImage, setSrcImage] = useState(null)
  const [crop, setCrop] = useState({ unit: '%', width: 100, height: 100, x: 0, y: 0 })
  const [completedCrop, setCompletedCrop] = useState(null)
  const imgRef = useRef(null)

  const [nickname, setNickname] = useState(() => localStorage.getItem('user_nickname') || '画师小明')
  const [isEditingNickname, setIsEditingNickname] = useState(false)
  const [tempNickname, setTempNickname] = useState(nickname)
  const [gender, setGender] = useState(() => localStorage.getItem('user_gender') || '保密')
  const [domain, setDomain] = useState(() => localStorage.getItem('user_domain') || '绘画')
  const [showDomainSwitch, setShowDomainSwitch] = useState(false)
  const domains = ['绘画', '编程', '音乐', '写作', '手工']
  const availableDomains = ['绘画']
  const [bio, setBio] = useState(() => localStorage.getItem('user_bio') || '')
  const [isEditingBio, setIsEditingBio] = useState(false)
  const [socialAccounts, setSocialAccounts] = useState(() => { try { return JSON.parse(localStorage.getItem('user_social') || '{}') } catch { return {} } })
  const [editingPlatform, setEditingPlatform] = useState(null)
  const [tempSocialUrl, setTempSocialUrl] = useState('')
  const platforms = [
    { key: 'pixiv', label: 'Pixiv', icon: '🎨', placeholder: 'Pixiv 主页链接' },
    { key: 'weibo', label: '微博', icon: '📢', placeholder: '微博主页链接' },
    { key: 'xiaohongshu', label: '小红书', icon: '📕', placeholder: '小红书主页链接' },
    { key: 'bilibili', label: 'B站', icon: '📺', placeholder: 'B站主页链接' },
    { key: 'twitter', label: 'Twitter/X', icon: '🐦', placeholder: 'Twitter 主页链接' },
  ]
  const [selectedTags, setSelectedTags] = useState(() => { try { return JSON.parse(localStorage.getItem('user_tags') || '[]') } catch { return [] } })

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) { setUser(user); loadProfile(user) }
    }
    fetchUser()
  }, [])

  const loadProfile = async (user) => {
    if (!user) return
    try {
      const { data } = await supabase.from('profiles').select('avatar_url, nickname, bio, tags').eq('id', user.id).single()
      if (data) {
        if (data.avatar_url) setAvatarUrl(data.avatar_url)
        if (data.nickname) { setNickname(data.nickname); localStorage.setItem('user_nickname', data.nickname) }
        if (data.bio) { setBio(data.bio); localStorage.setItem('user_bio', data.bio) }
        if (data.tags && Array.isArray(data.tags)) { setSelectedTags(data.tags); localStorage.setItem('user_tags', JSON.stringify(data.tags)) }
      }
    } catch (err) { console.log('资料加载失败，使用本地数据:', err) }
  }

  const onSelectFile = (e) => {
    const file = e.target.files[0]
    if (!file) return
    const reader = new FileReader()
    reader.addEventListener('load', () => { setSrcImage(reader.result); setShowCrop(true); setCrop({ unit: '%', width: 100, height: 100, x: 0, y: 0 }); setCompletedCrop(null) })
    reader.readAsDataURL(file)
  }

  const uploadCroppedImage = async () => {
    if (!completedCrop || !imgRef.current) return
    setUploading(true); setShowCrop(false)
    const canvas = document.createElement('canvas')
    const image = imgRef.current
    const scaleX = image.naturalWidth / image.width
    const scaleY = image.naturalHeight / image.height
    canvas.width = completedCrop.width * scaleX
    canvas.height = completedCrop.height * scaleY
    const ctx = canvas.getContext('2d')
    ctx.drawImage(image, completedCrop.x * scaleX, completedCrop.y * scaleY, completedCrop.width * scaleX, completedCrop.height * scaleY, 0, 0, canvas.width, canvas.height)
    try {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.9))
      if (!blob) throw new Error('裁剪失败')
      const fileName = `${user.id}_${Date.now()}.jpg`
      const { error: uploadError } = await supabase.storage.from('avatars').upload(fileName, blob, { upsert: true, contentType: 'image/jpeg' })
      if (uploadError) throw uploadError
      const { data: publicUrlData } = supabase.storage.from('avatars').getPublicUrl(fileName)
      const newUrl = publicUrlData.publicUrl
      await supabase.from('profiles').upsert({ id: user.id, avatar_url: newUrl, updated_at: new Date().toISOString() })
      setAvatarUrl(newUrl)
    } catch (err) { alert('头像上传失败: ' + err.message) }
    finally { setUploading(false); setSrcImage(null) }
  }

  const saveNickname = async () => {
    if (tempNickname.trim()) {
      setNickname(tempNickname.trim()); localStorage.setItem('user_nickname', tempNickname.trim())
      try { await supabase.from('profiles').upsert({ id: user.id, nickname: tempNickname.trim(), updated_at: new Date().toISOString() }) } catch (err) { console.log('保存昵称失败', err) }
    }
    setIsEditingNickname(false)
  }

  const saveBio = async () => {
    localStorage.setItem('user_bio', bio)
    try { await supabase.from('profiles').upsert({ id: user.id, bio, updated_at: new Date().toISOString() }) } catch (err) { console.log('保存简介失败', err) }
    setIsEditingBio(false)
  }

  const saveSocialAccount = () => {
    if (editingPlatform && tempSocialUrl.trim()) { const updated = { ...socialAccounts, [editingPlatform]: tempSocialUrl.trim() }; setSocialAccounts(updated); localStorage.setItem('user_social', JSON.stringify(updated)) }
    else if (editingPlatform && !tempSocialUrl.trim()) { const updated = { ...socialAccounts }; delete updated[editingPlatform]; setSocialAccounts(updated); localStorage.setItem('user_social', JSON.stringify(updated)) }
    setEditingPlatform(null); setTempSocialUrl('')
  }

  const toggleTag = async (tag) => {
    let updated
    if (selectedTags.includes(tag)) { updated = selectedTags.filter(t => t !== tag) }
    else { if (selectedTags.length >= 8) { alert('最多选择8个标签'); return }; updated = [...selectedTags, tag] }
    setSelectedTags(updated); localStorage.setItem('user_tags', JSON.stringify(updated))
    try { await supabase.from('profiles').upsert({ id: user.id, tags: updated, updated_at: new Date().toISOString() }) } catch (err) { console.log('保存标签失败', err) }
  }

  const switchDomain = (d) => {
    if (!availableDomains.includes(d)) { alert('该领域即将开放'); return }
    localStorage.setItem('user_domain', d); setDomain(d); setShowDomainSwitch(false)
  }

  const settingRowStyle = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 0', borderBottom: '1px solid #f0f0f0' }
  const miniBtn = (bg) => ({ padding: '4px 10px', background: bg, color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer', fontSize: 12 })

  return (
    <div style={{ padding: 15 }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
      <h3>个人资料</h3>

      {showCrop && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.8)', zIndex: 500, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ maxWidth: '90%', maxHeight: '80%', background: '#fff', borderRadius: 12, padding: 15, overflow: 'auto' }}>
            <h4 style={{ textAlign: 'center', margin: '0 0 10px 0' }}>裁剪头像</h4>
            {srcImage && <ReactCrop crop={crop} onChange={(c) => setCrop(c)} onComplete={(c) => setCompletedCrop(c)} aspect={1} circularCrop><img ref={imgRef} src={srcImage} alt="裁剪" style={{ maxWidth: '100%', maxHeight: 300 }} /></ReactCrop>}
            <div style={{ display: 'flex', gap: 10, marginTop: 15, justifyContent: 'center' }}>
              <button onClick={uploadCroppedImage} disabled={uploading || !completedCrop?.width} style={{ padding: '10px 20px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>{uploading ? '上传中...' : '确认上传'}</button>
              <button onClick={() => { setShowCrop(false); setSrcImage(null) }} style={{ padding: '10px 20px', background: '#e0e0e0', border: 'none', borderRadius: 8, cursor: 'pointer' }}>取消</button>
            </div>
          </div>
        </div>
      )}

      <div style={{ marginTop: 20, marginBottom: 20, textAlign: 'center' }}>
        {avatarUrl ? <img src={avatarUrl} alt="头像" style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover' }} />
          : <div style={{ width: 80, height: 80, borderRadius: '50%', background: '#4a90d9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 32, fontWeight: 'bold', margin: '0 auto' }}>{nickname.charAt(0)}</div>}
        <div style={{ marginTop: 10 }}>
          <label style={{ padding: '6px 16px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 16, fontSize: 13, cursor: 'pointer', display: 'inline-block' }}>
            {uploading ? '上传中...' : '更换头像'}
            <input type="file" accept="image/*" onChange={onSelectFile} style={{ display: 'none' }} disabled={uploading} />
          </label>
        </div>
      </div>

      <div style={settingRowStyle}>
        <span style={{ color: '#666' }}>昵称</span>
        {isEditingNickname ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input value={tempNickname} onChange={e => setTempNickname(e.target.value)} style={{ width: 120, padding: '4px 8px', borderRadius: 4, border: '1px solid #ccc', fontSize: 15 }} autoFocus onKeyPress={e => e.key === 'Enter' && saveNickname()} />
            <button onClick={saveNickname} style={miniBtn('#5cb85c')}>保存</button>
            <button onClick={() => setIsEditingNickname(false)} style={miniBtn('#d9534f')}>取消</button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 15 }}>{nickname}</span>
            <button onClick={() => { setTempNickname(nickname); setIsEditingNickname(true) }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14 }}>✏️</button>
          </div>
        )}
      </div>

      <div style={settingRowStyle}>
        <span style={{ color: '#666' }}>性别</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {['男', '女', '保密'].map(g => (
            <button key={g} onClick={() => { setGender(g); localStorage.setItem('user_gender', g) }}
              style={{ padding: '6px 16px', borderRadius: 16, border: gender === g ? '2px solid #4a90d9' : '1px solid #ddd', background: gender === g ? '#e8f0fe' : '#fff', color: gender === g ? '#4a90d9' : '#666', cursor: 'pointer', fontSize: 13 }}>{g}</button>
          ))}
        </div>
      </div>

      <div style={settingRowStyle}>
        <span style={{ color: '#666' }}>当前领域</span>
        <div>
          <button onClick={() => setShowDomainSwitch(!showDomainSwitch)}
            style={{ padding: '6px 16px', borderRadius: 16, border: '1px solid #ddd', background: '#fff', color: '#333', cursor: 'pointer', fontSize: 13 }}>{domain} {showDomainSwitch ? '▲' : '▼'}</button>
          {showDomainSwitch && <div style={{ marginTop: 8 }}>{domains.map(d => (
            <button key={d} onClick={() => switchDomain(d)}
              style={{ display: 'block', width: '100%', padding: 8, marginBottom: 4, background: domain === d ? '#4a90d9' : '#fff', color: domain === d ? 'white' : availableDomains.includes(d) ? '#333' : '#999', border: '1px solid #ddd', borderRadius: 4, textAlign: 'left', cursor: availableDomains.includes(d) ? 'pointer' : 'not-allowed', fontSize: 13 }}>{d} {!availableDomains.includes(d) && '（即将开放）'}</button>
          ))}</div>}
        </div>
      </div>

      <div style={settingRowStyle}>
        <span style={{ color: '#666' }}>简介</span>
        {isEditingBio ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, marginLeft: 10 }}>
            <input value={bio} onChange={e => setBio(e.target.value)} placeholder="一句话介绍自己..." maxLength={50}
              style={{ flex: 1, padding: '6px 8px', borderRadius: 4, border: '1px solid #ccc', fontSize: 14 }} autoFocus onKeyPress={e => e.key === 'Enter' && saveBio()} />
            <button onClick={saveBio} style={miniBtn('#5cb85c')}>保存</button>
            <button onClick={() => setIsEditingBio(false)} style={miniBtn('#d9534f')}>取消</button>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 14, color: bio ? '#333' : '#ccc' }}>{bio || '未设置'}</span>
            <button onClick={() => setIsEditingBio(true)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 14 }}>✏️</button>
          </div>
        )}
      </div>

      <div style={{ ...settingRowStyle, flexDirection: 'column', alignItems: 'flex-start' }}>
        <span style={{ color: '#666', marginBottom: 10 }}>社交账号</span>
        {platforms.map(platform => (
          <div key={platform.key} style={{ width: '100%', marginBottom: 8 }}>
            {editingPlatform === platform.key ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%' }}>
                <span>{platform.icon}</span>
                <input value={tempSocialUrl} onChange={e => setTempSocialUrl(e.target.value)} placeholder={platform.placeholder}
                  style={{ flex: 1, padding: '6px 8px', borderRadius: 4, border: '1px solid #ccc', fontSize: 13 }} autoFocus onKeyPress={e => e.key === 'Enter' && saveSocialAccount()} />
                <button onClick={saveSocialAccount} style={miniBtn('#5cb85c')}>保存</button>
                <button onClick={() => setEditingPlatform(null)} style={miniBtn('#d9534f')}>取消</button>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                <span style={{ fontSize: 14 }}>{platform.icon} {platform.label}</span>
                <button onClick={() => { setEditingPlatform(platform.key); setTempSocialUrl(socialAccounts[platform.key] || '') }}
                  style={{ fontSize: 12, color: socialAccounts[platform.key] ? '#5cb85c' : '#4a90d9', background: 'none', border: 'none', cursor: 'pointer' }}>
                  {socialAccounts[platform.key] ? '✓ 已绑定' : '+ 绑定'}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div style={{ ...settingRowStyle, flexDirection: 'column', alignItems: 'flex-start' }}>
        <span style={{ color: '#666', marginBottom: 10 }}>创作标签（最多8个）</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CREATION_TAGS.map(tag => (
            <button key={tag} onClick={() => toggleTag(tag)}
              style={{ padding: '6px 12px', borderRadius: 16, fontSize: 13, border: selectedTags.includes(tag) ? '2px solid #4a90d9' : '1px solid #ddd', background: selectedTags.includes(tag) ? '#e8f0fe' : '#fff', color: selectedTags.includes(tag) ? '#4a90d9' : '#666', cursor: 'pointer' }}>{tag}</button>
          ))}
        </div>
      </div>

      <div style={settingRowStyle}>
        <span style={{ color: '#666' }}>注册时间</span>
        <span style={{ fontSize: 14, color: '#999' }}>{user?.created_at ? new Date(user.created_at).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : '未知'}</span>
      </div>
    </div>
  )
}

export default ProfileSettings
