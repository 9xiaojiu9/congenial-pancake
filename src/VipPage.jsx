// src/VipPage.jsx
import React, { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'

const PLANS = {
  month: { label: '月卡', price: 19.9, months: 1, discount: null },
  quarter: { label: '季卡', price: 49.9, months: 3, discount: '省9.8元' },
  year: { label: '年卡', price: 179, months: 12, discount: '省59.8元' },
}

const BENEFITS = [
  { icon: '🎓', title: '大神指导', desc: '获得成熟画手的一对一专业点评与指导' },
  { icon: '👑', title: '专属装扮', desc: '会员专属头像框、名片主题、主页背景' },
  { icon: '♾️', title: '无限搭子', desc: '不受每日匹配次数限制，想找就找' },
  { icon: '🏆', title: '会员标识', desc: '头像旁的金色会员标识，彰显身份' },
]

function VipPage({ onBack, user: propUser }) {
  const [isVip, setIsVip] = useState(false)
  const [vipExpiresAt, setVipExpiresAt] = useState(null)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState('main')
  const [selectedPlan, setSelectedPlan] = useState('month')
  const [paymentMethod, setPaymentMethod] = useState('wechat')
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState('')
  const [userId, setUserId] = useState(null)

  useEffect(() => {
    const fetchUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) { setUserId(user.id); loadVipStatus(user.id) }
    }
    fetchUser()
  }, [])

  const loadVipStatus = async (uid) => {
    setLoading(true)
    const { data } = await supabase.from('profiles').select('is_vip, vip_expires_at').eq('id', uid).single()
    if (data) { setIsVip(data.is_vip || false); setVipExpiresAt(data.vip_expires_at) }
    setLoading(false)
  }

  const getDaysLeft = () => {
    if (!vipExpiresAt) return 0
    return Math.max(0, Math.ceil((new Date(vipExpiresAt) - new Date()) / (1000 * 60 * 60 * 24)))
  }

  const formatDate = (d) => d ? new Date(d).toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' }) : ''

  const handleConfirmPay = async () => {
    setProcessing(true); setMessage('')
    await new Promise(r => setTimeout(r, 1500))
    const plan = PLANS[selectedPlan]
    const startDate = isVip && vipExpiresAt ? new Date(vipExpiresAt) : new Date()
    const expiresAt = new Date(startDate)
    expiresAt.setMonth(expiresAt.getMonth() + plan.months)
    const { error } = await supabase.from('profiles').update({ is_vip: true, vip_expires_at: expiresAt.toISOString() }).eq('id', userId)
    if (error) { setMessage('❌ 开通失败: ' + error.message); setProcessing(false); return }
    setIsVip(true); setVipExpiresAt(expiresAt.toISOString()); setPage('success'); setProcessing(false)
  }

  if (loading) return <div style={{ padding: 15, textAlign: 'center' }}><p style={{ color: '#999' }}>加载中...</p></div>

  if (page === 'success') {
    return (
      <div style={{ padding: 15, textAlign: 'center' }}>
        <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15, display: 'block', textAlign: 'left' }}>← 返回</button>
        <div style={{ marginTop: 40 }}>
          <div style={{ fontSize: 64, marginBottom: 15 }}>🎉</div>
          <h3 style={{ color: '#5cb85c' }}>开通成功！</h3>
          <p style={{ color: '#666', marginTop: 10 }}>会员有效期至：{formatDate(vipExpiresAt)}</p>
          <button onClick={onBack} style={{ marginTop: 30, padding: '12px 40px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, cursor: 'pointer' }}>开始使用</button>
        </div>
      </div>
    )
  }

  if (page === 'payment') {
    return (
      <div style={{ padding: 15 }}>
        <button onClick={() => { setPage('main'); setMessage('') }} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
        <h3>开通会员</h3>
        {message && <div style={{ padding: 8, marginBottom: 10, borderRadius: 4, fontSize: 13, background: message.includes('✅') ? '#e8f5e9' : '#ffebee', color: message.includes('✅') ? '#2e7d32' : '#c62828' }}>{message}</div>}
        <p style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>选择开通时长</p>
        <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
          {Object.entries(PLANS).map(([key, plan]) => (
            <div key={key} onClick={() => setSelectedPlan(key)}
              style={{ flex: 1, padding: 15, borderRadius: 12, cursor: 'pointer', textAlign: 'center', background: selectedPlan === key ? 'linear-gradient(135deg, #ffd700, #ffb800)' : '#fff', border: selectedPlan === key ? 'none' : '1px solid #ddd', boxShadow: selectedPlan === key ? '0 4px 12px rgba(255,215,0,0.3)' : 'none' }}>
              <div style={{ fontSize: 16, fontWeight: 'bold', color: selectedPlan === key ? '#8b5e00' : '#333' }}>{plan.label}</div>
              <div style={{ fontSize: 22, fontWeight: 'bold', margin: '6px 0', color: selectedPlan === key ? '#8b5e00' : '#e67e22' }}>¥{plan.price}</div>
              {plan.discount && <div style={{ fontSize: 12, color: selectedPlan === key ? '#8b5e00' : '#5cb85c', background: selectedPlan === key ? 'rgba(255,255,255,0.3)' : '#e8f5e9', borderRadius: 8, padding: '2px 6px', display: 'inline-block' }}>{plan.discount}</div>}
            </div>
          ))}
        </div>
        <p style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>支付方式</p>
        <div style={{ marginBottom: 20 }}>
          {[{ key: 'wechat', label: '微信支付', icon: '💚' }, { key: 'alipay', label: '支付宝', icon: '💙' }].map(m => (
            <div key={m.key} onClick={() => setPaymentMethod(m.key)}
              style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 15', borderRadius: 8, marginBottom: 8, cursor: 'pointer', background: paymentMethod === m.key ? '#e8f0fe' : '#fff', border: paymentMethod === m.key ? '2px solid #4a90d9' : '1px solid #eee' }}>
              <span style={{ fontSize: 24 }}>{m.icon}</span>
              <span style={{ flex: 1, fontSize: 15 }}>{m.label}</span>
              {paymentMethod === m.key && <span style={{ color: '#4a90d9' }}>✓</span>}
            </div>
          ))}
        </div>
        <button onClick={handleConfirmPay} disabled={processing}
          style={{ width: '100%', padding: 14, fontSize: 16, fontWeight: 'bold', background: processing ? '#ccc' : 'linear-gradient(135deg, #ffd700, #ffb800)', color: processing ? '#999' : '#8b5e00', border: 'none', borderRadius: 8, cursor: processing ? 'not-allowed' : 'pointer' }}>
          {processing ? '⏳ 支付中...' : `✅ 确认支付 ¥${PLANS[selectedPlan].price}`}
        </button>
        <p style={{ textAlign: 'center', color: '#ccc', fontSize: 12, marginTop: 10 }}>* 模拟支付流程，不会真实扣款</p>
      </div>
    )
  }

  return (
    <div style={{ padding: 15 }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
      <h3>会员中心</h3>
      <div style={{
        background: isVip ? 'linear-gradient(135deg, #ffd700, #ffb800, #ff8c00)' : 'linear-gradient(135deg, #4a90d9, #357abd)',
        borderRadius: 16, padding: '25px 20px', marginBottom: 20, color: 'white', position: 'relative', overflow: 'hidden',
        boxShadow: isVip ? '0 4px 15px rgba(255,215,0,0.3)' : '0 4px 15px rgba(74,144,217,0.2)',
      }}>
        <div style={{ position: 'absolute', top: -20, right: -20, fontSize: 100, opacity: 0.1 }}>👑</div>
        <div style={{ fontSize: 16, fontWeight: 'bold', marginBottom: 8 }}>{isVip ? '🌟 半度星球 · 大会员' : '半度星球 · 会员'}</div>
        {isVip ? (
          <><div style={{ fontSize: 14, opacity: 0.9 }}>有效期至：{formatDate(vipExpiresAt)}</div><div style={{ fontSize: 36, fontWeight: 'bold', margin: '10px 0' }}>剩余 {getDaysLeft()} 天</div><button onClick={() => setPage('payment')} style={{ padding: '8px 20px', background: 'rgba(255,255,255,0.25)', color: 'white', border: '1px solid rgba(255,255,255,0.4)', borderRadius: 20, fontSize: 13, cursor: 'pointer' }}>续费会员</button></>
        ) : (
          <><div style={{ fontSize: 14, opacity: 0.9 }}>开通会员，解锁全部特权</div><div style={{ fontSize: 36, fontWeight: 'bold', margin: '10px 0' }}>¥19.9 <span style={{ fontSize: 14, fontWeight: 'normal', opacity: 0.8 }}>/月</span></div><button onClick={() => setPage('payment')} style={{ padding: '10px 30px', background: 'linear-gradient(135deg, #ffd700, #ffb800)', color: '#8b5e00', border: 'none', borderRadius: 20, fontSize: 15, fontWeight: 'bold', cursor: 'pointer' }}>立即开通</button></>
        )}
      </div>
      <h4 style={{ marginBottom: 12 }}>会员权益</h4>
      <div style={{ display: 'grid', gap: 10 }}>
        {BENEFITS.map((b, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 15', background: '#fff', borderRadius: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
            <div style={{ width: 40, height: 40, borderRadius: 10, background: 'linear-gradient(135deg, #ffd700, #ffb800)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>{b.icon}</div>
            <div style={{ flex: 1 }}><div style={{ fontSize: 15, fontWeight: 'bold', color: '#333' }}>{b.title}</div><div style={{ fontSize: 12, color: '#999' }}>{b.desc}</div></div>
            <span style={{ color: '#ffb800', fontSize: 16 }}>✓</span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default VipPage

