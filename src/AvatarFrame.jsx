import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';
import { loadDressupItems } from './dressupService.js';

function AvatarFrame({ user, onBack }) {
  const [frames, setFrames] = useState([]);
  const [selected, setSelected] = useState('none');       // 本地预览选择
  const [savedFrame, setSavedFrame] = useState('none');   // 已保存的
  const [isVip, setIsVip] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    initData();
  }, [user]);

  const initData = async () => {
    const items = await loadDressupItems('frame');
    setFrames(items);
    if (!user) { setLoaded(true); return; }
    const { data } = await supabase
      .from('profiles')
      .select('frame_id, is_vip')
      .eq('id', user.id)
      .single();
    if (data) {
      const cur = data.frame_id || 'none';
      setSelected(cur);
      setSavedFrame(cur);
      localStorage.setItem('user_frame', cur);
      setIsVip(data.is_vip || false);
    } else {
      const cur = localStorage.getItem('user_frame') || 'none';
      setSelected(cur);
      setSavedFrame(cur);
    }
    setLoaded(true);
  };

  // ✅ 只改本地预览，不保存
  const selectFrame = (frameId) => {
    setSelected(frameId);
  };

  // ✅ 点保存才真正写入
  const handleSave = async () => {
    setSavedFrame(selected);
    localStorage.setItem('user_frame', selected);
    if (user) {
      await supabase.from('profiles').upsert({
        id: user.id,
        frame_id: selected,
        updated_at: new Date().toISOString(),
      });
    }
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 1500);
  };

  // ✅ 点返回 → 恢复已保存的
  const handleBack = () => {
    setSelected(savedFrame);
    onBack();
  };

  if (!loaded) {
    return (
      <div style={{ width: '100%', minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#1a1a2e', color: '#fff', padding: '16px', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0 16px' }}>
          <button onClick={onBack} style={{ background: 'none', border: 'none', color: 'var(--primary, #667eea)', fontSize: '15px', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}>← 返回</button>
          <h2 style={{ fontSize: '17px', fontWeight: 600, margin: 0 }}>头像框</h2><div style={{ width: 60 }} />
        </div>
        <p style={{ color: '#aaa', fontSize: 13 }}>加载中...</p>
      </div>
    );
  }

  return (
    <div style={{ width: '100%', minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#1a1a2e', color: '#fff', padding: '16px 16px 0', boxSizing: 'border-box', position: 'relative' }}>
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0 16px' }}>
          <button onClick={handleBack} style={{ background: 'none', border: 'none', color: 'var(--primary, #667eea)', fontSize: '15px', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}>← 返回</button>
          <h2 style={{ fontSize: '17px', fontWeight: 600, margin: 0 }}>头像框</h2><div style={{ width: 60 }} />
        </div>
        <p style={{ color: '#aaa', fontSize: 13, marginBottom: 20 }}>选择一个头像框，展示在你的头像周围</p>
        <div style={{ padding: '8px 12px', borderRadius: 8, background: '#fff3e0', fontSize: 13, color: '#e65100', textAlign: 'center', marginBottom: 15 }}>👑 会员专属框需要开通会员</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 15, marginBottom: 20 }}>
          {frames.map(frame => {
            const isVipFrame = frame.is_vip;
            const locked = isVipFrame && !isVip;
            const canSelect = !locked;
            const showCheck = selected === frame.item_id;
            const sv = frame.style_value || {};
            const framePreviewStyle = frame.image_url
              ? { backgroundImage: `url(${frame.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
              : { background: sv.color || '#eee' };
            return (
              <div key={frame.item_id} onClick={() => canSelect && selectFrame(frame.item_id)}
                style={{ textAlign: 'center', cursor: canSelect ? 'pointer' : 'not-allowed', padding: 10, borderRadius: 12, position: 'relative', background: showCheck ? '#e8f0fe' : '#fff', border: showCheck ? '2px solid #4a90d9' : '1px solid #eee', opacity: locked ? 0.6 : 1 }}>
                {locked && <div style={{ position: 'absolute', top: 4, right: 4, fontSize: 16 }}>🔒</div>}
                {isVipFrame && !locked && <div style={{ position: 'absolute', top: 4, right: 4, fontSize: 14 }}>👑</div>}
                <div style={{ width: 60, height: 60, borderRadius: '50%', margin: '0 auto 8px', display: 'flex', alignItems: 'center', justifyContent: 'center', ...framePreviewStyle, border: sv.border || 'none' }}>
                  <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#4a90d9', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 'bold' }}>A</div>
                </div>
                <span style={{ fontSize: 13, color: '#333' }}>{frame.name}{isVipFrame && <span style={{ fontSize: 10, color: '#ffb800', display: 'block' }}>会员专属</span>}</span>
                {showCheck && <span style={{ display: 'block', fontSize: 12, color: '#5cb85c', marginTop: 4 }}>✓ 使用中</span>}
                {locked && <span style={{ display: 'block', fontSize: 11, color: '#e65100', marginTop: 4 }}>开通会员解锁</span>}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: 'sticky', bottom: 0, background: '#1a1a2e', padding: '12px 0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <button onClick={handleSave} style={{ padding: '6px 20px', fontSize: '13px', borderRadius: '8px', border: 'none', minWidth: '80px', background: 'linear-gradient(135deg, var(--gradient-start, #667eea), var(--gradient-end, #764ba2))', color: '#fff', cursor: 'pointer' }}>保存</button>
        {saveSuccess && <span style={{ fontSize: '12px', color: '#4facfe' }}>✓ 已保存</span>}
      </div>
    </div>
  );
}

export default AvatarFrame;

