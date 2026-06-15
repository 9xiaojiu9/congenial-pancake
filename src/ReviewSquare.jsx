import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient.js';
import { COMMUNITY_REPORT_THRESHOLD } from './aiConfig.js';
import { toast } from 'react-hot-toast';

const DIMENSIONS = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];
const DIMENSION_MAP = {
  '透视': 'perspective', '结构': 'structure', '比例': 'proportion',
  '光影': 'light', '色彩': 'color', '构成': 'composition', '完成度': 'completeness',
};
const PAGE_SIZE = 20;

function ReviewSquare() {
  const [tab, setTab] = useState('pending');
  const [artworks, setArtworks] = useState([]);
  const [selectedArtwork, setSelectedArtwork] = useState(null);
  const [scores, setScores] = useState({
    透视: 50, 结构: 50, 比例: 50, 光影: 50,
    色彩: 50, 构成: 50, 完成度: 50,
  });
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [alreadyScored, setAlreadyScored] = useState(false);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [alreadyReported, setAlreadyReported] = useState(false);
  const [reportCount, setReportCount] = useState(0);
  const [alreadyReportedAI, setAlreadyReportedAI] = useState(false);
  const [aiReportCount, setAiReportCount] = useState(0);

  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [favorited, setFavorited] = useState(false);
  const [favCount, setFavCount] = useState(0);
  const [settledScores, setSettledScores] = useState(null);
  const [settledScoreCount, setSettledScoreCount] = useState(0);

  const [zoomImage, setZoomImage] = useState(null);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const lastDistance = useRef(null);
  const lastPos = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    getCurrentUser();
  }, []);

  useEffect(() => {
    if (tab === 'pending') {
      loadArtworks(true);
    } else {
      loadArtworks(true);
    }
  }, [tab, currentUserId]);

  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUserId(user?.id || null);
  };

  // ========== 加载作品 ==========

  const loadArtworks = async (reset = false) => {
    if (reset) {
      setArtworks([]);
      setHasMore(true);
      setLoading(true);
    }

    try {
      const statusFilter = tab === 'pending' ? 'pending' : 'settled';
      const from = reset ? 0 : artworks.length;
      const to = from + PAGE_SIZE - 1;

      const { data, error } = await supabase
        .from('artworks')
        .select('id, user_id, status, ai_status, ai_probability, upload_time, extended_count, image_url, thumb_url, thumb_base64, image_base64')
        .eq('status', statusFilter)
        .order('upload_time', { ascending: false })
        .range(from, to);

      if (error) throw error;

      if (data && data.length > 0) {
        if (reset) {
          setArtworks(data);
        } else {
          setArtworks(prev => [...prev, ...data]);
        }
        setHasMore(data.length === PAGE_SIZE);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error('加载作品失败:', err);
    }
    setLoading(false);
    setLoadingMore(false);
  };

  const handleScroll = (e) => {
    const el = e.target;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 200 && hasMore && !loadingMore && !loading) {
      setLoadingMore(true);
      loadArtworks(false);
    }
  };

  // ========== 选择作品 ==========

  const handleSelectArtwork = async (aw) => {
    const { data: fullAw } = await supabase
      .from('artworks')
      .select('*')
      .eq('id', aw.id)
      .single();

    if (!fullAw) return;

    setSelectedArtwork(fullAw);
    setScores({ 透视: 50, 结构: 50, 比例: 50, 光影: 50, 色彩: 50, 构成: 50, 完成度: 50 });
    setMessage('');
    setSubmitting(false);

    if (currentUserId) {
      const { data } = await supabase.from('scores').select('id').eq('artwork_id', fullAw.id).eq('user_id', currentUserId).maybeSingle();
      setAlreadyScored(!!data);
      const { data: rd } = await supabase.from('reports').select('id').eq('artwork_id', fullAw.id).eq('reporter_id', currentUserId).maybeSingle();
      setAlreadyReported(!!rd);
      const { data: aiRd } = await supabase.from('ai_reports').select('id').eq('artwork_id', fullAw.id).eq('user_id', currentUserId).maybeSingle();
      setAlreadyReportedAI(!!aiRd);

      const { data: likeData } = await supabase.from('work_likes').select('id').eq('artwork_id', fullAw.id).eq('user_id', currentUserId).maybeSingle();
      setLiked(!!likeData);
      const { data: favData } = await supabase.from('favorites').select('id').eq('artwork_id', fullAw.id).eq('user_id', currentUserId).maybeSingle();
      setFavorited(!!favData);
    } else {
      setAlreadyScored(false); setAlreadyReported(false); setAlreadyReportedAI(false);
      setLiked(false); setFavorited(false);
    }

    const { count: rc } = await supabase.from('reports').select('*', { count: 'exact', head: true }).eq('artwork_id', fullAw.id);
    setReportCount(rc || 0);
    const { count: aic } = await supabase.from('ai_reports').select('*', { count: 'exact', head: true }).eq('artwork_id', fullAw.id);
    setAiReportCount(aic || 0);

    const { count: lc } = await supabase.from('work_likes').select('*', { count: 'exact', head: true }).eq('artwork_id', fullAw.id);
    setLikeCount(lc || 0);
    const { count: fc } = await supabase.from('favorites').select('*', { count: 'exact', head: true }).eq('artwork_id', fullAw.id);
    setFavCount(fc || 0);

    // 加载已结算作品的七维评分
    if (fullAw.status === 'settled') {
      const { data: scoresData } = await supabase
        .from('scores')
        .select('透视, 结构, 比例, 光影, 色彩, 构成, 完成度')
        .eq('artwork_id', fullAw.id);
      if (scoresData && scoresData.length > 0) {
        const avg = {};
        DIMENSIONS.forEach(d => {
          const sum = scoresData.reduce((acc, s) => acc + (s[d] || 0), 0);
          avg[d] = Math.round(sum / scoresData.length);
        });
        setSettledScores(avg);
        setSettledScoreCount(scoresData.length);
      } else {
        setSettledScores(null);
        setSettledScoreCount(0);
      }
    } else {
      setSettledScores(null);
      setSettledScoreCount(0);
    }
  };

  const handleScoreChange = (dim, value) => setScores(prev => ({ ...prev, [dim]: Number(value) }));

  // ========== 提交评分 ==========
  const submitScore = async () => {
    if (!selectedArtwork || submitting) return;
    setSubmitting(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setMessage('请先登录'); setSubmitting(false); return; }
    try {
      const { error } = await supabase.from('scores').insert({ artwork_id: selectedArtwork.id, user_id: user.id, ...scores });
      if (error) {
        if (error.code === '23505') { setMessage('你已经给这幅作品评过分了！'); setAlreadyScored(true); }
        else setMessage('评分失败: ' + error.message);
        setSubmitting(false); return;
      }
      setMessage('✅ 评分成功！搭豆 +1');
      setAlreadyScored(true);

      // 🫘 搭豆：评分者 +1（日限5次）
      try {
        const today = new Date().toISOString().slice(0, 10);
        const { count: cnt } = await supabase
          .from('coin_transactions')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('action', 'review')
          .gte('created_at', today + 'T00:00:00');
        if ((cnt || 0) < 5) {
          await supabase.from('coin_transactions').insert({
            user_id: user.id,
            type: 'earn',
            action: 'review',
            coins: 1,
            description: '为他人评分',
          });
          await supabase.rpc('increment_coins', { amount: 1 });
        }
      } catch (_) { /* 搭豆发放失败不影响主流程 */ }

      // 🫘 搭豆：作品作者获评 +2（日限10次，自评跳过）
      if (selectedArtwork.user_id !== user.id) {
        try {
          const today = new Date().toISOString().slice(0, 10);
          const { count: cnt } = await supabase
            .from('coin_transactions')
            .select('*', { count: 'exact', head: true })
            .eq('user_id', selectedArtwork.user_id)
            .eq('action', 'being_rated')
            .gte('created_at', today + 'T00:00:00');
          if ((cnt || 0) < 10) {
            await supabase.from('coin_transactions').insert({
              user_id: selectedArtwork.user_id,
              type: 'earn',
              action: 'being_rated',
              coins: 2,
              description: '作品获评',
            });
            await supabase.rpc('increment_coins', { amount: 2 });
          }
        } catch (_) { /* 搭豆发放失败不影响主流程 */ }
      }

      if (selectedArtwork.user_id !== user.id) {
        const { data: rp } = await supabase
          .from('profiles')
          .select('notify_review')
          .eq('id', selectedArtwork.user_id)
          .single();
        if (rp?.notify_review !== false) {
          try {
            await supabase.from('notifications').insert({
              id: Date.now() + Math.floor(Math.random() * 1000),
              user_id: selectedArtwork.user_id,
              type: 'work_scored',
              from_user_id: user.id,
              content: `⭐ 有人为您的作品完成了七维评分`,
              created_at: new Date().toISOString(),
            });
          } catch (e) {}
        }
      }

      setTimeout(() => { setSelectedArtwork(null); setMessage(''); setSubmitting(false); loadArtworks(true); }, 1000);
    } catch (err) { setMessage('❌ 评分失败: ' + err.message); setSubmitting(false); }
  };

  // ========== AI标记 ==========
  const reportAsAI = async () => {
    if (!selectedArtwork || !currentUserId || alreadyReportedAI) return;
    try {
      const { error } = await supabase.from('ai_reports').insert({ artwork_id: selectedArtwork.id, user_id: currentUserId });
      if (error) { if (error.code === '23505') { setMessage('你已经标记过这幅作品了'); setAlreadyReportedAI(true); } else setMessage('标记失败: ' + error.message); return; }
      const nc = aiReportCount + 1; setAiReportCount(nc); setAlreadyReportedAI(true);
      if (nc >= COMMUNITY_REPORT_THRESHOLD) {
        await supabase.from('artworks').update({ ai_status: 'confirmed', status: 'settled' }).eq('id', selectedArtwork.id);
        setSelectedArtwork(prev => ({ ...prev, ai_status: 'confirmed' }));
        setMessage(`🚩 标记成功！该作品已被社区确认为AI作品（${nc}人标记）`);

        const { data: rp } = await supabase.from('profiles').select('notify_interact').eq('id', selectedArtwork.user_id).single();
        if (rp?.notify_interact !== false) {
          try {
            await supabase.from('notifications').insert({
              id: Date.now() + Math.floor(Math.random() * 1000),
              user_id: selectedArtwork.user_id,
              type: 'ai_confirmed',
              content: `⛔ 您的作品已被社区标记为AI生成，已移出评分池`,
              created_at: new Date().toISOString(),
            });
          } catch (e) {}
        }
      } else setMessage(`🚩 标记成功！当前 ${nc}/${COMMUNITY_REPORT_THRESHOLD} 人标记`);
    } catch (err) { setMessage('标记失败: ' + err.message); }
  };

  // ========== 举报 ==========
  const handleReport = async () => {
    if (!selectedArtwork || !currentUserId || alreadyReported) return;
    try {
      const { error } = await supabase.from('reports').insert({ id: Date.now(), artwork_id: selectedArtwork.id, reporter_id: currentUserId, reason: '盗用他人作品' });
      if (error) { if (error.code === '23505') { setMessage('你已经举报过这幅作品了'); setAlreadyReported(true); } else setMessage('举报失败: ' + error.message); return; }
      const nc = reportCount + 1; setReportCount(nc); setAlreadyReported(true);
      if (nc >= 5) {
        await supabase.from('artworks').update({ status: 'removed' }).eq('id', selectedArtwork.id);
        setSelectedArtwork(null); setMessage('🚨 该作品因多次举报已被下架'); loadArtworks(true);
        const { data: ap } = await supabase.from('profiles').select('violation_count, banned_upload').eq('id', selectedArtwork.user_id).single();
        const nvc = (ap?.violation_count || 0) + 1; const up = { violation_count: nvc };

        try {
          await supabase.from('notifications').insert({
            id: Date.now() + Math.floor(Math.random() * 1000),
            user_id: selectedArtwork.user_id,
            type: 'artwork_removed_report',
            content: `🚨 您的作品因多次举报已被下架（累计${nvc}次违规）`,
            created_at: new Date().toISOString(),
          });
        } catch (e) {}

        if (nvc >= 3) { up.banned_upload = true; try { await supabase.from('notifications').insert({ id: Date.now() + Math.random() * 1000, user_id: selectedArtwork.user_id, type: 'upload_banned', content: '您的账号因多次盗用他人作品已被禁止上传功能', created_at: new Date().toISOString() }); } catch (e) {} }
        await supabase.from('profiles').update(up).eq('id', selectedArtwork.user_id);
      } else if (nc >= 3) {
        await supabase.from('artworks').update({ status: 'review' }).eq('id', selectedArtwork.id);
        setSelectedArtwork(prev => ({ ...prev, status: 'review' }));
        setMessage(`🚨 举报成功！当前 ${nc}/5 人举报，作品已暂停展示`);
      } else setMessage(`🚨 举报成功！当前 ${nc}/5 人举报`);
    } catch (err) { setMessage('举报失败: ' + err.message); }
  };

  const toggleLike = async () => {
    if (!selectedArtwork || !currentUserId) return;
    const { data: existingLike } = await supabase
      .from('work_likes')
      .select('id')
      .eq('artwork_id', selectedArtwork.id)
      .eq('user_id', currentUserId)
      .maybeSingle();
    if (existingLike) {
      const { error } = await supabase.from('work_likes').delete().eq('id', existingLike.id);
      if (error) { console.error('取消喜欢失败:', error); toast.error('操作失败'); return; }
      setLiked(false);
      setLikeCount(prev => Math.max(0, prev - 1));
    } else {
      const { error } = await supabase.from('work_likes').insert({ id: Date.now(), artwork_id: selectedArtwork.id, user_id: currentUserId });
      if (error) { console.error('喜欢失败:', error); toast.error('操作失败'); return; }
      setLiked(true);
      setLikeCount(prev => prev + 1);
      if (selectedArtwork.user_id !== currentUserId) {
        const { data: rp } = await supabase.from('profiles').select('notify_interact').eq('id', selectedArtwork.user_id).single();
        if (rp?.notify_interact !== false) {
          try { await supabase.from('notifications').insert({ id: Date.now() + Math.floor(Math.random() * 1000), user_id: selectedArtwork.user_id, type: 'work_like', content: `❤️ 有人喜欢了您的作品`, created_at: new Date().toISOString() }); } catch (e) {}
        }
      }
    }
  };

  const toggleFavorite = async () => {
    if (!selectedArtwork || !currentUserId) return;
    const { data: existingFav } = await supabase
      .from('favorites')
      .select('id')
      .eq('artwork_id', selectedArtwork.id)
      .eq('user_id', currentUserId)
      .maybeSingle();
    if (existingFav) {
      const { error } = await supabase.from('favorites').delete().eq('id', existingFav.id);
      if (error) { console.error('取消收藏失败:', error); toast.error('操作失败'); return; }
      setFavorited(false);
      setFavCount(prev => Math.max(0, prev - 1));
    } else {
      const { error } = await supabase.from('favorites').insert({ id: Date.now(), artwork_id: selectedArtwork.id, user_id: currentUserId });
      if (error) { console.error('收藏失败:', error); toast.error('操作失败'); return; }
      setFavorited(true);
      setFavCount(prev => prev + 1);
      if (selectedArtwork.user_id !== currentUserId) {
        const { data: rp } = await supabase.from('profiles').select('notify_interact').eq('id', selectedArtwork.user_id).single();
        if (rp?.notify_interact !== false) {
          try { await supabase.from('notifications').insert({ id: Date.now() + Math.floor(Math.random() * 1000), user_id: selectedArtwork.user_id, type: 'work_favorite', content: `⭐ 有人收藏了您的作品`, created_at: new Date().toISOString() }); } catch (e) {}
        }
      }
    }
  };

  const openZoom = (img) => { setZoomImage(img); setScale(1); setPosition({ x: 0, y: 0 }); };
  const closeZoom = () => { setZoomImage(null); setScale(1); setPosition({ x: 0, y: 0 }); };
  const handleTouchStart = (e) => {
    if (e.touches.length === 2) { const dx = e.touches[0].clientX - e.touches[1].clientX, dy = e.touches[0].clientY - e.touches[1].clientY; lastDistance.current = Math.hypot(dx, dy); }
    else if (e.touches.length === 1) lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchMove = (e) => {
    if (e.touches.length === 2) { e.preventDefault(); const dx = e.touches[0].clientX - e.touches[1].clientX, dy = e.touches[0].clientY - e.touches[1].clientY, d = Math.hypot(dx, dy); if (lastDistance.current) setScale(Math.min(Math.max(scale * (d / lastDistance.current), 0.5), 5)); lastDistance.current = d; }
    else if (e.touches.length === 1 && scale > 1 && lastPos.current) { const dx = e.touches[0].clientX - lastPos.current.x, dy = e.touches[0].clientY - lastPos.current.y; setPosition(p => ({ x: p.x + dx, y: p.y + dy })); lastPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }
  };
  const handleTouchEnd = () => { lastDistance.current = null; lastPos.current = null; };

  const tabStyle = (t) => ({
    flex: 1, padding: '10px 0', textAlign: 'center',
    background: tab === t ? '#4a90d9' : '#e8e8e8',
    color: tab === t ? 'white' : '#333', border: 'none',
    fontSize: 13, fontWeight: 'bold', cursor: 'pointer',
    borderRadius: tab === 'pending' ? '8px 0 0 8px' : '0 8px 8px 0',
  });

  if (zoomImage) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        onClick={closeZoom} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
        <img src={zoomImage.startsWith('http') ? zoomImage : `data:image/jpeg;base64,${zoomImage}`} alt="作品全屏" loading="lazy"
          style={{ maxWidth: '100%', maxHeight: '100%', transform: `scale(${scale}) translate(${position.x / scale}px, ${position.y / scale}px)`, transition: 'transform 0.1s ease', objectFit: 'contain' }}
          onClick={e => e.stopPropagation()} />
        <div style={{ position: 'absolute', top: 20, right: 20, color: 'white', fontSize: 28, cursor: 'pointer', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} onClick={closeZoom}>✕</div>
        <div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center' }}>双指缩放 · 点击关闭</div>
      </div>
    );
  }

  if (selectedArtwork) {
    const isConfirmed = selectedArtwork.ai_status === 'confirmed';
    const isSuspected = selectedArtwork.ai_status === 'suspected';
    const aiProb = selectedArtwork.ai_probability;
    const isSettled = selectedArtwork.status === 'settled';
    const isReview = selectedArtwork.status === 'review';
    const getRemainingTime = () => {
      if (isSettled || isConfirmed) return null;
      const ut = new Date(selectedArtwork.upload_time).getTime();
      const ext = selectedArtwork.extended_count || 0;
      const dl = ut + (24 + (ext > 0 ? 12 : 0)) * 60 * 60 * 1000;
      const r = dl - Date.now();
      if (r <= 0) return '即将结算';
      return `剩余 ${Math.floor(r / (1000 * 60 * 60))}小时${Math.floor((r % (1000 * 60 * 60)) / (1000 * 60))}分钟`;
    };

    const fullImageSrc = selectedArtwork.image_url || `data:image/jpeg;base64,${selectedArtwork.image_base64}`;

    return (
      <div style={{ padding: '10px' }}>
        <button onClick={() => setSelectedArtwork(null)} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 10, color: '#4a90d9' }}>← 返回列表</button>
        {isConfirmed && <div style={{ background: '#ffebee', color: '#c62828', padding: 10, borderRadius: 8, marginBottom: 10, textAlign: 'center', fontSize: 13, fontWeight: 'bold' }}>⛔ 该作品已被社区确认为AI生成</div>}
        {isSuspected && <div style={{ background: '#fff3e0', color: '#e65100', padding: 10, borderRadius: 8, marginBottom: 10, textAlign: 'center', fontSize: 13 }}>⚠️ 该作品疑似AI生成（AI概率 {Math.round(aiProb * 100)}%）</div>}
        {isReview && <div style={{ background: '#fff3e0', color: '#e65100', padding: 10, borderRadius: 8, marginBottom: 10, textAlign: 'center', fontSize: 13 }}>🚨 该作品因被举报正在审查中</div>}
        {alreadyScored && !isSettled && <div style={{ background: '#fff3e0', color: '#e65100', padding: 10, borderRadius: 8, marginBottom: 10, textAlign: 'center', fontSize: 13 }}>⚠️ 你已经给这幅作品评过分了</div>}
        {!isSettled && !isConfirmed && <div style={{ textAlign: 'center', fontSize: 12, color: '#999', marginBottom: 8 }}>🕐 {getRemainingTime()}</div>}
        {isSettled ? (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h4 style={{ margin: 0 }}>作品详情</h4>
              <span style={{ fontSize: 11, color: '#999', background: '#f0f0f0', padding: '3px 10px', borderRadius: 12 }}>{isConfirmed ? '⛔ AI' : '✅ 已结算'}</span>
            </div>
            <div onClick={() => openZoom(selectedArtwork.image_url || selectedArtwork.image_base64)} style={{ borderRadius: 12, overflow: 'hidden', boxShadow: '0 2px 8px rgba(0,0,0,0.1)', cursor: 'pointer', background: '#f5f5f5' }}>
              <img src={fullImageSrc} alt="作品" style={{ width: '100%', display: 'block' }} loading="lazy" />
            </div>
            <div style={{ textAlign: 'center', marginTop: 8, fontSize: 12, color: '#aaa' }}>点击图片查看大图 · 双指缩放</div>

            {/* 七维评分展示 */}
            {settledScores && (
              <div style={{ background: '#fff', borderRadius: 12, padding: 15, marginTop: 15, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <div style={{ fontSize: 14, fontWeight: 'bold', color: '#333', marginBottom: 12, textAlign: 'center' }}>📊 七维评分</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {DIMENSIONS.map(dim => (
                    <div key={dim} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 50, fontSize: 13, fontWeight: 500, color: '#555', textAlign: 'right' }}>{dim}</span>
                      <div style={{ flex: 1, height: 8, background: '#f0f0f0', borderRadius: 4, overflow: 'hidden' }}>
                        <div style={{
                          width: `${settledScores[dim]}%`,
                          height: '100%',
                          background: settledScores[dim] >= 70 ? '#5cb85c' : settledScores[dim] >= 40 ? '#f0ad4e' : '#d9534f',
                          borderRadius: 4,
                          transition: 'width 0.5s ease',
                        }} />
                      </div>
                      <span style={{
                        width: 36, fontSize: 13, fontWeight: 'bold', textAlign: 'left',
                        color: settledScores[dim] >= 70 ? '#5cb85c' : settledScores[dim] >= 40 ? '#f0ad4e' : '#d9534f',
                      }}>{settledScores[dim]}</span>
                    </div>
                  ))}
                </div>
                <div style={{ textAlign: 'center', fontSize: 12, color: '#999', marginTop: 8 }}>
                  共 {settledScoreCount} 人评分
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'center', gap: 24, marginTop: 12, padding: '8px 0' }}>
              <div onClick={toggleLike} style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 15, color: liked ? '#e74c3c' : '#666' }}>
                <span style={{ fontSize: 20 }}>{liked ? '❤️' : '🤍'}</span>
                <span style={{ fontSize: 13 }}>{likeCount}</span>
              </div>
              <div onClick={toggleFavorite} style={{ display: 'flex', alignItems: 'center', gap: 4, cursor: 'pointer', fontSize: 15, color: favorited ? '#f0ad4e' : '#666' }}>
                <span style={{ fontSize: 20 }}>{favorited ? '⭐' : '☆'}</span>
                <span style={{ fontSize: 13 }}>{favCount}</span>
              </div>
            </div>
          </>
        ) : (
          <>
            <h4 style={{ marginBottom: 10 }}>为这幅作品打分</h4>
            <div onClick={() => openZoom(selectedArtwork.image_url || selectedArtwork.image_base64)} style={{ cursor: 'pointer' }}>
              <img src={fullImageSrc} alt="待评分作品" style={{ width: '100%', maxHeight: 250, objectFit: 'contain', marginBottom: 15, borderRadius: 8, background: '#f5f5f5' }} loading="lazy" />
            </div>
            <div style={{ background: '#fff', borderRadius: 12, padding: 15, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
              {DIMENSIONS.map(dim => (
                <div key={dim} style={{ marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 4 }}>
                    <span style={{ fontWeight: 500 }}>{dim}</span>
                    <span style={{ color: scores[dim] >= 70 ? '#5cb85c' : scores[dim] >= 40 ? '#f0ad4e' : '#d9534f', fontWeight: 'bold' }}>{scores[dim]}分</span>
                  </div>
                  <input type="range" min="0" max="100" value={scores[dim]} onChange={e => handleScoreChange(dim, e.target.value)} style={{ width: '100%', height: 6, accentColor: '#4a90d9' }} />
                </div>
              ))}
            </div>
            <button onClick={submitScore} disabled={alreadyScored || submitting || isConfirmed}
              style={{ width: '100%', padding: 12, marginTop: 15, background: alreadyScored || submitting || isConfirmed ? '#ccc' : '#4a90d9', color: 'white', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: 'bold', cursor: alreadyScored || submitting || isConfirmed ? 'not-allowed' : 'pointer' }}>
              {submitting ? '⏳ 提交中...' : alreadyScored ? '✅ 已评分' : isConfirmed ? '⛔ AI作品不参与评分' : '⭐ 提交评分（获得 +1 搭豆）'}
            </button>

            <div style={{ marginTop: 12, display: 'flex', gap: 8, justifyContent: 'center' }}>
              <div onClick={toggleLike} style={{ flex: 1, padding: '8px 0', textAlign: 'center', borderRadius: 8, cursor: 'pointer', background: liked ? '#ffe0e0' : '#f0f0f0', color: liked ? '#e74c3c' : '#666', fontSize: 13 }}>
                {liked ? '❤️' : '🤍'} {likeCount}
              </div>
              <div onClick={toggleFavorite} style={{ flex: 1, padding: '8px 0', textAlign: 'center', borderRadius: 8, cursor: 'pointer', background: favorited ? '#fff3e0' : '#f0f0f0', color: favorited ? '#f0ad4e' : '#666', fontSize: 13 }}>
                {favorited ? '⭐' : '☆'} {favCount}
              </div>
              <button onClick={reportAsAI} disabled={alreadyReportedAI || isConfirmed}
                style={{ flex: 1, padding: '8px 0', background: alreadyReportedAI || isConfirmed ? '#ccc' : '#e67e22', color: 'white', border: 'none', borderRadius: 8, fontSize: 12, cursor: alreadyReportedAI || isConfirmed ? 'not-allowed' : 'pointer' }}>
                {alreadyReportedAI ? '✅ 已标记' : isConfirmed ? '⛔' : `🚩 ${aiReportCount}/3`}
              </button>
            </div>
            <div style={{ marginTop: 8, textAlign: 'center' }}>
              <button onClick={handleReport} disabled={alreadyReported || isConfirmed}
                style={{ padding: '6px 16px', background: alreadyReported || isConfirmed ? '#ccc' : '#d9534f', color: 'white', border: 'none', borderRadius: 8, fontSize: 12, cursor: alreadyReported || isConfirmed ? 'not-allowed' : 'pointer' }}>
                {alreadyReported ? '✅ 已举报' : isConfirmed ? '⛔ 不可举报' : `🚨 举报 (${reportCount}/5)`}
              </button>
            </div>
          </>
        )}
        {message && <div style={{ marginTop: 10, padding: 10, borderRadius: 8, textAlign: 'center', fontSize: 14, color: message.includes('成功') || message.includes('✅') ? '#2e7d32' : '#c62828', background: message.includes('成功') || message.includes('✅') ? '#e8f5e9' : '#ffebee' }}>{message}</div>}
      </div>
    );
  }

  return (
    <div style={{ padding: '10px' }}>
      <h4 style={{ marginBottom: 10 }}>评分广场</h4>
      <style>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
      <div style={{ display: 'flex', marginBottom: 15, borderRadius: 8, overflow: 'hidden' }}>
        <button style={tabStyle('pending')} onClick={() => setTab('pending')}>⏳ 待评分</button>
        <button style={tabStyle('settled')} onClick={() => setTab('settled')}>✅ 已结算</button>
      </div>
      <p style={{ fontSize: 13, color: '#999', marginBottom: 15 }}>{tab === 'pending' ? '为其他画友的作品打分，每次评分可获得 1 搭豆。' : '以下是已经完成评分的作品。'}</p>
      
      <div onScroll={handleScroll} style={{ maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }} className="hide-scrollbar" ref={scrollRef}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            <p>加载中...</p>
          </div>
        ) : artworks.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            <div style={{ fontSize: 48, marginBottom: 10 }}>🖼️</div>
            <p>{tab === 'pending' ? '暂无待评分作品' : '暂无已结算作品'}</p>
            <p style={{ fontSize: 13, marginTop: 5 }}>{tab === 'pending' ? '先去上传你的作品吧！' : '还没有完成评分的作品'}</p>
          </div>
        ) : (
          <>
            <div style={{ columnCount: 2, columnGap: 10 }}>
              {artworks.map(aw => {
                const isReview = aw.status === 'review';
                const thumbSrc = aw.thumb_url || (aw.thumb_base64 ? `data:image/jpeg;base64,${aw.thumb_base64}` : aw.image_url || (aw.image_base64 ? `data:image/jpeg;base64,${aw.image_base64}` : null));
                return (
                  <div key={aw.id} onClick={() => !isReview && handleSelectArtwork(aw)}
                    style={{ breakInside: 'avoid', marginBottom: 10, borderRadius: 10, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', cursor: isReview ? 'not-allowed' : 'pointer', background: '#fff', position: 'relative', opacity: isReview ? 0.5 : 1 }}>
                    {thumbSrc ? (
                      <img src={thumbSrc} alt="作品" style={{ width: '100%', display: 'block' }} loading="lazy" />
                    ) : (
                      <div style={{ width: '100%', height: 100, background: '#f0f0f0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 32, color: '#ccc' }}>🖼️</div>
                    )}
                    {aw.ai_status === 'confirmed' && <span style={{ position: 'absolute', top: 4, right: 4, background: '#c62828', color: 'white', padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 'bold' }}>⛔ AI</span>}
                    {aw.ai_status === 'suspected' && <span style={{ position: 'absolute', top: 4, right: 4, background: '#e65100', color: 'white', padding: '2px 6px', borderRadius: 4, fontSize: 10 }}>⚠️ 疑似</span>}
                    {isReview && <span style={{ position: 'absolute', top: 4, left: 4, background: '#d9534f', color: 'white', padding: '2px 6px', borderRadius: 4, fontSize: 10 }}>🚨 审查中</span>}
                    <div style={{ padding: '6px 8px' }}>
                      <div style={{ fontSize: 12, color: '#999' }}>作者 {aw.user_id?.slice(0, 8)}... · {new Date(aw.upload_time).toLocaleDateString()}</div>
                      <div style={{ fontSize: 11, color: '#4a90d9', marginTop: 2 }}>{aw.status === 'settled' ? '✅ 已结算' : aw.status === 'review' ? '🚨 审查中' : '⏳ 待评分'}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            {loadingMore && <p style={{ textAlign: 'center', color: '#999', padding: 20 }}>加载更多...</p>}
            {!hasMore && artworks.length > 0 && <p style={{ textAlign: 'center', color: '#ccc', padding: 20, fontSize: 13 }}>— 已加载全部作品 —</p>}
          </>
        )}
      </div>
    </div>
  );
}

export default ReviewSquare;
