import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient.js';
import Avatar from './Avatar.jsx';
import UserHomePage from './UserHomePage.jsx';
import ChatBubble from './ChatBubble.jsx';
import BadgeIcon from './BadgeIcon.jsx';
import { getActiveDisplayedBadges } from './badgeService.js';

const DIMENSIONS = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];
const DEFAULT_EMOJIS = ['😊', '😂', '❤️', '👍', '🎨', '✨', '🔥', '💪', '🥺', '😭', '🤣', '🙏', '💕', '⭐', '👏', '😍', '🥰', '😘', '😎', '🤔'];
const DAILY_FREE_LIMIT = 5;

function Match({ onUnreadChange }) {
  const [tab, setTab] = useState('find');
  const [match, setMatch] = useState(null);
  const [matchLabel, setMatchLabel] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [alreadyRequested, setAlreadyRequested] = useState(false);
  const [todayRequestCount, setTodayRequestCount] = useState(0);
  const [isVipUser, setIsVipUser] = useState(false);
  const [sentRequests, setSentRequests] = useState([]);
  const [receivedRequests, setReceivedRequests] = useState([]);
  const [acceptedPartners, setAcceptedPartners] = useState([]);
  const [selectedPartner, setSelectedPartner] = useState(null);
  const [chatMessages, setChatMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const chatEndRef = useRef(null);

  const [pendingCount, setPendingCount] = useState(0);
  const [unreadMsgCount, setUnreadMsgCount] = useState(0);
  const [partnerNicknameMap, setPartnerNicknameMap] = useState({});
  const [partnerProfileMap, setPartnerProfileMap] = useState({});
  const [partnerUnreadMap, setPartnerUnreadMap] = useState({});
  const [onlineStatusMap, setOnlineStatusMap] = useState({});
  const [badgeMap, setBadgeMap] = useState({});

  const [viewPartnerDetail, setViewPartnerDetail] = useState(null);
  const [detailProfile, setDetailProfile] = useState(null);
  const [detailScores, setDetailScores] = useState(null);
  const [viewingHomepage, setViewingHomepage] = useState(null);

  const [swipedPartnerId, setSwipedPartnerId] = useState(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const touchStartX = useRef(0);
  const touchCurrentX = useRef(0);
  const isChatting = useRef(false);
  const lastClearTime = useRef({});
  const isMounted = useRef(true);
  const messageTimer = useRef(null);

  const fileInputRef = useRef(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewImage, setPreviewImage] = useState(null);

  const [showEmoji, setShowEmoji] = useState(false);
  const [emojiTab, setEmojiTab] = useState('preset');
  const [customEmojis, setCustomEmojis] = useState([]);
  const [favoriteEmojis, setFavoriteEmojis] = useState(() => { const local = localStorage.getItem('favorite_emojis'); return local ? JSON.parse(local) : []; });
  const [uploadingEmoji, setUploadingEmoji] = useState(false);
  const emojiFileRef = useRef(null);

  useEffect(() => { return () => { if (messageTimer.current) clearTimeout(messageTimer.current); }; }, []);
  useEffect(() => { setMessage(''); }, [tab]);

  const showTempMessage = (msg) => {
    if (messageTimer.current) clearTimeout(messageTimer.current);
    setMessage(msg);
    messageTimer.current = setTimeout(() => { setMessage(''); }, 3000);
  };

  useEffect(() => { isMounted.current = true; getCurrentUser(); return () => { isMounted.current = false; }; }, []);
  useEffect(() => {
    if (tab === 'sent') loadSentRequests();
    if (tab === 'received') loadReceivedRequests();
    if (tab === 'chat') { loadAcceptedPartners(); refreshUnread(); }
    if (tab === 'find' && currentUserId) refreshTodayCount();
  }, [tab, currentUserId]);
  useEffect(() => {
    if (!currentUserId) return;
    const doRefresh = async () => { if (isChatting.current || !isMounted.current) return; await refreshUnread(); };
    doRefresh(); const interval = setInterval(doRefresh, 5000); return () => clearInterval(interval);
  }, [currentUserId]);
  useEffect(() => { if (selectedPartner && currentUserId) loadMessages(selectedPartner); }, [selectedPartner, currentUserId]);
  useEffect(() => {
    if (!currentUserId || acceptedPartners.length === 0) return;
    const checkOnline = async () => { try { const { data } = await supabase.from('profiles').select('id, last_active_at').in('id', acceptedPartners); if (data) { const map = {}; data.forEach(p => { map[p.id] = p.last_active_at; }); setOnlineStatusMap(map); } } catch (e) {} };
    checkOnline(); const interval = setInterval(checkOnline, 30000); return () => clearInterval(interval);
  }, [currentUserId, acceptedPartners]);
  useEffect(() => { if (!currentUserId) return; loadCustomEmojis(); }, [currentUserId]);

  const refreshTodayCount = async () => {
    if (!currentUserId) return;
    const today = new Date().toISOString().slice(0, 10);
    const { count } = await supabase.from('partners').select('*', { count: 'exact', head: true }).eq('user_id', currentUserId).gte('created_at', today + 'T00:00:00');
    setTodayRequestCount(count || 0);
    const { data: p } = await supabase.from('profiles').select('is_vip').eq('id', currentUserId).single();
    setIsVipUser(p?.is_vip || false);
  };

  const isOnline = (userId) => { const lastActive = onlineStatusMap[userId]; if (!lastActive) return false; return Date.now() - new Date(lastActive).getTime() < 2 * 60 * 1000; };
  const loadCustomEmojis = async () => { try { const { data } = await supabase.from('profiles').select('custom_emojis').eq('id', currentUserId).single(); if (data?.custom_emojis) setCustomEmojis(data.custom_emojis); } catch (_) { const local = localStorage.getItem('custom_emojis'); if (local) { try { setCustomEmojis(JSON.parse(local)); } catch {} } } };

  const loadBadge = async (userId) => {
    if (!userId || badgeMap[userId]) return;
    const badges = await getActiveDisplayedBadges(userId);
    setBadgeMap(prev => ({ ...prev, [userId]: badges }));
  };

  const renderSmallBadges = (userId) => {
    const badges = badgeMap[userId];
    if (!badges || badges.length === 0) return null;
    const display = badges.slice(0, 3);
    return (
      <span style={{ display: 'inline-flex', gap: 2, marginLeft: 4, verticalAlign: 'middle' }}>
        {display.map(b => <BadgeIcon key={b.id} badge={b} size="small" />)}
      </span>
    );
  };

  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user || !isMounted.current) return;
    setCurrentUserId(user.id);
    const { data } = await supabase.from('profiles').select('nickname, avatar_url, bio, tags, domain, frame_id').eq('id', user.id).maybeSingle();
    if (data) { setPartnerProfileMap(prev => ({ ...prev, [user.id]: data })); setPartnerNicknameMap(prev => ({ ...prev, [user.id]: data.nickname || user.id.slice(0, 8) })); }
    else setPartnerNicknameMap(prev => ({ ...prev, [user.id]: user.id.slice(0, 8) }));
  };

  const getNickname = async (userId) => {
    if (!userId) return '未知';
    if (partnerNicknameMap[userId]) return partnerNicknameMap[userId];
    const { data } = await supabase.from('profiles').select('nickname, avatar_url, bio, tags, domain, frame_id').eq('id', userId).maybeSingle();
    if (data) { const name = data.nickname || userId.slice(0, 8); setPartnerNicknameMap(prev => ({ ...prev, [userId]: name })); setPartnerProfileMap(prev => ({ ...prev, [userId]: data })); return name; }
    const fallback = userId.slice(0, 8); setPartnerNicknameMap(prev => ({ ...prev, [userId]: fallback })); return fallback;
  };

  const loadProfileDetail = async (userId) => {
    if (!userId) return; setDetailProfile(null); setDetailScores(null); await getNickname(userId); loadBadge(userId);
    const { data: profile } = await supabase.from('profiles').select('nickname, avatar_url, bio, tags, domain, frame_id').eq('id', userId).maybeSingle();
    if (profile) setDetailProfile(profile); else setDetailProfile({ nickname: userId.slice(0, 8), avatar_url: null, bio: '', tags: [], domain: '绘画', frame_id: 'none' });
    const { data: artworks } = await supabase.from('artworks').select('id').eq('user_id', userId).eq('status', 'settled');
    if (artworks && artworks.length > 0) { const ids = artworks.map(a => a.id); const { data: scoresData } = await supabase.from('scores').select('透视, 结构, 比例, 光影, 色彩, 构成, 完成度').in('artwork_id', ids); if (scoresData && scoresData.length > 0) { const totals = {}; DIMENSIONS.forEach(d => (totals[d] = 0)); scoresData.forEach(s => { DIMENSIONS.forEach(d => { totals[d] += s[d] || 0; }); }); const avg = {}; DIMENSIONS.forEach(d => { avg[d] = Math.round(totals[d] / scoresData.length); }); setDetailScores(avg); } }
  };

  const loadSentRequests = async () => { if (!currentUserId) return; const { data } = await supabase.from('partners').select('*').eq('user_id', currentUserId).order('created_at', { ascending: false }); setSentRequests(data || []); (data || []).forEach(r => getNickname(r.partner_id)); };
  const loadReceivedRequests = async () => { if (!currentUserId) return; const { data } = await supabase.from('partners').select('*').eq('partner_id', currentUserId).eq('status', 'pending'); setReceivedRequests(data || []); (data || []).forEach(r => getNickname(r.user_id)); };
  const loadAcceptedPartners = async () => { if (!currentUserId) return; const { data: asUser } = await supabase.from('partners').select('partner_id').eq('user_id', currentUserId).eq('status', 'accepted'); const { data: asPartner } = await supabase.from('partners').select('user_id').eq('partner_id', currentUserId).eq('status', 'accepted'); const ids = [...(asUser || []).map(r => r.partner_id), ...(asPartner || []).map(r => r.user_id)]; setAcceptedPartners(ids); ids.forEach(id => { getNickname(id); loadBadge(id); }); };

  const refreshUnread = async () => {
    if (!currentUserId || !isMounted.current) return;
    const { data: pendingData } = await supabase.from('partners').select('id').eq('partner_id', currentUserId).eq('status', 'pending');
    const { data: acceptedList } = await supabase.from('partners').select('partner_id, user_id').or(`user_id.eq.${currentUserId},partner_id.eq.${currentUserId}`).eq('status', 'accepted');
    const partnerIds = []; (acceptedList || []).forEach(r => { if (r.user_id === currentUserId) partnerIds.push(r.partner_id); else partnerIds.push(r.user_id); });
    let totalUnread = 0; const unreadMap = {};
    for (const pid of partnerIds) { let query = supabase.from('partner_messages').select('*', { count: 'exact', head: true }).eq('receiver_id', currentUserId).eq('sender_id', pid).eq('is_read', false); if (lastClearTime.current[pid]) query = query.gt('created_at', lastClearTime.current[pid]); const { count } = await query; if (count > 0) { unreadMap[pid] = count; totalUnread += count; } }
    if (isMounted.current) { const pendingTotal = pendingData?.length || 0; setPendingCount(pendingTotal); setPartnerUnreadMap(unreadMap); setUnreadMsgCount(totalUnread); if (onUnreadChange) onUnreadChange(totalUnread + pendingTotal); }
  };

  const findMatch = async () => {
    if (!currentUserId) return;
    setLoading(true); setAlreadyRequested(false); setMessage(''); setMatch(null); setMatchLabel('');
    try {
      const { data: myArtworks } = await supabase.from('artworks').select('id').eq('user_id', currentUserId).eq('status', 'settled');
      if (!myArtworks || myArtworks.length === 0) { showTempMessage('还没有已结算的作品'); setLoading(false); return; }
      const myScores = (await supabase.from('scores').select('透视, 结构, 比例, 光影, 色彩, 构成, 完成度').in('artwork_id', myArtworks.map(a => a.id))).data;
      if (!myScores || myScores.length === 0) { showTempMessage('作品还没有评分'); setLoading(false); return; }
      const myAvg = {}; DIMENSIONS.forEach(d => (myAvg[d] = 0));
      myScores.forEach(s => { DIMENSIONS.forEach(d => { myAvg[d] += s[d] || 0; }); });
      DIMENSIONS.forEach(d => { myAvg[d] = Math.round(myAvg[d] / myScores.length); });
      let myBest = DIMENSIONS[0], myWorst = DIMENSIONS[0];
      DIMENSIONS.forEach(d => { if (myAvg[d] > myAvg[myBest]) myBest = d; if (myAvg[d] < myAvg[myWorst]) myWorst = d; });

      const { data: allArtworks } = await supabase.from('artworks').select('user_id, id').eq('status', 'settled').neq('user_id', currentUserId);
      if (!allArtworks || allArtworks.length === 0) { showTempMessage('暂无其他画友'); setLoading(false); return; }
      const { data: existingPartners } = await supabase.from('partners').select('user_id, partner_id').or(`user_id.eq.${currentUserId},partner_id.eq.${currentUserId}`);
      const existingIds = new Set(); (existingPartners || []).forEach(r => { existingIds.add(r.user_id); existingIds.add(r.partner_id); });
      const uniqueUserIds = [...new Set(allArtworks.map(a => a.user_id))];

      const candidates = [];
      for (const otherId of uniqueUserIds) {
        if (existingIds.has(otherId)) continue;
        const otherArtworkIds = allArtworks.filter(a => a.user_id === otherId).map(a => a.id);
        const otherScores = (await supabase.from('scores').select('透视, 结构, 比例, 光影, 色彩, 构成, 完成度').in('artwork_id', otherArtworkIds)).data;
        if (!otherScores || otherScores.length === 0) continue;
        const otherAvg = {}; DIMENSIONS.forEach(d => (otherAvg[d] = 0));
        otherScores.forEach(s => { DIMENSIONS.forEach(d => { otherAvg[d] += s[d] || 0; }); });
        DIMENSIONS.forEach(d => { otherAvg[d] = Math.round(otherAvg[d] / otherScores.length); });
        let otherBest = DIMENSIONS[0], otherWorst = DIMENSIONS[0];
        DIMENSIONS.forEach(d => { if (otherAvg[d] > otherAvg[otherBest]) otherBest = d; if (otherAvg[d] < otherAvg[otherWorst]) otherWorst = d; });
        const totalScore = DIMENSIONS.reduce((sum, d) => sum + myAvg[d] + otherAvg[d], 0);
        const bothWays = otherWorst === myBest && otherBest === myWorst;
        const oneWay = otherWorst === myBest || otherBest === myWorst;
        candidates.push({ id: otherId, otherAvg, otherBest, otherWorst, totalScore, bothWays, oneWay });
      }

      if (candidates.length === 0) { showTempMessage('没有找到合适的搭子'); setLoading(false); return; }

      const bothWayList = candidates.filter(c => c.bothWays).sort((a, b) => b.totalScore - a.totalScore);
      if (bothWayList.length > 0) {
        const c = bothWayList[0]; setMatch(c.id); setMatchLabel('🌟 完美互补搭子');
        await getNickname(c.id); loadBadge(c.id); const { data: existingReq } = await supabase.from('partners').select('id').eq('user_id', currentUserId).eq('partner_id', c.id).maybeSingle(); setAlreadyRequested(!!existingReq);
        setLoading(false); return;
      }

      const oneWayList = candidates.filter(c => c.oneWay).sort((a, b) => b.totalScore - a.totalScore);
      if (oneWayList.length > 0) {
        const c = oneWayList[0]; setMatch(c.id); setMatchLabel('🤝 单向互补搭子');
        await getNickname(c.id); loadBadge(c.id); const { data: existingReq } = await supabase.from('partners').select('id').eq('user_id', currentUserId).eq('partner_id', c.id).maybeSingle(); setAlreadyRequested(!!existingReq);
        setLoading(false); return;
      }

      const top = candidates.sort((a, b) => b.totalScore - a.totalScore)[0];
      setMatch(top.id); setMatchLabel('💬 综合匹配搭子');
      await getNickname(top.id); loadBadge(top.id); const { data: existingReq } = await supabase.from('partners').select('id').eq('user_id', currentUserId).eq('partner_id', top.id).maybeSingle(); setAlreadyRequested(!!existingReq);
    } catch (err) { showTempMessage('查找失败'); }
    setLoading(false);
  };

  const sendRequest = async () => {
    if (!currentUserId || !match) return;
    if (!isVipUser) {
      if (todayRequestCount >= DAILY_FREE_LIMIT) { showTempMessage(`❌ 今日匹配次数已用完（${DAILY_FREE_LIMIT}次/天）`); return; }
      const { error } = await supabase.from('partners').insert({ user_id: currentUserId, partner_id: match, status: 'pending' });
      if (!error) { setTodayRequestCount(c => c + 1); showTempMessage(`✅ 搭子请求已发送！（今日已用 ${todayRequestCount + 1}/${DAILY_FREE_LIMIT} 次）`); setAlreadyRequested(true); } else showTempMessage('❌ 发送失败');
    } else {
      const { error } = await supabase.from('partners').insert({ user_id: currentUserId, partner_id: match, status: 'pending' });
      if (!error) { showTempMessage('✅ 搭子请求已发送！(VIP不限次数)'); setAlreadyRequested(true); } else showTempMessage('❌ 发送失败');
    }
  };

  const cancelRequest = async (requestId) => {
    if (!window.confirm('确定取消这个请求吗？')) return;
    const { error } = await supabase.from('partners').delete().eq('id', requestId);
    if (!error) { showTempMessage('✅ 请求已取消'); loadSentRequests(); }
  };

  const respondRequest = async (requestId, accept) => { await supabase.from('partners').update({ status: accept ? 'accepted' : 'rejected' }).eq('id', requestId); loadReceivedRequests(); loadAcceptedPartners(); };

  const removePartner = async (partnerId) => {
    if (!window.confirm('确定解除搭子关系吗？')) return;
    await supabase.from('partners').delete().or(`and(user_id.eq.${currentUserId},partner_id.eq.${partnerId}),and(user_id.eq.${partnerId},partner_id.eq.${currentUserId})`);
    if (selectedPartner === partnerId) setSelectedPartner(null); loadAcceptedPartners(); const newMap = { ...partnerUnreadMap }; delete newMap[partnerId]; setPartnerUnreadMap(newMap);
  };

  const handleTouchStart = (id, e) => { touchStartX.current = e.touches ? e.touches[0].clientX : e.clientX; touchCurrentX.current = e.touches ? e.touches[0].clientX : e.clientX; setIsDragging(true); setSwipedPartnerId(id); };
  const handleTouchMove = (id, e) => { if (!isDragging || swipedPartnerId !== id) return; touchCurrentX.current = e.touches ? e.touches[0].clientX : e.clientX; const diff = touchCurrentX.current - touchStartX.current; if (diff < 0) setSwipeOffset(diff); };
  const handleTouchEnd = () => { setIsDragging(false); if (swipeOffset < -80 && swipedPartnerId) removePartner(swipedPartnerId); setSwipeOffset(0); setSwipedPartnerId(null); };

  const openChat = async (partnerId) => {
    isChatting.current = true; await getNickname(partnerId); loadBadge(partnerId); setSelectedPartner(partnerId); lastClearTime.current[partnerId] = new Date().toISOString();
    const newMap = { ...partnerUnreadMap }; delete newMap[partnerId]; setPartnerUnreadMap(newMap); const newTotal = Object.values(newMap).reduce((sum, c) => sum + c, 0); setUnreadMsgCount(newTotal);
    if (onUnreadChange) onUnreadChange(newTotal + pendingCount);
    supabase.from('partner_messages').update({ is_read: true }).eq('receiver_id', currentUserId).eq('sender_id', partnerId).eq('is_read', false).then(() => {}).catch(() => {});
  };

  const closeChat = () => {
    const partnerId = selectedPartner; if (partnerId) lastClearTime.current[partnerId] = new Date().toISOString();
    setSelectedPartner(null); isChatting.current = false;
    if (partnerId && currentUserId) { supabase.from('partner_messages').update({ is_read: true }).eq('receiver_id', currentUserId).eq('sender_id', partnerId).eq('is_read', false).then(() => {}).catch(() => {}); }
    setTimeout(() => refreshUnread(), 300); loadAcceptedPartners();
  };

  const loadMessages = async (partnerId) => {
    if (!currentUserId || !partnerId) return;
    const { data, error } = await supabase.from('partner_messages').select('*').or(`and(sender_id.eq.${currentUserId},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${currentUserId})`).order('created_at', { ascending: true });
    if (!error && isMounted.current) { setChatMessages(data || []); if (data && data.length > 0) lastClearTime.current[partnerId] = data[data.length - 1].created_at; setTimeout(() => chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 200); }
  };

  const sendMessage = async () => { if (!newMessage.trim() || !currentUserId || !selectedPartner) return; const { error } = await supabase.from('partner_messages').insert({ sender_id: currentUserId, receiver_id: selectedPartner, message: newMessage.trim(), message_type: 'text' }); if (error) { showTempMessage('发送失败'); return; } setNewMessage(''); loadMessages(selectedPartner); };

  const handleImageSelect = async (e) => {
    const file = e.target.files?.[0]; if (!file) return; if (file.size > 5 * 1024 * 1024) { showTempMessage('图片不能超过 5MB'); return; }
    setUploadingImage(true); setMessage('');
    try { const ext = file.name.split('.').pop(); const fileName = `chat_${currentUserId}_${Date.now()}.${ext}`; const { error: uploadError } = await supabase.storage.from('chat-images').upload(fileName, file); if (uploadError) throw uploadError; const { data: publicData } = supabase.storage.from('chat-images').getPublicUrl(fileName); const { error: insertError } = await supabase.from('partner_messages').insert({ sender_id: currentUserId, receiver_id: selectedPartner, message: '[图片]', message_type: 'image', image_url: publicData.publicUrl }); if (insertError) throw insertError; loadMessages(selectedPartner); }
    catch (err) { showTempMessage('发送图片失败: ' + err.message); } finally { setUploadingImage(false); if (fileInputRef.current) fileInputRef.current.value = ''; }
  };

  const handleEmojiUpload = async (e) => {
    const file = e.target.files?.[0]; if (!file) return; const ext = file.name.split('.').pop().toLowerCase(); if (!['png', 'gif', 'jpg', 'jpeg', 'webp'].includes(ext)) { showTempMessage('仅支持 png、gif、jpg 格式'); return; } if (file.size > 2 * 1024 * 1024) { showTempMessage('表情不能超过 2MB'); return; }
    setUploadingEmoji(true); setMessage('');
    try { const fileName = `emoji_${currentUserId}_${Date.now()}.${ext}`; const { error: uploadError } = await supabase.storage.from('user-emojis').upload(fileName, file); if (uploadError) throw uploadError; const { data: publicData } = supabase.storage.from('user-emojis').getPublicUrl(fileName); const newEmoji = { url: publicData.publicUrl, id: Date.now() }; const updated = [...customEmojis, newEmoji]; setCustomEmojis(updated); localStorage.setItem('custom_emojis', JSON.stringify(updated)); try { await supabase.from('profiles').upsert({ id: currentUserId, custom_emojis: updated, updated_at: new Date().toISOString() }); } catch (_) {} } catch (err) { showTempMessage('上传表情失败: ' + err.message); } finally { setUploadingEmoji(false); if (emojiFileRef.current) emojiFileRef.current.value = ''; }
  };

  const deleteCustomEmoji = async (emojiId) => { const updated = customEmojis.filter(e => e.id !== emojiId); setCustomEmojis(updated); const updatedFav = favoriteEmojis.filter(e => e.id !== emojiId); setFavoriteEmojis(updatedFav); localStorage.setItem('favorite_emojis', JSON.stringify(updatedFav)); localStorage.setItem('custom_emojis', JSON.stringify(updated)); try { await supabase.from('profiles').upsert({ id: currentUserId, custom_emojis: updated, updated_at: new Date().toISOString() }); } catch (_) {} };
  const toggleFavorite = (emoji) => { setFavoriteEmojis(prev => { const exists = prev.some(f => f.url === emoji.url); const updated = exists ? prev.filter(f => f.url !== emoji.url) : [...prev, emoji]; localStorage.setItem('favorite_emojis', JSON.stringify(updated)); return updated; }); };
  const insertEmoji = (emoji) => { setNewMessage(prev => prev + emoji); };
  const sendCustomEmoji = async (emojiUrl) => { if (!currentUserId || !selectedPartner) return; const { error } = await supabase.from('partner_messages').insert({ sender_id: currentUserId, receiver_id: selectedPartner, message: '[表情]', message_type: 'image', image_url: emojiUrl }); if (!error) { setShowEmoji(false); setEmojiTab('preset'); loadMessages(selectedPartner); } };

  const tabStyle = (t) => ({ flex: 1, padding: '10px 0', textAlign: 'center', background: tab === t ? '#4a90d9' : '#e8e8e8', color: tab === t ? 'white' : '#333', border: 'none', fontSize: 13, cursor: 'pointer', position: 'relative' });
  const redDotStyle = { position: 'absolute', top: 2, right: 2, background: '#d9534f', color: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 };
  const renderOnlineDot = (userId, size = 12) => (<div style={{ width: size, height: size, borderRadius: '50%', background: isOnline(userId) ? '#4caf50' : '#bdbdbd', border: '2px solid white', position: 'absolute', bottom: 0, right: 0 }} />);

  // ===== 个人主页 =====
  if (viewingHomepage) return (<UserHomePage userId={viewingHomepage} currentUserId={currentUserId} onBack={() => setViewingHomepage(null)} onStartChat={() => { const pid = viewingHomepage; setViewingHomepage(null); setTimeout(() => openChat(pid), 100); }} />);

  // ===== 资料卡弹窗 =====
  if (viewPartnerDetail) {
    const p = detailProfile || partnerProfileMap[viewPartnerDetail] || {}; const s = detailScores; const displayName = partnerNicknameMap[viewPartnerDetail] || p.nickname || '加载中...'; const tags = Array.isArray(p.tags) ? p.tags : [];
    return (<div style={{ padding: '10px' }}><button onClick={() => { setViewPartnerDetail(null); setDetailProfile(null); setDetailScores(null); }} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: '#4a90d9' }}>← 返回</button><div style={{ background: 'linear-gradient(135deg, #4a90d9, #357abd)', borderRadius: 12, padding: '20px 15px', marginBottom: 15, color: 'white', textAlign: 'center' }}><Avatar userId={viewPartnerDetail} size={70} profile={detailProfile || partnerProfileMap[viewPartnerDetail]} /><div style={{ marginTop: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>{renderSmallBadges(viewPartnerDetail)}</div><h3 style={{ marginTop: 4 }}>{displayName}</h3><div style={{ fontSize: 12, opacity: 0.8, marginTop: 4 }}>ID: {viewPartnerDetail?.slice(0, 8)}...</div>{p.domain && <div style={{ fontSize: 12, opacity: 0.8, marginTop: 2 }}>领域：{p.domain}</div>}</div>{p.bio && (<div style={{ padding: '12px 15px', background: '#fff', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}><div style={{ fontSize: 13, color: '#999', marginBottom: 4 }}>简介</div><div style={{ fontSize: 14, color: '#333' }}>{p.bio}</div></div>)}{tags.length > 0 && (<div style={{ padding: '12px 15px', background: '#fff', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}><div style={{ fontSize: 13, color: '#999', marginBottom: 8 }}>创作标签</div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{tags.map((t, i) => (<span key={i} style={{ padding: '4px 12px', background: '#f0f8ff', borderRadius: 12, fontSize: 13, color: '#4a90d9' }}>{t}</span>))}</div></div>)}{s ? (<div style={{ padding: '12px 15px', background: '#fff', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}><div style={{ fontSize: 13, color: '#999', marginBottom: 8 }}>七维能力</div><div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{DIMENSIONS.map(d => (<span key={d} style={{ padding: '4px 10px', borderRadius: 8, fontSize: 13, background: s[d] >= 70 ? '#e8f5e9' : s[d] >= 40 ? '#fff8e1' : '#ffebee', color: s[d] >= 70 ? '#2e7d32' : s[d] >= 40 ? '#e65100' : '#c62828', fontWeight: 'bold' }}>{d}: {s[d]}</span>))}</div></div>) : (<div style={{ padding: '12px 15px', background: '#fff', borderRadius: 12, marginBottom: 10, boxShadow: '0 1px 3px rgba(0,0,0,0.05)', textAlign: 'center', color: '#999', fontSize: 13 }}>暂无能力数据</div>)}</div>);
  }

  // ==================== 聊天界面 ====================
  if (selectedPartner) {
    const partnerName = partnerNicknameMap[selectedPartner] || selectedPartner?.slice(0, 8) || '加载中...';
    return (<div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 200px)' }}>
      <div style={{ display: 'flex', alignItems: 'center', padding: '12px 10px', borderBottom: '1px solid #eee', background: '#fff' }}><button onClick={closeChat} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', marginRight: 10, color: '#333' }}>‹</button><div onClick={() => { closeChat(); setTimeout(() => setViewingHomepage(selectedPartner), 100); }} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center' }}><div style={{ position: 'relative' }}><Avatar userId={selectedPartner} size={36} profile={partnerProfileMap[selectedPartner]} />{renderOnlineDot(selectedPartner, 10)}</div><div style={{ marginLeft: 10 }}><div style={{ fontWeight: 'bold', fontSize: 15 }}>{partnerName} {renderSmallBadges(selectedPartner)}</div><div style={{ fontSize: 11, color: isOnline(selectedPartner) ? '#4caf50' : '#999' }}>{isOnline(selectedPartner) ? '● 在线' : '○ 离线'}</div></div></div></div>
      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 15px', background: '#f5f5f5' }}>{chatMessages.length === 0 && <div style={{ textAlign: 'center', color: '#999', marginTop: 40, fontSize: 14 }}>开始聊天吧 👋</div>}{chatMessages.map(msg => { const isMe = msg.sender_id === currentUserId; if (msg.message_type === 'image' && msg.image_url) return (<div key={msg.id} style={{ marginBottom: 12, display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start' }}><img src={msg.image_url} alt="聊天图片" style={{ maxWidth: '70%', maxHeight: 200, borderRadius: 12, cursor: 'pointer', objectFit: 'cover' }} onClick={() => setPreviewImage(msg.image_url)} /><div style={{ fontSize: 11, color: '#bbb', marginTop: 2 }}>{new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div></div>); return <ChatBubble key={msg.id} content={msg.message} isMine={isMe} time={new Date(msg.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} senderId={msg.sender_id} />; })}<div ref={chatEndRef} /></div>
      {uploadingImage && <div style={{ padding: '6px 16px', background: '#fff3e0', fontSize: 12, color: '#e65100', textAlign: 'center' }}>⏳ 正在发送图片...</div>}
      {previewImage && (<div onClick={() => setPreviewImage(null)} style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}><img src={previewImage} alt="预览" onClick={e => e.stopPropagation()} style={{ maxWidth: '95%', maxHeight: '90vh', objectFit: 'contain', borderRadius: 8 }} /><div style={{ position: 'absolute', top: 20, right: 20, color: 'white', fontSize: 28, width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(255,255,255,0.2)', cursor: 'pointer' }} onClick={() => setPreviewImage(null)}>✕</div><div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.5)', fontSize: 12, textAlign: 'center' }}>点击空白处关闭</div></div>)}
      {showEmoji && (<div style={{ padding: '10px', background: '#fff', borderTop: '1px solid #eee', display: 'flex', flexDirection: 'column', maxHeight: 240, overflowY: 'auto' }}><div style={{ display: 'flex', gap: 0, marginBottom: 10, borderRadius: 8, overflow: 'hidden', border: '1px solid #ddd' }}>{[{ key: 'preset', label: '😊 预设' }, { key: 'custom', label: '🎨 我的' }, { key: 'favorite', label: '❤️ 喜欢' }].map(t => (<button key={t.key} onClick={() => setEmojiTab(t.key)} style={{ flex: 1, padding: '6px 0', fontSize: 12, background: emojiTab === t.key ? '#4a90d9' : '#fff', color: emojiTab === t.key ? '#fff' : '#333', border: 'none', cursor: 'pointer', fontWeight: emojiTab === t.key ? 'bold' : 'normal' }}>{t.label}</button>))}</div>{emojiTab === 'preset' && <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>{DEFAULT_EMOJIS.map((emoji, i) => (<span key={i} onClick={() => insertEmoji(emoji)} style={{ fontSize: 24, cursor: 'pointer', padding: 2 }}>{emoji}</span>))}</div>}{emojiTab === 'custom' && (<><div style={{ textAlign: 'right', marginBottom: 8 }}><label style={{ background: '#5cb85c', color: 'white', borderRadius: 12, padding: '4px 12px', fontSize: 12, cursor: 'pointer' }}>{uploadingEmoji ? '⏳...' : '+ 上传表情'}<input type="file" accept="image/png,image/gif,image/jpg,image/jpeg,image/webp" ref={emojiFileRef} onChange={handleEmojiUpload} style={{ display: 'none' }} disabled={uploadingEmoji} /></label></div>{customEmojis.length === 0 ? <div style={{ textAlign: 'center', color: '#999', fontSize: 13, padding: 10 }}>还没有自定义表情</div> : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{customEmojis.map(emoji => { const isFav = favoriteEmojis.some(f => f.url === emoji.url); return (<div key={emoji.id} style={{ position: 'relative' }}><img src={emoji.url} alt="表情" onClick={() => sendCustomEmoji(emoji.url)} style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 8, cursor: 'pointer' }} /><button onClick={(e) => { e.stopPropagation(); toggleFavorite(emoji); }} style={{ position: 'absolute', top: -4, left: -4, width: 18, height: 18, borderRadius: '50%', background: isFav ? '#f0ad4e' : '#e0e0e0', border: 'none', fontSize: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: isFav ? '#fff' : '#666' }}>{isFav ? '★' : '☆'}</button><button onClick={(e) => { e.stopPropagation(); deleteCustomEmoji(emoji.id); }} style={{ position: 'absolute', top: -4, right: -4, width: 18, height: 18, borderRadius: '50%', background: '#d9534f', color: 'white', border: 'none', fontSize: 10, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button></div>); })}</div>}</>)}{emojiTab === 'favorite' && (favoriteEmojis.length === 0 ? <div style={{ textAlign: 'center', color: '#999', fontSize: 13, padding: 10 }}>还没有收藏的表情<br />在"我的"表情中点 ☆ 收藏</div> : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{favoriteEmojis.map(emoji => (<img key={emoji.id || emoji.url} src={emoji.url} alt="收藏表情" onClick={() => sendCustomEmoji(emoji.url)} style={{ width: 56, height: 56, objectFit: 'contain', borderRadius: 8, cursor: 'pointer' }} />))}</div>)}</div>)}
      <div style={{ display: 'flex', padding: '10px', borderTop: '1px solid #eee', background: '#fff', alignItems: 'center', gap: 6 }}><button onClick={() => { setShowEmoji(!showEmoji); setEmojiTab('preset'); }} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', padding: 4 }}>😊</button><label style={{ background: 'none', border: 'none', fontSize: 20, cursor: uploadingImage ? 'default' : 'pointer', padding: 4, opacity: uploadingImage ? 0.5 : 1 }}>📷<input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageSelect} style={{ display: 'none' }} disabled={uploadingImage} /></label><input value={newMessage} onChange={e => setNewMessage(e.target.value)} onKeyPress={e => e.key === 'Enter' && sendMessage()} placeholder="输入消息..." style={{ flex: 1, padding: '10px 14px', borderRadius: 20, border: '1px solid #ddd', outline: 'none', fontSize: 14 }} /><button onClick={sendMessage} disabled={!newMessage.trim()} style={{ width: 40, height: 40, borderRadius: '50%', background: newMessage.trim() ? '#95ec69' : '#ccc', color: 'white', border: 'none', fontSize: 18, cursor: newMessage.trim() ? 'pointer' : 'default', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>↑</button></div>
    </div>);
  }

  // ===== 主界面 =====
  return (<div style={{ padding: '0 10px' }}>
    <h3>搭子</h3>
    <div style={{ display: 'flex', marginBottom: 15, borderRadius: 8, overflow: 'hidden' }}><button style={tabStyle('find')} onClick={() => setTab('find')}>🎯 找搭子</button><button style={tabStyle('sent')} onClick={() => setTab('sent')}>📤 已发送</button><button style={tabStyle('received')} onClick={() => setTab('received')}>📥 收到的{pendingCount > 0 && <span style={redDotStyle}>{pendingCount > 99 ? '99+' : pendingCount}</span>}</button><button style={tabStyle('chat')} onClick={() => setTab('chat')}>💬 消息{unreadMsgCount > 0 && <span style={redDotStyle}>{unreadMsgCount > 99 ? '99+' : unreadMsgCount}</span>}</button></div>
    {message && <div style={{ padding: 8, marginBottom: 10, borderRadius: 4, fontSize: 13, background: message.includes('✅') ? '#e8f5e9' : '#fff3e0', color: message.includes('✅') ? '#2e7d32' : '#e65100' }}>{message}</div>}

    {tab === 'find' && (<div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingTop: 20 }}>
      <div onClick={findMatch} style={{ width: 100, height: 100, borderRadius: '50%', background: loading ? '#ccc' : 'linear-gradient(135deg, #4a90d9, #357abd)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: loading ? 'default' : 'pointer', boxShadow: loading ? 'none' : '0 4px 15px rgba(74,144,217,0.3)', marginBottom: 12 }}><span style={{ fontSize: 36 }}>{loading ? '⏳' : '🎯'}</span></div>
      <p style={{ fontSize: 14, color: '#666', marginBottom: 4 }}>{loading ? '正在寻找...' : '点击寻找搭子'}</p>
      <p style={{ fontSize: 12, color: '#999', marginBottom: 8 }}>三层降级匹配</p>
      <p style={{ fontSize: 13, color: isVipUser ? '#f0ad4e' : '#8D6E63', marginBottom: 4, fontWeight: 'bold' }}>{isVipUser ? '👑 VIP · 不限次数' : `今日剩余 ${DAILY_FREE_LIMIT - todayRequestCount}/${DAILY_FREE_LIMIT} 次`}</p>
      {match && (<div style={{ marginTop: 20, padding: 20, background: '#fff', borderRadius: 16, boxShadow: '0 2px 10px rgba(0,0,0,0.08)', textAlign: 'center', width: '100%' }}>
        <div style={{ fontSize: 18, marginBottom: 8 }}>{matchLabel}</div>
        <div onClick={() => { loadProfileDetail(match); setViewPartnerDetail(match); }} style={{ cursor: 'pointer' }}><Avatar userId={match} size={70} profile={partnerProfileMap[match]} /><div style={{ marginTop: 4 }}>{renderSmallBadges(match)}</div><p style={{ fontWeight: 'bold', fontSize: 16, marginTop: 4, color: '#333' }}>{partnerNicknameMap[match] || '加载中...'}</p></div>
        <div style={{ display: 'flex', gap: 10, marginTop: 12, justifyContent: 'center' }}><button onClick={sendRequest} disabled={alreadyRequested} style={{ padding: '8px 20px', borderRadius: 20, fontSize: 14, background: alreadyRequested ? '#ccc' : '#5cb85c', color: 'white', border: 'none', cursor: alreadyRequested ? 'default' : 'pointer' }}>{alreadyRequested ? '✅ 已发送' : '🤝 发送请求'}</button><button onClick={() => { setMatch(null); setMatchLabel(''); findMatch(); }} style={{ padding: '8px 20px', borderRadius: 20, fontSize: 14, background: '#4a90d9', color: 'white', border: 'none', cursor: 'pointer' }}>🔄 再找</button></div>
      </div>)}
    </div>)}

    {tab === 'sent' && (<div>{sentRequests.length === 0 ? <p style={{ color: '#999', textAlign: 'center', padding: 30 }}>暂无已发送的请求</p> : sentRequests.map(req => (<div key={req.id} style={{ padding: 12, background: '#fff', borderRadius: 8, marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}><div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }} onClick={() => { loadProfileDetail(req.partner_id); setViewPartnerDetail(req.partner_id); }}><Avatar userId={req.partner_id} size={36} profile={partnerProfileMap[req.partner_id]} /><span>{partnerNicknameMap[req.partner_id] || req.partner_id.slice(0, 8)}...{renderSmallBadges(req.partner_id)}</span></div><div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontSize: 12, color: req.status === 'accepted' ? '#5cb85c' : req.status === 'rejected' ? '#d9534f' : '#f0ad4e' }}>{req.status === 'accepted' ? '✅ 已接受' : req.status === 'rejected' ? '❌ 已拒绝' : '⏳ 待处理'}</span>{req.status === 'pending' && (<button onClick={(e) => { e.stopPropagation(); cancelRequest(req.id); }} style={{ padding: '3px 8px', borderRadius: 10, fontSize: 11, background: '#d9534f', color: '#fff', border: 'none', cursor: 'pointer' }}>取消</button>)}</div></div>))}</div>)}

    {tab === 'received' && (<div>{receivedRequests.length === 0 ? <p style={{ color: '#999', textAlign: 'center', padding: 30 }}>暂无收到的请求</p> : receivedRequests.map(req => (<div key={req.id} style={{ padding: 12, background: '#fff', borderRadius: 8, marginBottom: 8 }}><div style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }} onClick={() => { loadProfileDetail(req.user_id); setViewPartnerDetail(req.user_id); }}><Avatar userId={req.user_id} size={36} profile={partnerProfileMap[req.user_id]} /><span style={{ flex: 1, fontWeight: 'bold' }}>{partnerNicknameMap[req.user_id] || req.user_id.slice(0, 8)}...{renderSmallBadges(req.user_id)}</span></div><div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button onClick={() => respondRequest(req.id, true)} style={{ flex: 1, padding: 8, background: '#5cb85c', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>✅ 接受</button><button onClick={() => respondRequest(req.id, false)} style={{ flex: 1, padding: 8, background: '#d9534f', color: 'white', border: 'none', borderRadius: 6, cursor: 'pointer' }}>❌ 拒绝</button></div></div>))}</div>)}

    {tab === 'chat' && (<div>{acceptedPartners.length === 0 ? <p style={{ color: '#999', textAlign: 'center', padding: 30 }}>还没有搭子，先去寻找搭子吧！</p> : acceptedPartners.map(id => (<div key={id} onClick={() => openChat(id)} onTouchStart={(e) => handleTouchStart(id, e)} onTouchMove={(e) => handleTouchMove(id, e)} onTouchEnd={handleTouchEnd} onMouseDown={(e) => handleTouchStart(id, e)} onMouseMove={(e) => handleTouchMove(id, e)} onMouseUp={handleTouchEnd} onMouseLeave={handleTouchEnd} style={{ padding: 12, background: '#fff', borderRadius: 8, marginBottom: 8, display: 'flex', alignItems: 'center', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.05)', transform: swipedPartnerId === id ? `translateX(${swipeOffset}px)` : 'none', transition: swipedPartnerId === id ? 'none' : 'transform 0.3s', position: 'relative', overflow: 'hidden', userSelect: 'none' }}>{swipedPartnerId === id && swipeOffset < -30 && <div style={{ position: 'absolute', right: 0, top: 0, height: '100%', width: 80, background: '#d9534f', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontSize: 13, fontWeight: 'bold', borderRadius: '0 8px 8px 0' }}>解除</div>}<div style={{ display: 'flex', alignItems: 'center', flex: 1 }}><div style={{ position: 'relative' }}><Avatar userId={id} size={44} profile={partnerProfileMap[id]} />{renderOnlineDot(id)}</div><div style={{ marginLeft: 10, flex: 1 }}><div style={{ fontWeight: 'bold', fontSize: 15 }}>{partnerNicknameMap[id] || id.slice(0, 8)}...{renderSmallBadges(id)}</div><div style={{ fontSize: 12, color: isOnline(id) ? '#4caf50' : '#999' }}>{isOnline(id) ? '● 在线' : '○ 离线'}{partnerUnreadMap[id] > 0 && ` · 💬 ${partnerUnreadMap[id]}条新消息`}</div></div>{partnerUnreadMap[id] > 0 && <span style={{ background: '#d9534f', color: '#fff', borderRadius: '50%', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 'bold', marginLeft: 8, flexShrink: 0 }}>{partnerUnreadMap[id] > 99 ? '99+' : partnerUnreadMap[id]}</span>}</div></div>))}</div>)}
  </div>);
}

export default Match;
