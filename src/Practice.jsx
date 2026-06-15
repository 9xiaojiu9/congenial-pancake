import React, { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from './supabaseClient.js';
import MaterialManager from './MaterialManager.jsx';
import MasterGuidance from './MasterGuidance.jsx';
import { isPC } from './components/ElectronPanel.jsx';

const PRACTICE_MATERIALS = {
  透视: {
    basic: { title: '透视基础', description: '从一点透视开始，建立基本空间感。', tasks: ['用简单几何体练习一点透视', '画出不同视平线下的立方体', '找一个房间照片，画出透视线并标注消失点和视平线'] },
    intermediate: { title: '透视进阶', description: '掌握两点透视和三点透视。', tasks: ['练习两点透视，画出不同角度的建筑', '尝试三点透视，表现仰视或俯视', '结合透视知识，画一个有纵深感的街道'] },
    advanced: { title: '透视高阶', description: '灵活运用透视进行创作。', tasks: ['分析大师作品中复杂透视的运用', '创作一幅包含多个消失点的幻想场景', '尝试故意打破透视规则'] }
  },
  结构: {
    basic: { title: '结构基础', description: '从几何体概括开始。', tasks: ['用正方体、球体、圆柱体概括日常物品', '画出简单静物的结构透视图', '临摹简单的人体骨骼框架'] },
    intermediate: { title: '结构进阶', description: '深入学习人体解剖。', tasks: ['分析人体各部位的体块穿插关系', '临摹人体肌肉解剖图', '画出不同动态下的人体几何概括'] },
    advanced: { title: '结构高阶', description: '精确的结构分析。', tasks: ['对复杂机械或怪物进行结构设计', '创作一个具有复杂动态的角色', '研究大师作品中的结构夸张与变形'] }
  },
  比例: {
    basic: { title: '比例基础', description: '掌握头身比、基本肢体比例。', tasks: ['画出标准7.5头身的站姿人物', '练习不同头身比的同一角色', '用参考线检查自己画作的比例问题'] },
    intermediate: { title: '比例进阶', description: '学习不同风格的比例变化。', tasks: ['设计一个英雄角色，使用9头身', '设计一个可爱角色，使用3头身', '分析不同画师的比例处理差异'] },
    advanced: { title: '比例高阶', description: '将比例作为风格化手段。', tasks: ['创作一系列角色，使用不同的比例风格', '研究时尚插画中极度夸张的比例', '画一个完全不符合常规比例但仍然有美感的角色'] }
  },
  光影: {
    basic: { title: '光影基础', description: '理解光源、明暗交界线。', tasks: ['用单一光源对几何体进行明暗练习', '画出球体的明暗五大调子', '找一个实物照片，分析其光源方向和投影'] },
    intermediate: { title: '光影进阶', description: '学习复杂光照效果。', tasks: ['练习不同材质的光影表现', '画出同一物体在不同光源下的效果', '尝试添加辅助光，表现暗部细节'] },
    advanced: { title: '光影高阶', description: '用光影营造氛围。', tasks: ['分析伦勃朗、卡拉瓦乔等大师的用光', '创作一幅用光影引导视线的插画', '尝试使用非常规光源营造特殊氛围'] }
  },
  色彩: {
    basic: { title: '色彩基础', description: '学习色相、明度、饱和度。', tasks: ['制作一个12色色环', '练习单色配色、邻近色配色、互补色配色', '用限定色板完成一幅小画'] },
    intermediate: { title: '色彩进阶', description: '深入理解冷暖对比。', tasks: ['临摹一张你喜欢的作品，分析其配色方案', '用冷暖两种色调画同一构图', '学习如何在阴影中加入环境色'] },
    advanced: { title: '色彩高阶', description: '形成个人色彩风格。', tasks: ['研究某一艺术流派的典型用色', '创作一系列作品，尝试不同的色彩主导情绪', '挑战使用高饱和度的颜色但保持画面和谐'] }
  },
  构成: {
    basic: { title: '构成基础', description: '学习构图的基本原则。', tasks: ['分析经典绘画或摄影作品，标出视觉引导线', '用同一个简单物体，练习9种不同构图', '练习运用三分法放置主体'] },
    intermediate: { title: '构成进阶', description: '掌握对比、节奏、疏密。', tasks: ['分析电影画面中的构图运用', '创作一幅使用对角线构图动态感的作品', '练习利用大小对比突出主体'] },
    advanced: { title: '构成高阶', description: '打破常规构图。', tasks: ['研究平面设计中的构成法则', '尝试极简构图，用最少的元素表达最多的内容', '创作一幅具有多层视觉深度和复杂引导线的作品'] }
  },
  完成度: {
    basic: { title: '完成度基础', description: '学会深入刻画。', tasks: ['选择一幅之前的草图，将完成度提升至80%', '练习在主体上添加细节，同时简化背景', '学习如何处理边缘'] },
    intermediate: { title: '完成度进阶', description: '掌握不同材质的精细刻画。', tasks: ['分别练习金属、玻璃、布料、皮肤等材质', '临摹一张高度完成的商业插画', '创作一幅有多个材质的静物组合'] },
    advanced: { title: '完成度高阶', description: '达到专业级水准。', tasks: ['分析顶级游戏原画或电影概念图的细节分布', '挑战在限定时间内完成一幅高完成度作品', '创作一幅可以作为个人代表作的完整插画'] }
  },
};

function Practice() {
  const [practiceTab, setPracticeTab] = useState('free');
  const [acceptedPartners, setAcceptedPartners] = useState([]);
  const [focusRooms, setFocusRooms] = useState([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [newRoomTitle, setNewRoomTitle] = useState('');
  const [startTime, setStartTime] = useState('');
  const [duration, setDuration] = useState(60);
  const [selectedPartnerId, setSelectedPartnerId] = useState('');
  const [activeRoom, setActiveRoom] = useState(null);
  const [timer, setTimer] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [message, setMessage] = useState('');
  const [currentUserId, setCurrentUserId] = useState(null);
  const [isVip, setIsVip] = useState(false);

  const [weakestDimension, setWeakestDimension] = useState(null);
  const [weakestScore, setWeakestScore] = useState(null);
  const [abilityScores, setAbilityScores] = useState(null);
  const [practiceLevel, setPracticeLevel] = useState('basic');
  const [currentMaterial, setCurrentMaterial] = useState(null);
  const [isAdmin, setIsAdmin] = useState(true);
  const [showManager, setShowManager] = useState(false);

  const notificationTimers = useRef({});
  const messageTimer = useRef(null);

  const showTempMessage = (msg) => {
    if (messageTimer.current) clearTimeout(messageTimer.current);
    setMessage(msg);
    messageTimer.current = setTimeout(() => setMessage(''), 3000);
  };

  useEffect(() => {
    getCurrentUser();
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    loadAcceptedPartners();
    loadFocusRooms();
    if (practiceTab === 'targeted') {
      analyzeWeakness();
    }
  }, [currentUserId, practiceTab]);

  // 心跳刷新练习室列表（检测 PC 端状态变化）
  useEffect(() => {
    if (!currentUserId) return;
    const interval = setInterval(() => {
      if (practiceTab === 'free') loadFocusRooms();
    }, 10000);
    return () => clearInterval(interval);
  }, [currentUserId, practiceTab]);

  const getCurrentUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
      setIsAdmin(true);
      const { data: profile } = await supabase
        .from('profiles')
        .select('is_vip')
        .eq('id', user.id)
        .single();
      if (profile) setIsVip(profile.is_vip || false);
    }
  };

  const loadAcceptedPartners = async () => {
    if (!currentUserId) return;
    const { data: asUser } = await supabase.from('partners').select('partner_id').eq('user_id', currentUserId).eq('status', 'accepted');
    const { data: asPartner } = await supabase.from('partners').select('user_id').eq('partner_id', currentUserId).eq('status', 'accepted');
    const ids = [...(asUser || []).map(r => r.partner_id), ...(asPartner || []).map(r => r.user_id)];
    setAcceptedPartners([...new Set(ids)]);
  };

  const loadFocusRooms = async () => {
    if (!currentUserId) return;
    setLoadingRooms(true);
    const { data: rooms } = await supabase
      .from('focus_rooms')
      .select('*')
      .or(`creator_id.eq.${currentUserId},partner_id.eq.${currentUserId}`)
      .neq('status', 'completed');
    const now = Date.now();
    const toComplete = [];
    (rooms || []).forEach(room => {
      const endTime = new Date(room.scheduled_time).getTime() + room.duration_minutes * 60000;
      if (endTime < now) toComplete.push(room.id);
    });
    if (toComplete.length > 0) {
      await supabase.from('focus_rooms').update({ status: 'completed', active_device: null }).in('id', toComplete);
    }
    const { data: allRooms } = await supabase
      .from('focus_rooms')
      .select('*')
      .or(`creator_id.eq.${currentUserId},partner_id.eq.${currentUserId}`)
      .order('scheduled_time', { ascending: true });
    setFocusRooms(allRooms || []);
    setLoadingRooms(false);
    setupNotifications(allRooms || []);
  };

  const setupNotifications = (rooms) => {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const now = Date.now();
    rooms.forEach(room => {
      if (room.status === 'completed') return;
      const startTime = new Date(room.scheduled_time).getTime();
      const delay = startTime - now - 60000;
      if (notificationTimers.current[room.id]) clearTimeout(notificationTimers.current[room.id]);
      if (delay > 0) {
        notificationTimers.current[room.id] = setTimeout(() => {
          new Notification('练习室即将开始', { body: `"${room.title}" 将在1分钟后开始，做好准备！` });
        }, delay);
      }
    });
  };

  const analyzeWeakness = async () => {
    if (!currentUserId) return;

    const { data: profile } = await supabase
      .from('profiles')
      .select('ability_perspective, ability_structure, ability_proportion, ability_light, ability_color, ability_composition, ability_completeness')
      .eq('id', currentUserId)
      .single();

    if (!profile) { setMessage('无法获取能力数据'); return; }

    const dims = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];
    const fields = ['ability_perspective', 'ability_structure', 'ability_proportion', 'ability_light', 'ability_color', 'ability_composition', 'ability_completeness'];

    const scores = {};
    let hasData = false;
    dims.forEach((d, i) => {
      const val = profile[fields[i]];
      if (val !== null && val !== undefined) {
        scores[d] = Math.round(val);
        hasData = true;
      } else {
        scores[d] = 0;
      }
    });

    if (!hasData) { setMessage('暂无能力数据，请先上传作品并获取评分'); return; }

    let weakest = dims[0];
    let lowest = scores[weakest];
    dims.forEach(d => { if (scores[d] < lowest) { weakest = d; lowest = scores[d]; } });

    setAbilityScores(scores);
    setWeakestDimension(weakest);
    setWeakestScore(lowest);

    let level;
    if (lowest <= 50) level = 'basic';
    else if (lowest <= 70) level = 'intermediate';
    else level = 'advanced';
    setPracticeLevel(level);

    const { data: materials } = await supabase
      .from('practice_materials')
      .select('*')
      .eq('dimension', weakest)
      .eq('level', level)
      .maybeSingle();

    if (materials) {
      setCurrentMaterial(materials);
    } else {
      const local = PRACTICE_MATERIALS[weakest]?.[level];
      setCurrentMaterial(local || null);
    }

    setMessage('');
  };

  const checkTimeConflict = async () => {
    if (!startTime) return false;
    const start = new Date(startTime).getTime(); const end = start + duration * 60000;
    const { data: existing } = await supabase.from('focus_rooms').select('scheduled_time, duration_minutes').or(`creator_id.eq.${currentUserId},partner_id.eq.${currentUserId}`).eq('status', 'waiting');
    if (!existing) return false;
    for (let room of existing) {
      const roomStart = new Date(room.scheduled_time).getTime();
      const roomEnd = roomStart + room.duration_minutes * 60000;
      if (start < roomEnd && end > roomStart) return true;
    }
    return false;
  };

  const createFocusRoom = async () => {
    if (!selectedPartnerId) { setMessage('请选择搭子'); return; }
    if (!newRoomTitle.trim()) { setMessage('请输入标题'); return; }
    if (!startTime) { setMessage('请选择开始时间'); return; }
    const hasConflict = await checkTimeConflict();
    if (hasConflict) { setMessage('时间段与已有练习室冲突，请调整时间'); return; }
    const { error } = await supabase.from('focus_rooms').insert({
      creator_id: currentUserId, partner_id: selectedPartnerId,
      title: newRoomTitle, scheduled_time: new Date(startTime).toISOString(), duration_minutes: duration,
    });
    if (error) setMessage('创建失败: ' + error.message);
    else { setMessage('练习室已创建！'); setNewRoomTitle(''); setStartTime(''); setShowCreate(false); loadFocusRooms(); }
  };

  const deleteFocusRoom = async (roomId) => {
    if (!window.confirm('确定删除这个练习室吗？')) return;
    const { error } = await supabase.from('focus_rooms').delete().eq('id', roomId);
    if (error) setMessage('删除失败: ' + error.message);
    else { setMessage('已删除'); loadFocusRooms(); }
  };

  const isRoomExpired = (room) => {
    const endTime = new Date(room.scheduled_time).getTime() + room.duration_minutes * 60000;
    return Date.now() > endTime;
  };

  const startTimer = async (room) => {
    // 手机端检测：如果已有人在电脑端开启
    if (!isPC && room.active_device) {
      showTempMessage('🖥️ 该练习室已在电脑端开启，请用电脑进入');
      return;
    }

    setActiveRoom(room);
    const now = Date.now();
    const end = new Date(room.scheduled_time).getTime() + room.duration_minutes * 60000;
    const remaining = Math.max(0, Math.floor((end - now) / 1000));
    setTimer(remaining);
    setTimerRunning(true);

    // PC 端标记
    if (isPC) {
      await supabase.from('focus_rooms').update({ active_device: 'pc' }).eq('id', room.id);
      // 通知搭子
      if (room.partner_id) {
        try {
          await supabase.from('notifications').insert({
            id: Date.now() + Math.floor(Math.random() * 1000),
            user_id: room.partner_id === currentUserId ? room.creator_id : room.partner_id,
            type: 'focus_room_started',
            content: `🖥️ 搭子已在电脑端开启练习室「${room.title}」`,
            created_at: new Date().toISOString(),
          });
        } catch (e) {}
      }
    }
  };

  // 截图并发送给搭子
  const handleScreenshot = async () => {
    if (!isPC || !window.electronAPI) return;
    try {
      const dataUrl = await window.electronAPI.takeScreenshot();
      if (!dataUrl || !activeRoom) return;

      const partnerId = activeRoom.creator_id === currentUserId
        ? activeRoom.partner_id
        : activeRoom.creator_id;

      // 上传截图到 storage
      const ext = 'png';
      const fileName = `screenshot_${currentUserId}_${Date.now()}.${ext}`;
      const base64 = dataUrl.split(',')[1];
      const byteChars = atob(base64);
      const byteNums = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteNums[i] = byteChars.charCodeAt(i);
      const byteArr = new Uint8Array(byteNums);
      const blob = new Blob([byteArr], { type: 'image/png' });

      const { error: uploadErr } = await supabase.storage.from('chat-images').upload(fileName, blob);
      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage.from('chat-images').getPublicUrl(fileName);

      await supabase.from('partner_messages').insert({
        sender_id: currentUserId,
        receiver_id: partnerId,
        message: '📸 练习截图',
        message_type: 'image',
        image_url: urlData.publicUrl,
      });

      showTempMessage('✅ 截图已发送给搭子');
    } catch (e) {
      showTempMessage('❌ 截图发送失败: ' + e.message);
    }
  };

  // 退出练习室
  const exitRoom = async () => {
    if (isPC && activeRoom) {
      await supabase.from('focus_rooms').update({ active_device: null }).eq('id', activeRoom.id);
    }
    setActiveRoom(null);
    setTimerRunning(false);
    loadFocusRooms();
  };

  const handleAutoComplete = useCallback(async () => {
    if (!activeRoom) return;
    const isCreator = currentUserId === activeRoom.creator_id;
    const updateField = isCreator ? 'creator_completed' : 'partner_completed';

    // 清除 active_device
    const updateData = { [updateField]: true };
    if (isPC) updateData.active_device = null;
    await supabase.from('focus_rooms').update(updateData).eq('id', activeRoom.id);

    const { data: updated } = await supabase.from('focus_rooms').select('*').eq('id', activeRoom.id).single();
    if (updated?.creator_completed && updated?.partner_completed) {
      await supabase.from('focus_rooms').update({ status: 'completed', active_device: null }).eq('id', activeRoom.id);
    }

    await supabase.from('points_history').insert({
      user_id: currentUserId,
      points: 15,
      action: '完成练习打卡',
      description: `完成专注练习：${activeRoom.title}`,
    });
    await supabase.rpc('increment_points', { amount: 15 });

    // 🫘 搭豆：练习打卡 +1（日限1次）
    try {
      const today = new Date().toISOString().slice(0, 10);
      const { count: cnt } = await supabase
        .from('coin_transactions')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', currentUserId)
        .eq('action', 'practice')
        .gte('created_at', today + 'T00:00:00');
      if ((cnt || 0) < 1) {
        await supabase.from('coin_transactions').insert({
          user_id: currentUserId,
          type: 'earn',
          action: 'practice',
          coins: 1,
          description: `练习打卡：${activeRoom.title}`,
        });
        await supabase.rpc('increment_coins', { amount: 1 });
      }
    } catch (_) {}

    setMessage('练习时间到，已自动打卡。积分 +15');
    setActiveRoom(null);
    loadFocusRooms();
  }, [activeRoom, currentUserId, isPC]);

  const manualComplete = async () => { await handleAutoComplete(); };

  useEffect(() => {
    let interval;
    if (timerRunning && timer > 0) {
      interval = setInterval(() => setTimer(prev => prev - 1), 1000);
    } else if (timerRunning && timer <= 0) {
      setTimerRunning(false);
      handleAutoComplete();
    }
    return () => clearInterval(interval);
  }, [timerRunning, timer, handleAutoComplete]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60); const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const tabStyle = (t) => ({
    flex: 1, padding: '10px 0', textAlign: 'center',
    background: practiceTab === t ? '#4a90d9' : '#e8e8e8',
    color: practiceTab === t ? 'white' : '#333', border: 'none', fontSize: 14, cursor: 'pointer',
  });

  return (
    <div style={{ padding: '0 10px' }}>
      <h3>练习 {isPC && <span style={{ fontSize: 11, color: '#999' }}>· PC端同步模式</span>}</h3>
      <div style={{ display: 'flex', marginBottom: 15, borderRadius: 8, overflow: 'hidden' }}>
        <button style={tabStyle('free')} onClick={() => setPracticeTab('free')}>自由练习</button>
        <button style={tabStyle('targeted')} onClick={() => setPracticeTab('targeted')}>针对练习</button>
        <button style={tabStyle('master')} onClick={() => setPracticeTab('master')}>大神指导</button>
      </div>

      {message && <div style={{ padding: 8, marginBottom: 10, background: '#e8f5e9', borderRadius: 4, fontSize: 13 }}>{message}</div>}

      {activeRoom ? (
        <div style={{ textAlign: 'center', padding: 20 }}>
          <h3>{activeRoom.title}</h3>
          <div style={{ fontSize: 48, fontWeight: 'bold', color: '#4a90d9', margin: '20px 0' }}>{formatTime(timer)}</div>

          {/* PC 端：截图按钮 */}
          {isPC && (
            <div style={{ marginTop: 10, marginBottom: 10 }}>
              <button onClick={handleScreenshot}
                style={{
                  padding: '8px 20px', background: '#667eea', color: '#fff',
                  border: 'none', borderRadius: 8, fontSize: 13, cursor: 'pointer',
                  marginBottom: 4,
                }}>
                📸 截图发给搭子
              </button>
              <div style={{ fontSize: 11, color: '#999' }}>截图会自动发送给搭子，方便讨论</div>
            </div>
          )}

          <div style={{ marginTop: 20, display: 'flex', gap: 10, justifyContent: 'center' }}>
            <button onClick={manualComplete} style={{ padding: '10px 20px', background: '#5cb85c', color: 'white', border: 'none', borderRadius: 8 }}>完成打卡</button>
            <button onClick={exitRoom} style={{ padding: '10px 20px', background: '#d9534f', color: 'white', border: 'none', borderRadius: 8 }}>退出（不打卡）</button>
          </div>
        </div>
      ) : (
        <>
          {practiceTab === 'free' && (
            <>
              <button onClick={() => setShowCreate(!showCreate)} style={{ padding: '10px 20px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8, marginBottom: 15 }}>+ 创建练习室</button>
              {showCreate && (
                <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 15, marginBottom: 15 }}>
                  <p style={{ fontWeight: 'bold' }}>新练习室</p>
                  <select value={selectedPartnerId} onChange={e => setSelectedPartnerId(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 4, border: '1px solid #ccc' }}>
                    <option value="">选择搭子</option>
                    {acceptedPartners.map(id => <option key={id} value={id}>搭子 {id.slice(0, 8)}...</option>)}
                  </select>
                  <input value={newRoomTitle} onChange={e => setNewRoomTitle(e.target.value)} placeholder="练习标题" style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 4, border: '1px solid #ccc' }} />
                  <label style={{ fontSize: 14 }}>开始时间</label>
                  <input type="datetime-local" value={startTime} onChange={e => setStartTime(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 4, border: '1px solid #ccc' }} />
                  <label style={{ fontSize: 14 }}>时长（分钟）</label>
                  <input type="number" value={duration} onChange={e => setDuration(Number(e.target.value))} min={5} max={180} style={{ width: '100%', padding: 8, marginBottom: 10, borderRadius: 4, border: '1px solid #ccc' }} />
                  <div style={{ display: 'flex', gap: 10 }}>
                    <button onClick={createFocusRoom} style={{ padding: '10px 20px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8 }}>创建</button>
                    <button onClick={() => setShowCreate(false)} style={{ padding: '10px 20px', background: '#e0e0e0', border: 'none', borderRadius: 8 }}>取消</button>
                  </div>
                </div>
              )}
              <h4>练习室列表</h4>
              {loadingRooms && <p style={{ color: '#999' }}>加载中...</p>}
              {!loadingRooms && focusRooms.length === 0 && <p style={{ color: '#999' }}>暂无练习室</p>}
              {focusRooms.map(room => {
                const expired = isRoomExpired(room);
                const isBlocked = !isPC && room.active_device; // 手机端被 PC 占用
                return (
                  <div key={room.id} style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 10, opacity: isBlocked ? 0.6 : 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <strong>{room.title}</strong>
                      <span style={{ color: room.status === 'completed' ? '#5cb85c' : (expired ? '#999' : '#f0ad4e'), fontSize: 13 }}>
                        {room.status === 'completed' ? '已完成' : (expired ? '已过期' : '进行中')}
                      </span>
                    </div>
                    <div style={{ fontSize: 13, color: '#666', marginTop: 5 }}>
                      🕒 {new Date(room.scheduled_time).toLocaleString()} | {room.duration_minutes}分钟
                      {room.creator_id === currentUserId ? ' (我创建)' : ' (搭子创建)'}
                      {room.creator_completed && ' ✅我已完成'}
                      {room.partner_completed && ' ✅搭子已完成'}
                      {room.active_device === 'pc' && (
                        <span style={{ color: '#667eea', fontWeight: 'bold', marginLeft: 8 }}>🖥️ 电脑端开启</span>
                      )}
                    </div>
                    <div style={{ marginTop: 8, display: 'flex', gap: 8 }}>
                      {room.status !== 'completed' && !expired && (
                        isBlocked ? (
                          <button disabled style={{ padding: '6px 12px', background: '#ccc', color: '#999', border: 'none', borderRadius: 4, cursor: 'not-allowed' }}>
                            🖥️ 电脑端已开启
                          </button>
                        ) : (
                          <button onClick={() => startTimer(room)} style={{ padding: '6px 12px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 4 }}>
                            进入
                          </button>
                        )
                      )}
                      <button onClick={() => deleteFocusRoom(room.id)} style={{ padding: '6px 12px', background: '#d9534f', color: 'white', border: 'none', borderRadius: 4 }}>删除</button>
                    </div>
                  </div>
                );
              })}
            </>
          )}

          {practiceTab === 'targeted' && (
            <div>
              <h4>针对性训练</h4>
              {abilityScores ? (
                <div style={{ marginBottom: 15 }}>
                  <p style={{ fontSize: 14, color: '#666' }}>根据你的能力值，当前最需要加强的是：</p>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                    {Object.entries(abilityScores).map(([k, v]) => (
                      <span key={k} style={{ padding: '4px 8px', borderRadius: 12, fontSize: 13, backgroundColor: k === weakestDimension ? '#ffebee' : '#e8f5e9', fontWeight: k === weakestDimension ? 'bold' : 'normal' }}>{k}: {v}</span>
                    ))}
                  </div>
                  <p style={{ marginTop: 10, fontSize: 14 }}>最弱项：<strong style={{ color: '#d9534f' }}>{weakestDimension}</strong>（{weakestScore}分）</p>
                  <p style={{ fontSize: 13, color: '#666' }}>{practiceLevel === 'basic' && '推荐基础训练，打好根基。'}{practiceLevel === 'intermediate' && '推荐进阶训练，突破瓶颈。'}{practiceLevel === 'advanced' && '已经是高手了，来点高阶挑战吧！'}</p>
                  {currentMaterial && (
                    <div style={{ border: '1px solid #4a90d9', borderRadius: 8, padding: 15, marginTop: 15, backgroundColor: '#f0f8ff' }}>
                      <h4>{currentMaterial.title}</h4>
                      {currentMaterial.image_url && (
                        <img src={currentMaterial.image_url} alt={currentMaterial.title} style={{ width: '100%', maxHeight: 200, objectFit: 'contain', borderRadius: 8, marginBottom: 10 }} />
                      )}
                      <p style={{ fontSize: 14, color: '#666' }}>{currentMaterial.description}</p>
                      <ul style={{ fontSize: 14, color: '#333', paddingLeft: 20 }}>
                        {currentMaterial.tasks.map((task, i) => (<li key={i} style={{ marginBottom: 5 }}>{task}</li>))}
                      </ul>
                    </div>
                  )}
                  {isAdmin && (
                    <div style={{ marginTop: 15, textAlign: 'center' }}>
                      <button onClick={() => setShowManager(true)} style={{ padding: '8px 16px', background: '#ff9800', color: 'white', border: 'none', borderRadius: 4 }}>管理练习资料</button>
                    </div>
                  )}
                </div>
              ) : (
                <p style={{ color: '#999' }}>正在分析能力值...</p>
              )}
            </div>
          )}

          {practiceTab === 'master' && <MasterGuidance />}
        </>
      )}
      {showManager && <MaterialManager onClose={() => setShowManager(false)} />}
    </div>
  );
}

export default Practice;
