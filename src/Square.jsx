import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';
import Avatar from './Avatar.jsx';
import BadgeIcon from './BadgeIcon.jsx';
import { getActiveDisplayedBadges } from './badgeService.js';

const PAGE_SIZE = 20;

function Square() {
  const [view, setView] = useState('list');
  const [selectedPost, setSelectedPost] = useState(null);

  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [showPublish, setShowPublish] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [uploadingImages, setUploadingImages] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);

  const [showNotifications, setShowNotifications] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);

  const [detailPost, setDetailPost] = useState(null);
  const [detailLikes, setDetailLikes] = useState([]);
  const [detailComments, setDetailComments] = useState([]);
  const [commentInput, setCommentInput] = useState('');
  const [replyTo, setReplyTo] = useState(null);

  const [profileMap, setProfileMap] = useState({});
  const [badgeMap, setBadgeMap] = useState({});

  useEffect(() => {
    getCurrentUser();
    loadPosts(true);
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    loadNotifications();
    const interval = setInterval(loadNotifications, 10000);
    return () => clearInterval(interval);
  }, [currentUserId]);

  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    setCurrentUserId(user?.id || null);
  };

  const fetchProfile = async (userId) => {
    if (!userId || profileMap[userId]) return profileMap[userId];
    const { data } = await supabase
      .from('profiles')
      .select('nickname, avatar_url, frame_id')
      .eq('id', userId)
      .single();
    const profile = data || { nickname: userId.slice(0, 8) + '...', avatar_url: null, frame_id: 'none' };
    setProfileMap(prev => ({ ...prev, [userId]: profile }));
    return profile;
  };

  // 加载某用户勋章
  const loadBadges = async (userId) => {
    if (!userId || badgeMap[userId]) return;
    const badges = await getActiveDisplayedBadges(userId);
    setBadgeMap(prev => ({ ...prev, [userId]: badges }));
  };

  // 分页加载帖子
  const loadPosts = async (reset = false) => {
    if (reset) {
      setPosts([]);
      setHasMore(true);
      setLoading(true);
    }

    const from = reset ? 0 : posts.length;
    const to = from + PAGE_SIZE - 1;

    const { data: postsData, error } = await supabase
      .from('posts')
      .select('id, user_id, is_anonymous, content, images, created_at')
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) { setLoading(false); return; }
    if (!postsData || postsData.length === 0) {
      setHasMore(false);
      setLoading(false);
      return;
    }

    const postIds = postsData.map(p => p.id);
    const { data: likesData } = await supabase
      .from('post_likes')
      .select('post_id')
      .in('post_id', postIds);
    const likeCounts = {};
    (likesData || []).forEach(l => {
      likeCounts[l.post_id] = (likeCounts[l.post_id] || 0) + 1;
    });

    const { data: commentsData } = await supabase
      .from('post_comments')
      .select('post_id')
      .in('post_id', postIds);
    const commentCounts = {};
    (commentsData || []).forEach(c => {
      commentCounts[c.post_id] = (commentCounts[c.post_id] || 0) + 1;
    });

    const enrichedPosts = postsData.map(p => ({
      ...p,
      like_count: likeCounts[p.id] || 0,
      comment_count: commentCounts[p.id] || 0,
    }));

    if (reset) {
      setPosts(enrichedPosts);
    } else {
      setPosts(prev => [...prev, ...enrichedPosts]);
    }
    setHasMore(postsData.length === PAGE_SIZE);
    setLoading(false);
    setLoadingMore(false);

    const userIds = [...new Set(postsData.filter(p => !p.is_anonymous).map(p => p.user_id))];
    if (userIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, nickname, avatar_url, frame_id')
        .in('id', userIds);
      if (profiles) {
        const profileMapData = {};
        profiles.forEach(p => { profileMapData[p.id] = p; });
        setProfileMap(prev => ({ ...prev, ...profileMapData }));
      }
      // 批量加载勋章
      userIds.forEach(id => loadBadges(id));
    }
  };

  const handleScroll = (e) => {
    const el = e.target;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 300 && hasMore && !loadingMore && !loading) {
      setLoadingMore(true);
      loadPosts(false);
    }
  };

  const loadNotifications = async () => {
    if (!currentUserId) return;
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', currentUserId)
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) {
      setNotifications(data);
      setUnreadCount(data.filter(n => !n.is_read).length);
    }
  };

  const markAllRead = async () => {
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', currentUserId).eq('is_read', false);
    setUnreadCount(0);
    loadNotifications();
  };

  const openDetail = async (post) => {
    setSelectedPost(post);
    setView('detail');
    const { data: postData } = await supabase.from('posts').select('*').eq('id', post.id).single();
    if (postData) {
      setDetailPost(postData);
      if (!postData.is_anonymous) {
        fetchProfile(postData.user_id);
        loadBadges(postData.user_id);
      }
      const { data: likes } = await supabase.from('post_likes').select('*').eq('post_id', post.id);
      setDetailLikes(likes || []);
      const { data: comments } = await supabase
        .from('post_comments')
        .select('*')
        .eq('post_id', post.id)
        .order('created_at', { ascending: true });
      setDetailComments(comments || []);
    }
  };

  const backToList = () => {
    setView('list');
    setSelectedPost(null);
    setDetailPost(null);
  };

  const compressAndUpload = async (file) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = async () => {
        const canvas = document.createElement('canvas');
        let maxWidth = 600;
        let { width, height } = img;
        if (width > maxWidth) { height = (height / width) * maxWidth; width = maxWidth; }
        canvas.width = width; canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        
        canvas.toBlob(async (blob) => {
          if (!blob) { reject(new Error('压缩失败')); return; }
          
          const fileName = `post_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.jpg`;
          const { error: uploadError } = await supabase.storage
            .from('artworks')
            .upload(fileName, blob, { contentType: 'image/jpeg' });
          
          if (uploadError) { reject(uploadError); return; }
          
          const { data: urlData } = supabase.storage
            .from('artworks')
            .getPublicUrl(fileName);
          
          resolve(urlData.publicUrl);
        }, 'image/jpeg', 0.4);
      };
      img.onerror = () => reject(new Error('图片加载失败'));
      img.src = URL.createObjectURL(file);
    });
  };

  const handleImageUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;
    setUploading(true);
    try {
      const urlArray = [];
      for (const file of files) {
        const url = await compressAndUpload(file);
        urlArray.push(url);
      }
      setUploadingImages([...uploadingImages, ...urlArray]);
    } catch (err) {
      setMessage('图片上传失败');
      setTimeout(() => setMessage(''), 3000);
    }
    setUploading(false);
    e.target.value = '';
  };

  const removeImage = (index) => {
    setUploadingImages(uploadingImages.filter((_, i) => i !== index));
  };

  const handlePost = async () => {
    if (!newContent.trim() && uploadingImages.length === 0) return;
    const { error } = await supabase.from('posts').insert({
      user_id: currentUserId,
      is_anonymous: isAnonymous,
      content: newContent.trim(),
      images: uploadingImages,
    });
    if (!error) {
      setNewContent('');
      setIsAnonymous(false);
      setUploadingImages([]);
      setShowPublish(false);
      loadPosts(true);
      setMessage('发布成功！');
      setTimeout(() => setMessage(''), 2000);
    }
  };

  const toggleLike = async () => {
    if (!detailPost) return;
    const existing = detailLikes.find(l => l.user_id === currentUserId);
    if (existing) {
      await supabase.from('post_likes').delete().eq('id', existing.id);
    } else {
      await supabase.from('post_likes').insert({ post_id: detailPost.id, user_id: currentUserId });
      if (detailPost.user_id !== currentUserId) {
        await supabase.from('notifications').insert({
          user_id: detailPost.user_id,
          type: 'like',
          post_id: detailPost.id,
          from_user_id: currentUserId,
        });
      }
    }
    const { data: likes } = await supabase.from('post_likes').select('*').eq('post_id', detailPost.id);
    setDetailLikes(likes || []);
  };

  const handleCommentSubmit = async () => {
    if (!commentInput.trim() || !detailPost) return;
    const newComment = {
      post_id: detailPost.id,
      user_id: currentUserId,
      content: commentInput.trim(),
      parent_id: replyTo?.id || null,
    };
    const { error } = await supabase.from('post_comments').insert(newComment);
    if (!error) {
      setCommentInput('');
      setReplyTo(null);
      if (detailPost.user_id !== currentUserId) {
        await supabase.from('notifications').insert({
          user_id: detailPost.user_id,
          type: 'comment',
          post_id: detailPost.id,
          from_user_id: currentUserId,
          content: commentInput.trim(),
        });
      }
      const { data: comments } = await supabase.from('post_comments').select('*').eq('post_id', detailPost.id).order('created_at', { ascending: true });
      setDetailComments(comments || []);
    }
  };

  const deletePost = async (postId) => {
    if (!window.confirm('确定删除吗？')) return;
    await supabase.from('posts').delete().eq('id', postId);
    backToList();
  };

  const renderBadges = (userId) => {
    const badges = badgeMap[userId];
    if (!badges || badges.length === 0) return null;
    const display = badges.slice(0, 3);
    return (
      <span style={{ display: 'inline-flex', gap: 2, marginLeft: 6, verticalAlign: 'middle' }}>
        {display.map(b => <BadgeIcon key={b.id} badge={b} size="small" />)}
      </span>
    );
  };

  const renderPostCard = (post) => {
    const previewText = post.content ? post.content.slice(0, 100) : '';
    const images = post.images || [];
    const profile = post.is_anonymous ? { nickname: '匿名用户', avatar_url: null, frame_id: 'none' } : (profileMap[post.user_id] || { nickname: post.user_id?.slice(0, 8) + '...', avatar_url: null, frame_id: 'none' });

    return (
      <div key={post.id} onClick={() => openDetail(post)} style={{
        background: '#fff', borderRadius: 12, padding: 15, marginBottom: 12,
        boxShadow: '0 1px 3px rgba(0,0,0,0.05)', cursor: 'pointer'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 10 }}>
          <Avatar userId={post.is_anonymous ? null : post.user_id} size={36} />
          <div style={{ marginLeft: 10 }}>
            <span style={{ fontWeight: '600', fontSize: 14, color: '#333' }}>
              {profile.nickname}
            </span>
            {!post.is_anonymous && renderBadges(post.user_id)}
            <div style={{ fontSize: 12, color: '#999' }}>{new Date(post.created_at).toLocaleString()}</div>
          </div>
        </div>

        {previewText && (
          <p style={{ fontSize: 15, lineHeight: 1.5, marginBottom: 8, color: '#222' }}>
            {previewText}{post.content?.length > 100 ? '...' : ''}
          </p>
        )}

        {/* 正方形网格缩略图 - 最多9张 */}
        {images.length > 0 && (
          <div style={{
            display: 'grid',
            gridTemplateColumns: images.length === 1 ? '1fr' : 'repeat(3, 1fr)',
            gap: 4, marginBottom: 8, borderRadius: 8, overflow: 'hidden'
          }}>
            {images.slice(0, 9).map((url, i) => (
              <div key={i} style={{ position: 'relative', aspectRatio: '1', maxHeight: images.length === 1 ? 200 : undefined, overflow: 'hidden' }}>
                <img src={url} alt="图片" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} loading="lazy" />
                {i === 8 && images.length > 9 && (
                  <div style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 24, fontWeight: 'bold' }}>+{images.length - 9}</div>
                )}
              </div>
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 20, fontSize: 13, color: '#666', borderTop: '1px solid #f0f0f0', paddingTop: 8 }}>
          <span>❤️ {post.like_count !== undefined ? post.like_count : 0}</span>
          <span>💬 {post.comment_count !== undefined ? post.comment_count : 0}</span>
        </div>
      </div>
    );
  };

  const renderDetail = () => {
    if (!detailPost) return null;
    const isOwner = detailPost.user_id === currentUserId;
    const profile = detailPost.is_anonymous ? { nickname: '匿名用户', avatar_url: null, frame_id: 'none' } : (profileMap[detailPost.user_id] || { nickname: detailPost.user_id?.slice(0, 8) + '...', avatar_url: null, frame_id: 'none' });
    const hasImages = detailPost.images && detailPost.images.length > 0;
    return (
      <div style={{ padding: '15px', paddingBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 15 }}>
          <button onClick={() => { backToList(); }} style={{ background: 'none', border: 'none', fontSize: 18, marginRight: 10 }}>← 返回</button>
          <Avatar userId={detailPost.is_anonymous ? null : detailPost.user_id} size={36} />
          <div style={{ flex: 1, marginLeft: 10 }}>
            <span style={{ fontWeight: '600', fontSize: 14 }}>{profile.nickname}</span>
            {!detailPost.is_anonymous && renderBadges(detailPost.user_id)}
            <div style={{ fontSize: 12, color: '#999' }}>{new Date(detailPost.created_at).toLocaleString()}</div>
          </div>
          {isOwner && <button onClick={() => deletePost(detailPost.id)} style={{ background: 'none', border: 'none', color: '#999', fontSize: 14 }}>🗑️</button>}
        </div>

        {detailPost.content && <p style={{ fontSize: 16, lineHeight: 1.6, marginBottom: 15, whiteSpace: 'pre-wrap' }}>{detailPost.content}</p>}

        {hasImages && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 15 }}>
            {detailPost.images.map((url, i) => (
              <img key={i} src={url} alt="图片" style={{ width: '100%', borderRadius: 8 }} loading="lazy" />
            ))}
          </div>
        )}

        <div style={{ display: 'flex', gap: 20, fontSize: 14, color: '#666', borderTop: '1px solid #f0f0f0', borderBottom: '1px solid #f0f0f0', padding: '12px 0', marginBottom: 15 }}>
          <span onClick={toggleLike} style={{ cursor: 'pointer', color: detailLikes.some(l => l.user_id === currentUserId) ? '#e74c3c' : '#666' }}>❤️ {detailLikes.length}</span>
          <span>💬 {detailComments.length}</span>
        </div>

        <div>
          {detailComments.length === 0 && <p style={{ color: '#999', textAlign: 'center' }}>暂无评论</p>}
          {detailComments.map(comment => {
            const isReply = comment.parent_id !== null;
            return (
              <div key={comment.id} style={{ marginBottom: 10, paddingLeft: isReply ? 20 : 0, borderLeft: isReply ? '2px solid #e0e0e0' : 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: 13 }}>
                    <strong style={{ color: '#4a90d9' }}>{comment.user_id?.slice(0, 8) || '用户'}</strong>
                    {isReply && <span style={{ color: '#999' }}> 回复 </span>}
                    : {comment.content}
                  </span>
                  <button onClick={() => setReplyTo(comment)} style={{ background: 'none', border: 'none', color: '#4a90d9', cursor: 'pointer', fontSize: 12 }}>💬</button>
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 15, display: 'flex', gap: 8, alignItems: 'center', background: '#fff', padding: '10px 0' }}>
          {replyTo && (
            <span style={{ fontSize: 12, color: '#999', whiteSpace: 'nowrap' }}>
              回复 {replyTo.user_id?.slice(0, 8)}: 
              <button onClick={() => setReplyTo(null)} style={{ background: 'none', border: 'none', color: '#d9534f', cursor: 'pointer', marginLeft: 4 }}>✕</button>
            </span>
          )}
          <input value={commentInput} onChange={e => setCommentInput(e.target.value)} placeholder="写评论..." style={{ flex: 1, padding: '10px 12px', borderRadius: 20, border: '1px solid #ddd', fontSize: 14, outline: 'none' }} />
          <button onClick={handleCommentSubmit} disabled={!commentInput.trim()} style={{ padding: '10px 16px', borderRadius: 20, background: commentInput.trim() ? '#4a90d9' : '#ccc', color: 'white', border: 'none', cursor: commentInput.trim() ? 'pointer' : 'default' }}>发送</button>
        </div>
      </div>
    );
  };

  if (view === 'detail') {
    return (
      <div style={{ maxWidth: 400, margin: '0 auto', background: '#fff', minHeight: '100vh' }}>
        {renderDetail()}
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 400, margin: '0 auto', padding: '0 10px', position: 'relative', minHeight: '100vh' }}>
      <style>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '10px 0' }}>
        <h3 style={{ margin: 0 }}>广场</h3>
        <div style={{ position: 'relative', cursor: 'pointer' }} onClick={() => setShowNotifications(!showNotifications)}>
          <span style={{ fontSize: 20 }}>🔔</span>
          {unreadCount > 0 && (
            <span style={{ position: 'absolute', top: -8, right: -8, background: '#d9534f', color: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12 }}>{unreadCount > 99 ? '99+' : unreadCount}</span>
          )}
        </div>
      </div>

      {message && <div style={{ padding: 8, marginBottom: 10, background: '#e8f5e9', borderRadius: 8, textAlign: 'center' }}>{message}</div>}

      {showNotifications && (
        <div style={{ position: 'absolute', top: 40, right: 0, width: 300, maxHeight: 400, overflowY: 'auto', background: '#fff', borderRadius: 12, boxShadow: '0 4px 20px rgba(0,0,0,0.15)', zIndex: 300, padding: 15 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <h4>消息通知</h4>
            {unreadCount > 0 && <button onClick={markAllRead} style={{ padding: '4px 10px', background: '#4a90d9', color: '#fff', border: 'none', borderRadius: 4, fontSize: 12 }}>全部已读</button>}
          </div>
          {notifications.length === 0 && <p style={{ color: '#999', fontSize: 13 }}>暂无通知</p>}
          {notifications.map(n => (
            <div key={n.id} onClick={() => { setShowNotifications(false); markAllRead(); openDetail({ id: n.post_id }); }} style={{ padding: '8px 0', borderBottom: '1px solid #f0f0f0', fontSize: 13, cursor: 'pointer' }}>
              <span style={{ color: n.is_read ? '#999' : '#333' }}>{n.type === 'comment' && `💬 用户 ${n.from_user_id?.slice(0, 8)} 评论了你的动态`}{n.type === 'like' && `❤️ 用户 ${n.from_user_id?.slice(0, 8)} 喜欢了你的动态`}</span>
              {n.content && <p style={{ color: '#666', fontSize: 12, margin: '4px 0 0' }}>"{n.content}"</p>}
              <div style={{ fontSize: 11, color: '#999' }}>{new Date(n.created_at).toLocaleString()}</div>
            </div>
          ))}
        </div>
      )}

      <div onScroll={handleScroll} style={{ maxHeight: 'calc(100vh - 140px)', overflowY: 'auto' }} className="hide-scrollbar">
        {loading ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            <p>加载中...</p>
          </div>
        ) : posts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
            <div style={{ fontSize: 48, marginBottom: 10 }}>📝</div>
            <p>暂无动态，快来发布第一条吧！</p>
          </div>
        ) : (
          <>
            {posts.map(post => renderPostCard(post))}
            {loadingMore && <p style={{ textAlign: 'center', color: '#999', padding: 20 }}>加载更多...</p>}
            {!hasMore && posts.length > 0 && <p style={{ textAlign: 'center', color: '#ccc', padding: 20, fontSize: 13 }}>— 已加载全部动态 —</p>}
          </>
        )}
      </div>

      <div style={{ position: 'fixed', bottom: 70, right: 20, zIndex: 100 }}>
        <button onClick={() => setShowPublish(true)} style={{ width: 50, height: 50, borderRadius: '50%', background: '#4a90d9', color: '#fff', border: 'none', fontSize: 24, boxShadow: '0 4px 12px rgba(0,0,0,0.2)', cursor: 'pointer' }}>+</button>
      </div>

      {showPublish && (
        <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.4)', zIndex: 200 }} onClick={() => setShowPublish(false)}>
          <div style={{ position: 'absolute', bottom: 0, width: '100%', maxWidth: 400, left: '50%', transform: 'translateX(-50%)', background: '#fff', borderRadius: '16px 16px 0 0', padding: 20, boxShadow: '0 -4px 20px rgba(0,0,0,0.1)' }} onClick={e => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
              <h4>发布动态</h4>
              <button onClick={() => setShowPublish(false)} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: '#999' }}>✕</button>
            </div>
            <textarea value={newContent} onChange={e => setNewContent(e.target.value)} placeholder="分享你的创作心得..." rows={4} style={{ width: '100%', padding: 12, borderRadius: 8, border: '1px solid #e0e0e0', fontSize: 15, outline: 'none', resize: 'none' }} />
            <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10 }}>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 14, color: '#4a90d9' }}><span>📷 添加图片</span><input type="file" accept="image/*" multiple onChange={handleImageUpload} style={{ display: 'none' }} disabled={uploading} /></label>
              <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer', fontSize: 14, color: '#333' }}><input type="checkbox" checked={isAnonymous} onChange={() => setIsAnonymous(!isAnonymous)} style={{ marginRight: 4 }} /> 匿名发布</label>
            </div>
            {uploadingImages.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {uploadingImages.map((url, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img src={url} alt="预览" style={{ width: 70, height: 70, borderRadius: 6, objectFit: 'cover' }} />
                    <span onClick={() => removeImage(i)} style={{ position: 'absolute', top: -8, right: -8, background: '#d9534f', color: '#fff', borderRadius: '50%', width: 20, height: 20, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 12 }}>✕</span>
                  </div>
                ))}
              </div>
            )}
            <button onClick={handlePost} disabled={uploading} style={{ width: '100%', marginTop: 15, padding: 12, background: '#4a90d9', color: '#fff', border: 'none', borderRadius: 8, fontSize: 16, fontWeight: '600', cursor: 'pointer' }}>发布</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default Square;
