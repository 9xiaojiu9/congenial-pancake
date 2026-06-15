import React, { useState, useCallback, useRef } from 'react';
import { useDropzone } from 'react-dropzone';
import { supabase } from './supabaseClient';
import { toast } from 'react-hot-toast';

const MAX_WIDTH = 800;
const THUMB_WIDTH = 200;

const Upload = ({ onSuccess }) => {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const uploadRef = useRef();

  const onDrop = useCallback((acceptedFiles) => {
    const selectedFile = acceptedFiles[0];
    if (!selectedFile) return;
    setFile(selectedFile);
    const reader = new FileReader();
    reader.onload = (e) => setPreview(e.target.result);
    reader.readAsDataURL(selectedFile);
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { 'image/*': ['.png', '.jpg', '.jpeg', '.webp'] },
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024,
  });

  const handleSelectOther = () => {
    uploadRef.current?.click();
  };

  const validateFile = () => {
    if (!file) {
      toast.error('请先选择一张图片');
      return false;
    }
    return true;
  };

  const compressToBase64 = (file, maxWidth, quality) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;
        if (width > maxWidth) { height = (height / width) * maxWidth; width = maxWidth; }
        if (height > maxWidth) { width = (width / height) * maxWidth; height = maxWidth; }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => {
          if (!blob) { reject(new Error('压缩失败')); return; }
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result.split(',')[1]);
          reader.readAsDataURL(blob);
        }, 'image/jpeg', quality);
      };
      img.onerror = () => reject(new Error('图片加载失败'));
      img.src = URL.createObjectURL(file);
    });
  };

  const handleUpload = async () => {
    if (!validateFile()) return;
    setUploading(true);

    const toastId = toast.loading('正在检查账户状态...');

    try {
      const userId = (await supabase.auth.getUser()).data.user?.id;
      if (!userId) { toast.error('用户未登录', { id: toastId }); setUploading(false); return; }

      const { data: profile } = await supabase
        .from('profiles')
        .select('banned_upload')
        .eq('id', userId)
        .single();

      if (profile?.banned_upload) {
        toast.error('❌ 您的账号因多次违规已被禁止上传', { id: toastId });
        setUploading(false);
        return;
      }

      toast.loading('正在压缩上传...', { id: toastId });
      
      // 同时生成大图和缩略图
      const [fullBase64, thumbBase64] = await Promise.all([
        compressToBase64(file, MAX_WIDTH, 0.4),
        compressToBase64(file, THUMB_WIDTH, 0.3),
      ]);

      toast.loading('正在保存到数据库...', { id: toastId });

      const { error: artworkError } = await supabase
        .from('artworks')
        .insert({
          id: Date.now(),
          user_id: userId,
          image_base64: fullBase64,
          thumb_base64: thumbBase64,
          status: 'pending',
          upload_time: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (artworkError) throw artworkError;

      toast.success('✅ 作品上传成功！', { id: toastId, duration: 4000 });

      // 🫘 搭豆：上传作品 +1（日限3次）
      try {
        const today = new Date().toISOString().slice(0, 10);
        const { count: cnt } = await supabase
          .from('coin_transactions')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', userId)
          .eq('action', 'upload')
          .gte('created_at', today + 'T00:00:00');
        if ((cnt || 0) < 3) {
          await supabase.from('coin_transactions').insert({
            user_id: userId,
            type: 'earn',
            action: 'upload',
            coins: 1,
            description: '上传作品奖励',
          });
          await supabase.rpc('increment_coins', { amount: 1 });
        }
      } catch (_) { /* 搭豆发放失败不影响主流程 */ }

      setFile(null);
      setPreview(null);
    } catch (error) {
      console.error('上传失败:', error);
      toast.error('❌ 上传失败: ' + (error.message || '请稍后重试'), { id: toastId });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div style={{ maxWidth: '36rem', margin: '0 auto', padding: '1.5rem' }}>
      <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1.5rem' }}>上传作品</h1>
      <div
        {...getRootProps()}
        style={{
          border: '2px dashed', borderColor: isDragActive ? '#3b82f6' : '#d1d5db',
          borderRadius: '0.75rem', padding: '2.5rem', textAlign: 'center',
          cursor: 'pointer', transition: 'border-color 0.2s, background-color 0.2s',
          backgroundColor: isDragActive ? '#eff6ff' : 'transparent',
        }}
      >
        <input {...getInputProps()} ref={uploadRef} />
        {preview ? (
          <img src={preview} alt="预览" style={{
            maxHeight: '16rem', maxWidth: '100%', margin: '0 auto',
            borderRadius: '0.5rem', objectFit: 'contain',
          }} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            <p style={{ color: '#6b7280' }}>{isDragActive ? '松开以上传' : '拖拽图片到此处，或点击选择'}</p>
            <p style={{ fontSize: '0.875rem', color: '#9ca3af' }}>支持 JPG, PNG, WebP，最大 10MB</p>
          </div>
        )}
      </div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', marginTop: '1rem' }}>
        {file && (
          <>
            <button onClick={handleSelectOther} style={{ padding: '0.5rem 1rem', backgroundColor: '#e5e7eb', border: 'none', borderRadius: '0.5rem', cursor: 'pointer' }}>重新选择</button>
            <button onClick={handleUpload} disabled={uploading} style={{
              padding: '0.5rem 1.5rem', borderRadius: '0.5rem', color: 'white', border: 'none',
              cursor: uploading ? 'not-allowed' : 'pointer',
              backgroundColor: uploading ? '#9ca3af' : '#2563eb',
            }}>{uploading ? '上传中...' : '上传作品'}</button>
          </>
        )}
        {!file && (
          <button onClick={handleSelectOther} style={{ padding: '0.5rem 1rem', backgroundColor: '#2563eb', color: 'white', border: 'none', borderRadius: '0.5rem', cursor: 'pointer' }}>选择图片</button>
        )}
      </div>
      <p style={{ marginTop: '0.75rem', fontSize: '0.8rem', color: '#aaa', textAlign: 'center' }}>
        上传后24小时内结算，≥3人评分计入能力值
      </p>
    </div>
  );
};

export default Upload;

