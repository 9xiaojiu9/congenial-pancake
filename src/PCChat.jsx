// src/PCChat.jsx
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import { toast } from 'react-hot-toast';
import Auth from './Auth';

function PCChat() {
  const [currentUserId, setCurrentUserId] = useState(null);
  const [acceptedPartners, setAcceptedPartners] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [partnerNicknameMap, setPartnerNicknameMap] = useState({});
  const [unreadCounts, setUnreadCounts] = useState({});
  const [onlineMap, setOnlineMap] = useState({});
  const chatEndRef = useRef(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) setCurrentUserId(data.session.user.id);
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user) setCurrentUserId(newSession.user.id);
      else setCurrentUserId(null);
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    loadPartners();
    const i = setInterval(loadPartners, 30000);
    return () => clearInterval(i);
  }, [currentUserId]);

  useEffect(() => {
    if (!window.electronAPI) return;
    window.electronAPI.onIncomingScreenshot((data) => {
      toast.success('📸 收到截图');
      if (selectedPartner && currentUserId) loadMessages(selectedPartner);
    });
    return () => window.electronAPI?.removeIncomingScreenshotListener();
  }, [selectedPartner, currentUserId]);

  useEffect(() => {
    if (!selectedPartner || !currentUserId) return;
    loadMessages(selectedPartner);
    const i = setInterval(() => loadMessages(selectedPartner), 5000);
    return () => clearInterval(i);
  }, [selectedPartner, currentUserId]);

  useEffect(() => {
    if (!currentUserId || acceptedPartners.length === 0) return;
    const check = async () => {
      const map = {};
      for (const pid of acceptedPartners) {
        const { count } = await supabase.from('partner_messages').select('*', { count: 'exact', head: true })
          .eq('receiver_id', currentUserId).eq('sender_id', pid).eq('is_read', false);
        if (count > 0) map[pid] = count;
      }
      setUnreadCounts(map);
    };
    check(); const i = setInterval(check, 10000); return () => clearInterval(i);
  }, [currentUserId, acceptedPartners]);

  useEffect(() => {
    if (!currentUserId || acceptedPartners.length === 0) return;
    const check = async () => {
      const { data } = await supabase.from('profiles').select('id, last_active_at').in('id', acceptedPartners);
      if (data) { const map = {}; data.forEach(p => { map[p.id] = p.last_active_at; }); setOnlineMap(map); }
    };
    check(); const i = setInterval(check, 30000); return () => clearInterval(i);
  }, [currentUserId, acceptedPartners]);

  const isOnline = (uid) => {
    const t = onlineMap[uid];
    if (!t) return false;
    return Date.now() - new Date(t).getTime() < 2 * 60 * 1000;
  };

  const loadPartners = async () => {
    if (!currentUserId) return;
    const { data: a1 } = await supabase.from('partners').select('partner_id').eq('user_id', currentUserId).eq('status', 'accepted');
    const { data: a2 } = await supabase.from('partners').select('user_id').eq('partner_id', currentUserId).eq('status', 'accepted');
    const ids = [...(a1 || []).map(r => r.partner_id), ...(a2 || []).map(r => r.user_id)];
    setAcceptedPartners([...new Set(ids)]);
    ids.forEach(async (id) => {
      const { data } = await supabase.from('profiles').select('nickname').eq('id', id).maybeSingle();
      setPartnerNicknameMap(prev => ({ ...prev, [id]: data?.nickname || id.slice(0, 8) }));
    });
  };

  const loadMessages = async (pid) => {
    const { data } = await supabase.from('partner_messages').select('*')
      .or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${pid}),and(sender_id.eq.${pid},receiver_id.eq.${currentUserId})`)
      .order('created_at', { ascending: true });
    setChatMessages(data || []);
    await supabase.from('partner_messages').update({ is_read: true }).eq('receiver_id', currentUserId).eq('sender_id', pid).eq('is_read', false);
    const nm = { ...unreadCounts }; delete nm[pid]; setUnreadCounts(nm);
    setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
  };

  const sendMessage = async () => {
    if (!newMessage.trim() || !selectedPartner) return;
    await supabase.from('partner_messages').insert({ sender_id: currentUserId, receiver_id: selectedPartner, message: newMessage.trim(), message_type: 'text' });
    setNewMessage('');
    loadMessages(selectedPartner);
  };

  const handleScreenshotToChat = async () => {
    if (!window.electronAPI || !selectedPartner) return;
    try {
      const dataUrl = await window.electronAPI.captureRegion();
      if (!dataUrl) return;
      const base64 = dataUrl.split(',')[1];
      const byteChars = atob(base64);
      const byteNums = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteNums[i] = byteChars.charCodeAt(i);
      const blob = new Blob([new Uint8Array(byteNums)], { type: 'image/png' });
      const fn = `ss_${currentUserId}_${Date.now()}.png`;
      await supabase.storage.from('chat-images').upload(fn, blob);
      const { data: u } = supabase.storage.from('chat-images').getPublicUrl(fn);
      if (u?.publicUrl) {
        await supabase.from('partner_messages').insert({
          sender_id: currentUserId,
          receiver_id: selectedPartner,
          message: '📸 截图',
          message_type: 'image',
          image_url: u.publicUrl,
        });
        toast.success('截图已发送');
        loadMessages(selectedPartner);
      }
    } catch { toast.error('截图发送失败'); }
  };

  // ===== 未登录 → 显示登录表单 =====
  if (!currentUserId) {
    return (
      <div style={{
        width: '100vw', height: '100vh', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: 'rgba(30,30,50,0.85)',
        fontFamily: '"Microsoft YaHei", sans-serif',
      }}>
        <div style={{
          width: 340, background: 'rgba(255,255,255,0.95)', borderRadius: 16,
          padding: 25, boxShadow: '0 4px 20px rgba(0,0,0,0.3)',
        }}>
          <h3 style={{ textAlign: 'center', marginBottom: 10 }}>💬 半度星球 · 搭子聊天</h3>
          <Auth onLogin={() => {}} />
        </div>
      </div>
    );
  }

  // ===== 已登录 → 聊天界面 =====
  const chatBg = 'rgba(30, 30, 50, 0.88)';
  const msgBgMe = 'rgba(102, 126, 234, 0.8)';
  const msgBgOther = 'rgba(255, 255, 255, 0.15)';

  return (
    <div style={{
      width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column',
      background: chatBg, fontFamily: '"Microsoft YaHei", sans-serif',
      overflow: 'hidden', color: '#fff', borderRadius: 14,
      border: '1px solid rgba(255,255,255,0.1)',
      backdropFilter: 'blur(10px)',
    }}>
      <style>{`
        *::-webkit-scrollbar { display: none !important; }
        * { scrollbar-width: none !important; -ms-overflow-style: none !important; }
      `}</style>

      <div style={{
        padding: '12px 16px 8px', flexShrink: 0,
        WebkitAppRegion: 'drag',
        borderBottom: '1px solid rgba(255,255,255,0.08)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 13, fontWeight: 'bold', opacity: 0.9 }}>💬 搭子聊天</span>
        <span onClick={() => window.electronAPI?.hideChatWindow()}
          style={{
            cursor: 'pointer', width: 22, height: 22, display: 'flex',
            alignItems: 'center', justifyContent: 'center',
            borderRadius: '50%', background: 'rgba(255,255,255,0.15)',
            fontSize: 12, WebkitAppRegion: 'no-drag',
          }}>✕</span>
      </div>

      {selectedPartner ? (
        <>
          <div style={{
            padding: '8px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0,
            display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <button onClick={() => setSelectedPartner(null)}
              style={{ background: 'none', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer', padding: 0, WebkitAppRegion: 'no-drag' }}>‹</button>
            <span style={{ fontWeight: 'bold', fontSize: 13 }}>
              {partnerNicknameMap[selectedPartner] || selectedPartner.slice(0, 8)}
            </span>
            {isOnline(selectedPartner) && <span style={{ fontSize: 10, color: '#4caf50' }}>● 在线</span>}
            <button onClick={handleScreenshotToChat}
              title="截图发送（拖拽选区）"
              style={{
                marginLeft: 'auto', padding: '4px 10px', borderRadius: 8, fontSize: 11,
                background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none', cursor: 'pointer',
                WebkitAppRegion: 'no-drag',
              }}>✂️ 截图</button>
          </div>

          <div style={{ flex: 1, padding: '8px 12px', minHeight: 0, overflowY: 'auto' }}>
            {chatMessages.map(msg => {
              const isMe = msg.sender_id === currentUserId;
              if (msg.message_type === 'image' && msg.image_url) {
                return (
                  <div key={msg.id} style={{ marginBottom: 8, textAlign: isMe ? 'right' : 'left' }}>
                    <img src={msg.image_url} alt="" style={{ maxWidth: '70%', maxHeight: 140, borderRadius: 10 }} />
                    <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>
                      {new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                );
              }
              return (
                <div key={msg.id} style={{ marginBottom: 4, textAlign: isMe ? 'right' : 'left' }}>
                  <span style={{
                    display: 'inline-block', padding: '6px 12px', borderRadius: 14,
                    background: isMe ? msgBgMe : msgBgOther, color: '#fff',
                    fontSize: 12, maxWidth: '75%', wordBreak: 'break-word',
                  }}>{msg.message}</span>
                </div>
              );
            })}
            <div ref={chatEndRef} />
          </div>

          <div style={{ display: 'flex', padding: 8, borderTop: '1px solid rgba(255,255,255,0.08)', gap: 6, flexShrink: 0 }}>
            <input
              value={newMessage}
              onChange={e => setNewMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && sendMessage()}
              placeholder="输入消息..."
              style={{
                flex: 1, padding: '8px 14px', borderRadius: 18, border: '1px solid rgba(255,255,255,0.15)',
                outline: 'none', fontSize: 12, background: 'rgba(255,255,255,0.1)', color: '#fff',
                WebkitAppRegion: 'no-drag',
              }}
            />
            <button onClick={sendMessage} disabled={!newMessage.trim()}
              style={{
                padding: '8px 16px', borderRadius: 18, fontSize: 12, border: 'none', cursor: 'pointer',
                background: newMessage.trim() ? '#667eea' : 'rgba(255,255,255,0.1)',
                color: newMessage.trim() ? '#fff' : 'rgba(255,255,255,0.4)',
                WebkitAppRegion: 'no-drag',
              }}>发送</button>
          </div>
        </>
      ) : (
        <div style={{ flex: 1, padding: 10, minHeight: 0, overflowY: 'auto' }}>
          {acceptedPartners.length === 0 ? (
            <div style={{ textAlign: 'center', opacity: 0.4, paddingTop: 40, fontSize: 13 }}>暂无搭子</div>
          ) : (
            acceptedPartners.map(id => (
              <div key={id} onClick={() => setSelectedPartner(id)}
                style={{
                  padding: '10px 14px', borderRadius: 10, marginBottom: 4, cursor: 'pointer',
                  background: 'rgba(255,255,255,0.08)', fontSize: 13,
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                  WebkitAppRegion: 'no-drag',
                }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {isOnline(id) && <span style={{ fontSize: 8, color: '#4caf50' }}>●</span>}
                  <span>{partnerNicknameMap[id] || id.slice(0, 8)}</span>
                </div>
                {unreadCounts[id] > 0 && (
                  <span style={{
                    background: '#e74c3c', color: '#fff', borderRadius: '50%',
                    width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 10, fontWeight: 'bold',
                  }}>
                    {unreadCounts[id] > 99 ? '99+' : unreadCounts[id]}
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}

export default PCChat;

