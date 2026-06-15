import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient.js';

function FavoriteList({ user, onBack }) {
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [zoomImage, setZoomImage] = useState(null);
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const lastDistance = useRef(null);
  const lastPos = useRef(null);

  useEffect(() => {
    loadFavorites();
  }, [user]);

  const loadFavorites = async () => {
    if (!user) return;
    setLoading(true);
    const { data: favData } = await supabase
      .from('favorites')
      .select('artwork_id')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (favData && favData.length > 0) {
      const artworkIds = favData.map(f => f.artwork_id);
      const { data: artworks } = await supabase
        .from('artworks')
        .select('*')
        .in('id', artworkIds)
        .order('upload_time', { ascending: false });
      setFavorites(artworks || []);
    } else {
      setFavorites([]);
    }
    setLoading(false);
  };

  const removeFavorite = async (artworkId) => {
    await supabase.from('favorites').delete().eq('artwork_id', artworkId).eq('user_id', user.id);
    setFavorites(prev => prev.filter(a => a.id !== artworkId));
  };

  // 全屏缩放（支持 URL 和 base64）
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

  if (zoomImage) {
    return (
      <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.95)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}
        onClick={closeZoom} onTouchStart={handleTouchStart} onTouchMove={handleTouchMove} onTouchEnd={handleTouchEnd}>
        <img src={zoomImage.startsWith('http') ? zoomImage : `data:image/jpeg;base64,${zoomImage}`} alt="作品全屏"
          style={{ maxWidth: '100%', maxHeight: '100%', transform: `scale(${scale}) translate(${position.x / scale}px, ${position.y / scale}px)`, transition: 'transform 0.1s ease', objectFit: 'contain' }}
          onClick={e => e.stopPropagation()} />
        <div style={{ position: 'absolute', top: 20, right: 20, color: 'white', fontSize: 28, cursor: 'pointer', width: 40, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'rgba(255,255,255,0.2)' }} onClick={closeZoom}>✕</div>
        <div style={{ position: 'absolute', bottom: 30, left: '50%', transform: 'translateX(-50%)', color: 'rgba(255,255,255,0.6)', fontSize: 12, textAlign: 'center' }}>双指缩放 · 点击关闭</div>
      </div>
    );
  }

  return (
    <div style={{ padding: '15px' }}>
      <button onClick={onBack} style={{ background: 'none', border: 'none', fontSize: 16, cursor: 'pointer', marginBottom: 15 }}>← 返回</button>
      <h3>我的收藏</h3>

      {loading ? (
        <p style={{ textAlign: 'center', color: '#999', padding: 30 }}>加载中...</p>
      ) : favorites.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
          <div style={{ fontSize: 48, marginBottom: 10 }}>⭐</div>
          <p>还没有收藏的作品</p>
          <p style={{ fontSize: 13, marginTop: 5 }}>去评分广场发现喜欢的作品吧！</p>
        </div>
      ) : (
        <div style={{ columnCount: 2, columnGap: 10 }}>
          {favorites.map(aw => (
            <div key={aw.id} style={{ breakInside: 'avoid', marginBottom: 10, borderRadius: 10, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', background: '#fff', position: 'relative' }}>
              <img
                src={aw.thumb_url || `data:image/jpeg;base64,${aw.thumb_base64 || aw.image_base64}`}
                alt="收藏作品"
                style={{ width: '100%', display: 'block', cursor: 'pointer' }}
                onClick={() => openZoom(aw.image_url || aw.image_base64)}
                loading="lazy"
              />
              {aw.ai_status === 'confirmed' && (
                <span style={{ position: 'absolute', top: 4, right: 4, background: '#c62828', color: 'white', padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 'bold' }}>⛔ AI</span>
              )}
              <div style={{ padding: '8px 10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 12, color: '#999', flex: 1 }}>
                  作者 {aw.user_id?.slice(0, 8)}... · {new Date(aw.upload_time).toLocaleDateString()}
                </div>
                <button
                  onClick={() => removeFavorite(aw.id)}
                  style={{
                    padding: '4px 10px',
                    background: '#ffebee',
                    color: '#c62828',
                    border: '1px solid #ffcdd2',
                    borderRadius: 12,
                    fontSize: 12,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    marginLeft: 6,
                  }}
                >
                  ❌ 取消收藏
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default FavoriteList;
