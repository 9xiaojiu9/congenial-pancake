import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { loadDressupItems } from './dressupService';
import { useTheme } from './ThemeContext';

export default function CardStylePage({ onBack }) {
  const { setCardStyle } = useTheme();
  const [styles, setStyles] = useState([]);
  const [selectedStyle, setSelectedStyle] = useState('blue');
  const [savedStyle, setSavedStyle] = useState('blue');
  const [userInfo, setUserInfo] = useState({ nickname: '', painting_type: '', user_id: '' });
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    initData();
  }, []);

  const initData = async () => {
    const items = await loadDressupItems('card');
    setStyles(items);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        setUserInfo(prev => ({ ...prev, user_id: user.id?.slice(0, 8) || '...' }));
        const { data } = await supabase.from('profiles').select('card_style').eq('id', user.id).single();
        const cur = data?.card_style || 'blue';
        setSelectedStyle(cur);
        setSavedStyle(cur);
      }
    } catch (_) {}
  };

  const handleSave = async () => {
    setSavedStyle(selectedStyle);
    setCardStyle(selectedStyle); // 更新 context
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 1500);
  };

  const handleBack = () => {
    setSelectedStyle(savedStyle);
    onBack();
  };

  const currentItem = styles.find(s => s.item_id === selectedStyle);
  const sv = currentItem?.style_value || {};

  return (
    <div style={{ width: '100%', minHeight: '100vh', display: 'flex', flexDirection: 'column', background: '#1a1a2e', color: '#fff', padding: '16px 16px 0', boxSizing: 'border-box', position: 'relative' }}>
      <div style={{ flex: 1, overflowY: 'auto', paddingBottom: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0 16px' }}>
          <button onClick={handleBack} style={{ background: 'none', border: 'none', color: 'var(--primary, #667eea)', fontSize: '15px', cursor: 'pointer', padding: '6px 10px', borderRadius: '8px' }}>← 返回</button>
          <h2 style={{ fontSize: '17px', fontWeight: 600, margin: 0 }}>资料卡样式</h2><div style={{ width: 60 }} />
        </div>
        <div style={{ marginBottom: '24px' }}>
          <h3 style={{ fontSize: '14px', color: '#aaa', margin: '0 0 12px 0', fontWeight: 500 }}>实时预览</h3>
          <div style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
            <div style={{
              width: '100%', maxWidth: '340px', borderRadius: '16px', padding: '20px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.3)', boxSizing: 'border-box', position: 'relative',
              ...(currentItem?.image_url
                ? { backgroundImage: `url(${currentItem.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
                : { background: sv.headerBg || 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }
              ),
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', position: 'relative', zIndex: 1 }}>
                <div style={{ width: '46px', height: '46px', borderRadius: '50%', border: '2px solid rgba(255,255,255,0.6)', background: 'rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '22px', color: '#fff', flexShrink: 0 }}>
                  {userInfo.nickname?.[0]?.toUpperCase() || '👤'}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '18px', fontWeight: 700, color: '#fff', lineHeight: 1 }}>{userInfo.nickname || '昵称'}</div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    <span style={{ background: 'rgba(255,255,255,0.22)', padding: '3px 8px', borderRadius: '999px', fontSize: '10px', color: '#fff' }}>绘画</span>
                    <span style={{ background: 'rgba(255,255,255,0.22)', padding: '3px 8px', borderRadius: '999px', fontSize: '10px', color: '#fff' }}>{userInfo.painting_type || '插画'}</span>
                  </div>
                  <div style={{ fontSize: '10px', opacity: 0.85, color: '#fff' }}>ID: {userInfo.user_id || '...'}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div style={{ marginBottom: '20px' }}>
          <h3 style={{ fontSize: '14px', color: '#aaa', margin: '0 0 12px 0', fontWeight: 500 }}>选择样式</h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
            {styles.map(style => {
              const isActive = selectedStyle === style.item_id;
              const ssv = style.style_value || {};
              const previewBg = style.image_url ? `url(${style.image_url})` : (ssv.previewGradient || ssv.previewColor || ssv.headerBg || '#4e88d8');
              return (
                <div key={style.item_id} onClick={() => setSelectedStyle(style.item_id)}
                  style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px', padding: '14px 18px', borderRadius: '12px', background: '#1f1f1f', cursor: 'pointer', border: isActive ? '2px solid #b58cff' : '2px solid transparent' }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '50%', background: previewBg, backgroundSize: 'cover', backgroundPosition: 'center' }} />
                  <span style={{ fontSize: '13px', color: '#fff' }}>{style.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <div style={{ position: 'sticky', bottom: 0, background: '#1a1a2e', padding: '12px 0 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px', borderTop: '1px solid rgba(255,255,255,0.05)' }}>
        <button onClick={handleSave} style={{ padding: '6px 20px', fontSize: '13px', borderRadius: '8px', border: 'none', minWidth: '80px', background: 'linear-gradient(135deg, var(--gradient-start, #667eea), var(--gradient-end, #764ba2))', color: '#fff', cursor: 'pointer' }}>保存</button>
        {saveSuccess && <span style={{ fontSize: '12px', color: '#4facfe' }}>✓ 已保存</span>}
      </div>
    </div>
  );
}
