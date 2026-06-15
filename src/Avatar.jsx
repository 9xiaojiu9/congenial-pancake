import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';
import { loadDressupItems, getCachedItems, getDefaultItems } from './dressupService.js';

function Avatar({ userId, url, name, frameId, profile, size = 44, style = {}, onClick }) {
  const [localProfile, setLocalProfile] = useState(null);
  const [frames, setFrames] = useState(() => {
    const cached = getCachedItems('frame');
    if (cached) return cached;
    return getDefaultItems('frame');
  });
  const [framesLoaded, setFramesLoaded] = useState(!!getCachedItems('frame'));

  useEffect(() => {
    if (!framesLoaded) {
      loadDressupItems('frame').then(items => {
        setFrames(items);
        setFramesLoaded(true);
      });
    }
  }, [framesLoaded]);

  useEffect(() => {
    if (!userId) {
      setLocalProfile(null);
      return;
    }
    if (profile && profile.frame_id) {
      setLocalProfile(profile);
      return;
    }
    if (url || name || frameId) {
      setLocalProfile({ avatar_url: url || null, nickname: name || '?', frame_id: frameId || 'none' });
      return;
    }
    supabase
      .from('profiles')
      .select('nickname, avatar_url, frame_id')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        const p = data || { nickname: userId.slice(0, 8), avatar_url: null, frame_id: 'none' };
        setLocalProfile(p);
      });
  }, [userId, url, name, frameId, profile]);

  const p = localProfile || profile || {};
  const displayName = p.nickname || name || userId?.slice(0, 8) || '?';
  const avatarUrl = p.avatar_url || url || null;
  const activeFrameId = p.frame_id || frameId || 'none';

  const frame = frames.find(f => f.item_id === activeFrameId) || frames[0];
  const sv = frame?.style_value || {};
  const hasFrame = activeFrameId && activeFrameId !== 'none' && (sv.size || 0) > 0;

  const avatarCore = avatarUrl ? (
    <img src={avatarUrl} alt={displayName}
      style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', display: 'block' }}
      onClick={onClick} />
  ) : (
    <div style={{
      width: size, height: size, borderRadius: '50%', background: '#4a90d9',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'white', fontSize: size * 0.45, fontWeight: 'bold',
      cursor: onClick ? 'pointer' : 'default',
    }} onClick={onClick}>
      {displayName.charAt(0).toUpperCase()}
    </div>
  );

  if (!hasFrame) return avatarCore;

  const outerSize = size + (sv.size || 0) * 2 + 4;
  const frameStyle = frame?.image_url
    ? { backgroundImage: `url(${frame.image_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: sv.color || 'transparent' };

  return (
    <div style={{
      width: outerSize, height: outerSize, borderRadius: '50%',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      flexShrink: 0, ...frameStyle, border: sv.border || 'none', ...style,
    }}>
      {avatarCore}
    </div>
  );
}

export default Avatar;
