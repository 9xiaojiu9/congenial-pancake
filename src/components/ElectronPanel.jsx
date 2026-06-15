// src/components/ElectronPanel.jsx
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from '../supabaseClient';
import { toast } from 'react-hot-toast';

const isPC = typeof window !== 'undefined' && window.electronAPI?.isElectron;

const MAX_WIDTH = 800;
const THUMB_WIDTH = 200;

function ElectronPanel() {
  const [visible, setVisible] = useState(false);
  const [folderPath, setFolderPath] = useState(localStorage.getItem('watch_folder') || '');
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(new Set());
  const [uploaded, setUploaded] = useState(new Set());
  const [userId, setUserId] = useState(null);

  const api = useRef(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data?.user) setUserId(data.user.id);
    });
  }, []);

  useEffect(() => {
    if (isPC) api.current = window.electronAPI;
  }, []);

  // 监听新文件
  useEffect(() => {
    if (!api.current) return;
    api.current.onNewFile((fileInfo) => {
      setFiles(prev => [fileInfo, ...prev].slice(0, 50));
    });
    return () => api.current?.removeNewFileListener();
  }, []);

  // 如果之前有监听文件夹，自动恢复
  useEffect(() => {
    if (folderPath && api.current) {
      api.current.selectFolder().catch(() => {});
    }
  }, []);

  const handleSelectFolder = async () => {
    if (!api.current) return;
    const p = await api.current.selectFolder();
    if (p) {
      setFolderPath(p);
      localStorage.setItem('watch_folder', p);
      toast.success('开始监听文件夹');
    }
  };

  const handleStopWatching = async () => {
    await api.current?.stopWatching();
    setFolderPath('');
    localStorage.removeItem('watch_folder');
    setFiles([]);
    toast.success('已停止监听');
  };

  const compressToBase64 = (dataUrl, maxWidth, quality) => {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) { height = (height / width) * maxWidth; width = maxWidth; }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(blob);
        }, 'image/jpeg', quality);
      };
      img.src = dataUrl;
    });
  };

  const handleUpload = async (fileInfo) => {
    if (!userId || uploading.has(fileInfo.filePath)) return;
    const addingSet = new Set(uploading);
    addingSet.add(fileInfo.filePath);
    setUploading(addingSet);

    try {
      const [fullBase64, thumbBase64] = await Promise.all([
        compressToBase64(fileInfo.dataUrl, MAX_WIDTH, 0.4),
        compressToBase64(fileInfo.dataUrl, THUMB_WIDTH, 0.3),
      ]);

      const { error } = await supabase.from('artworks').insert({
        id: Date.now() + Math.floor(Math.random() * 1000),
        user_id: userId,
        image_base64: fullBase64,
        thumb_base64: thumbBase64,
        status: 'pending',
        upload_time: new Date().toISOString(),
      });
      if (error) throw error;

      const doneSet = new Set(uploaded);
      doneSet.add(fileInfo.filePath);
      setUploaded(doneSet);
      toast.success(`✅ 已上传：${fileInfo.fileName}`);
    } catch (e) {
      toast.error(`上传失败: ${e.message}`);
    }

    const doneSet = new Set(uploading);
    doneSet.delete(fileInfo.filePath);
    setUploading(doneSet);
  };

  const handleManualSelect = async () => {
    if (!api.current) return;
    const selectedFiles = await api.current.selectImages();
    if (!selectedFiles || selectedFiles.length === 0) return;
    setFiles(prev => [...selectedFiles, ...prev].slice(0, 50));
  };

  if (!isPC) return null;

  return (
    <>
      {/* PC端浮动按钮 */}
      <button onClick={() => setVisible(!visible)}
        style={{
          position: 'fixed', bottom: 100, right: 20, zIndex: 200,
          width: 50, height: 50, borderRadius: '50%',
          background: 'linear-gradient(135deg, #667eea, #764ba2)',
          color: '#fff', border: 'none', fontSize: 22,
          boxShadow: '0 4px 15px rgba(102,126,234,0.4)',
          cursor: 'pointer',
        }}>
        🖥️
      </button>

      {/* PC端面板 */}
      {visible && (
        <div style={{
          position: 'fixed', bottom: 80, right: 70, zIndex: 200,
          width: 360, maxHeight: 520,
          background: '#fff', borderRadius: 16,
          boxShadow: '0 8px 40px rgba(0,0,0,0.2)',
          overflow: 'hidden', display: 'flex', flexDirection: 'column',
        }}>
          {/* 标题栏 */}
          <div style={{
            background: 'linear-gradient(135deg, #667eea, #764ba2)',
            padding: '12px 16px', color: '#fff',
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            flexShrink: 0,
          }}>
            <span style={{ fontWeight: 'bold', fontSize: 14 }}>🖥️ PC 端面板</span>
            <button onClick={() => setVisible(false)}
              style={{ background: 'none', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer' }}>
              ✕
            </button>
          </div>

          <div style={{ padding: 16, overflowY: 'auto', flex: 1 }}>
            {/* 文件夹监听 */}
            <div style={{ marginBottom: 15 }}>
              <div style={{ fontSize: 13, fontWeight: 'bold', color: '#333', marginBottom: 6 }}>📁 文件监听</div>
              <div style={{
                padding: 10, borderRadius: 8, background: '#f8f9fa',
                fontSize: 12, color: '#666', wordBreak: 'break-all', marginBottom: 8,
                minHeight: 36, lineHeight: 1.4,
              }}>
                {folderPath || '未选择文件夹'}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={handleSelectFolder}
                  style={{
                    flex: 1, padding: '8px', borderRadius: 8, fontSize: 12,
                    background: '#667eea', color: '#fff', border: 'none', cursor: 'pointer',
                  }}>
                  {folderPath ? '更换文件夹' : '选择文件夹'}
                </button>
                {folderPath && (
                  <button onClick={handleStopWatching}
                    style={{
                      padding: '8px 12px', borderRadius: 8, fontSize: 12,
                      background: '#e0e0e0', color: '#666', border: 'none', cursor: 'pointer',
                    }}>
                    停止
                  </button>
                )}
              </div>
            </div>

            {/* 手动选择 */}
            <div style={{ marginBottom: 15 }}>
              <button onClick={handleManualSelect}
                style={{
                  width: '100%', padding: '10px', borderRadius: 8, fontSize: 13,
                  background: '#5cb85c', color: '#fff', border: 'none', cursor: 'pointer',
                }}>
                📤 手动选择图片上传
              </button>
            </div>

            {/* 文件列表 */}
            {files.length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 'bold', color: '#333', marginBottom: 8 }}>
                  待处理 ({files.length})
                </div>
                {files.map((f, i) => (
                  <div key={i} style={{
                    display: 'flex', alignItems: 'center', gap: 8,
                    padding: '6px 0', borderBottom: '1px solid #f0f0f0',
                  }}>
                    <img src={f.dataUrl} alt=""
                      style={{ width: 40, height: 40, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }} />
                    <span style={{
                      flex: 1, fontSize: 12, color: '#333',
                      overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    }}>
                      {f.fileName}
                    </span>
                    {uploaded.has(f.filePath) ? (
                      <span style={{ fontSize: 11, color: '#5cb85c', flexShrink: 0 }}>✅</span>
                    ) : (
                      <button onClick={() => handleUpload(f)}
                        disabled={uploading.has(f.filePath)}
                        style={{
                          padding: '4px 10px', borderRadius: 6, fontSize: 11,
                          background: uploading.has(f.filePath) ? '#ccc' : '#5cb85c',
                          color: '#fff', border: 'none', cursor: uploading.has(f.filePath) ? 'default' : 'pointer',
                          flexShrink: 0,
                        }}>
                        {uploading.has(f.filePath) ? '⏳' : '上传'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default ElectronPanel;
export { isPC };
