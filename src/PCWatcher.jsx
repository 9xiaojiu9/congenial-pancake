// src/PCWatcher.jsx
import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient';
import { toast } from 'react-hot-toast';
import Auth from './Auth';

const MAX_WIDTH = 800;
const THUMB_WIDTH = 200;

function PCWatcher() {
  const [currentUserId, setCurrentUserId] = useState(null);
  const [userName, setUserName] = useState('');
  const [folderPath, setFolderPath] = useState(localStorage.getItem('watch_folder') || '');
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(new Set());
  const [uploaded, setUploaded] = useState(new Set());

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setCurrentUserId(data.session.user.id);
        setUserName(data.session.user.user_metadata?.nickname || data.session.user.id.slice(0, 8));
      }
    });
    const { data: authListener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      if (newSession?.user) {
        setCurrentUserId(newSession.user.id);
        setUserName(newSession.user.user_metadata?.nickname || newSession.user.id.slice(0, 8));
      } else {
        setCurrentUserId(null);
        setUserName('');
      }
    });
    return () => authListener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!currentUserId || !window.electronAPI) return;
    window.electronAPI.onNewFile((fileInfo) => {
      setFiles(prev => [fileInfo, ...prev].slice(0, 50));
    });
    return () => window.electronAPI?.removeNewFileListener();
  }, [currentUserId]);

  const handleLogout = async () => {
    if (!window.confirm('确定退出登录吗？')) return;
    await supabase.auth.signOut();
    setCurrentUserId(null);
    setFiles([]);
  };

  const handleSelectFolder = async () => {
    const p = await window.electronAPI?.selectFolder();
    if (p) { setFolderPath(p); localStorage.setItem('watch_folder', p); }
  };

  const handleStopWatching = async () => {
    await window.electronAPI?.stopWatching();
    setFolderPath('');
    localStorage.removeItem('watch_folder');
    setFiles([]);
  };

  const compressToBase64 = (dataUrl, maxWidth, quality) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let { width, height } = img;
      if (width > maxWidth) { height = (height / width) * maxWidth; width = maxWidth; }
      canvas.width = width; canvas.height = height;
      const ctx = canvas.getContext('2d'); ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob((blob) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result.split(',')[1]);
        reader.readAsDataURL(blob);
      }, 'image/jpeg', quality);
    };
    img.src = dataUrl;
  });

  const handleUpload = async (fileInfo) => {
    if (!currentUserId || uploading.has(fileInfo.filePath)) return;
    const s = new Set(uploading); s.add(fileInfo.filePath); setUploading(s);
    try {
      const [fb, tb] = await Promise.all([
        compressToBase64(fileInfo.dataUrl, MAX_WIDTH, 0.4),
        compressToBase64(fileInfo.dataUrl, THUMB_WIDTH, 0.3),
      ]);
      const { error } = await supabase.from('artworks').insert({
        id: Date.now() + Math.floor(Math.random() * 1000),
        user_id: currentUserId,
        image_base64: fb,
        thumb_base64: tb,
        status: 'pending',
        upload_time: new Date().toISOString(),
      });
      if (error) throw error;
      const d = new Set(uploaded); d.add(fileInfo.filePath); setUploaded(d);
      toast.success(`已上传：${fileInfo.fileName}`);
    } catch { toast.error('上传失败'); }
    const r = new Set(uploading); r.delete(fileInfo.filePath); setUploading(r);
  };

  const handleRemoveFile = (fp) => {
    setFiles(prev => prev.filter(f => f.filePath !== fp));
    const u = new Set(uploaded); u.delete(fp); setUploaded(u);
  };

  const handleManualSelect = async () => {
    const sel = await window.electronAPI?.selectImages();
    if (!sel || sel.length === 0) return;
    setFiles(prev => [...sel, ...prev].slice(0, 50));
  };

  // ===== 未登录 → 显示登录表单 =====
  if (!currentUserId) {
    return (
      <div style={{
        width: '100vw', height: '100vh', display: 'flex',
        alignItems: 'center', justifyContent: 'center',
        background: '#f0f2f5', fontFamily: '"Microsoft YaHei", sans-serif',
      }}>
        <div style={{
          width: 380, background: '#fff', borderRadius: 16, padding: 30,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        }}>
          <h2 style={{ textAlign: 'center', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <span style={{ fontSize: 22 }}>🪐</span>
            半度星球 · 文件监听
          </h2>
          <Auth onLogin={() => {}} />
        </div>
      </div>
    );
  }

  // ===== 已登录 → 主界面 =====
  return (
    <div style={{ width: '100vw', height: '100vh', display: 'flex', flexDirection: 'column', background: '#f0f2f5', fontFamily: '"Microsoft YaHei", sans-serif', overflow: 'hidden' }}>
      <style>{`
        *::-webkit-scrollbar { display: none !important; }
        * { scrollbar-width: none !important; -ms-overflow-style: none !important; }
      `}</style>

      <div style={{ padding: '10px 20px', background: 'linear-gradient(135deg, #667eea, #764ba2)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <span style={{ fontSize: 14, fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>🪐</span>
          半度星球 · 文件监听
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 12, opacity: 0.85 }}>{userName}</span>
          <button onClick={handleLogout} style={{ padding: '3px 10px', borderRadius: 10, background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', fontSize: 11, cursor: 'pointer' }}>退出</button>
        </div>
      </div>

      <div style={{ flex: 1, padding: 15, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ background: '#fff', borderRadius: 12, padding: 15, boxShadow: '0 2px 8px rgba(0,0,0,0.04)', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          <div style={{ padding: 8, borderRadius: 6, background: '#f8f9fa', fontSize: 12, color: '#888', flexShrink: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {folderPath || '未选择文件夹 — 选择一个文件夹，拖入图片即可自动上传'}
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 10, flexShrink: 0 }}>
            <button onClick={handleSelectFolder} style={{ flex: 1, padding: '8px', borderRadius: 8, fontSize: 13, background: '#667eea', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              <span style={{ fontSize: 14 }}>📁</span>
              {folderPath ? '更换文件夹' : '选择文件夹'}
            </button>
            {folderPath && (
              <button onClick={handleStopWatching} style={{ padding: '8px 16px', borderRadius: 8, fontSize: 13, background: '#999', color: '#fff', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                <span style={{ fontSize: 14 }}>⏹️</span>
                停止
              </button>
            )}
          </div>
          <button onClick={handleManualSelect} style={{ width: '100%', padding: '8px', borderRadius: 8, marginTop: 8, fontSize: 13, background: '#5cb85c', color: '#fff', border: 'none', cursor: 'pointer', fontWeight: 'bold', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
            <span style={{ fontSize: 14 }}>🖼️</span>
            手动选择图片
          </button>

          <div style={{ flex: 1, marginTop: 12, minHeight: 0, overflowY: 'auto' }}>
            {files.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#ccc', fontSize: 13, paddingTop: 40 }}>暂无文件 — 选择文件夹后放入图片，会自动出现在这里</div>
            ) : (
              files.map((f, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', borderBottom: '1px solid #f5f5f5' }}>
                  <img src={f.dataUrl} alt="" style={{ width: 32, height: 32, borderRadius: 4, objectFit: 'cover', flexShrink: 0 }} />
                  <span style={{ flex: 1, fontSize: 12, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.fileName}</span>
                  {uploaded.has(f.filePath) ? (
                    <span style={{ fontSize: 11, color: '#5cb85c', flexShrink: 0 }}>✅ 已上传</span>
                  ) : (
                    <button onClick={() => handleUpload(f)} disabled={uploading.has(f.filePath)}
                      style={{ padding: '4px 12px', borderRadius: 6, fontSize: 11, background: uploading.has(f.filePath) ? '#ccc' : '#5cb85c', color: '#fff', border: 'none', cursor: 'pointer', flexShrink: 0 }}>
                      {uploading.has(f.filePath) ? '⏳' : '上传'}
                    </button>
                  )}
                  <button onClick={() => handleRemoveFile(f.filePath)}
                    style={{ padding: '4px 8px', borderRadius: 4, fontSize: 11, background: '#d9534f', color: '#fff', border: 'none', cursor: 'pointer', flexShrink: 0 }}>✕</button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PCWatcher;

