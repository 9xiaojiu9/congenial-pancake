// src/MasterGuidance.jsx
import React, { useState, useEffect, useRef } from 'react';
import { supabase } from './supabaseClient';
import { toast } from 'react-hot-toast';

const DIMENSION_FIELDS = [
  'ability_perspective', 'ability_structure', 'ability_proportion',
  'ability_light', 'ability_color', 'ability_composition', 'ability_completeness',
];

// =============================================
// 支付接口占位 — 以后接入微信/支付宝只改这里
// =============================================
const handleExternalPayment = async (itemType, itemId, price, sellerId) => {
  // TODO: 接入微信支付/支付宝
  // 1. 调用后端创建支付订单
  // 2. 跳转支付页面
  // 3. 回调后写 master_orders + 分账（99%卖家 / 1%平台）
  toast('支付功能即将开放，敬请期待');
  return null;
};

function MasterGuidance() {
  const [subTab, setSubTab] = useState('video'); // 'video' | 'appointment'
  const [videos, setVideos] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState(null);
  const [masterLevel, setMasterLevel] = useState(null); // '出山' | '大神' | null
  const [abilityAvg, setAbilityAvg] = useState(0);

  // 表单状态
  const [showVideoForm, setShowVideoForm] = useState(false);
  const [showApptForm, setShowApptForm] = useState(false);
  const [videoTitle, setVideoTitle] = useState('');
  const [videoDesc, setVideoDesc] = useState('');
  const [videoPrice, setVideoPrice] = useState(0);
  const [videoFile, setVideoFile] = useState(null);
  const [thumbFile, setThumbFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [apptTitle, setApptTitle] = useState('');
  const [apptDesc, setApptDesc] = useState('');
  const [apptPrice, setApptPrice] = useState(0);
  const [apptTime, setApptTime] = useState('');
  const [apptDuration, setApptDuration] = useState(60);
  const [creating, setCreating] = useState(false);

  const videoInputRef = useRef();
  const thumbInputRef = useRef();

  useEffect(() => { init(); }, []);

  const init = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
      await checkMasterLevel(user.id);
    }
    await loadData();
    setLoading(false);
  };

  // ========== 等级检测 ==========
  const checkMasterLevel = async (userId) => {
    const { data: profile } = await supabase
      .from('profiles')
      .select(DIMENSION_FIELDS.join(', '))
      .eq('id', userId)
      .single();

    if (!profile) return;
    const values = DIMENSION_FIELDS.map(f => profile[f] || 0).filter(v => v > 0);
    if (values.length === 0) return;
    const avg = values.reduce((a, b) => a + b, 0) / values.length;
    setAbilityAvg(Math.round(avg));

    if (avg >= 85) setMasterLevel('大神');
    else if (avg >= 70) setMasterLevel('出山');
    else setMasterLevel(null);
  };

  // ========== 数据加载 ==========
  const loadData = async () => {
    const [videoRes, apptRes] = await Promise.all([
      supabase.from('master_videos').select('*').eq('status', 'active').order('created_at', { ascending: false }),
      supabase.from('master_appointments').select('*').eq('status', 'available').order('scheduled_time', { ascending: true }),
    ]);
    setVideos(videoRes.data || []);
    setAppointments(apptRes.data || []);
  };

  // ========== 上传视频 ==========
  const handleUploadVideo = async () => {
    if (!videoTitle.trim()) { toast.error('请输入标题'); return; }
    if (!videoFile) { toast.error('请选择视频文件'); return; }
    if (videoFile.size > 500 * 1024 * 1024) { toast.error('视频不能超过500MB'); return; }

    setUploading(true);
    try {
      const userId = currentUserId;
      const videoExt = videoFile.name.split('.').pop();
      const videoPath = `${userId}/${Date.now()}_video.${videoExt}`;

      const { error: uploadErr } = await supabase.storage
        .from('master-videos')
        .upload(videoPath, videoFile);
      if (uploadErr) throw uploadErr;

      const { data: urlData } = supabase.storage
        .from('master-videos')
        .getPublicUrl(videoPath);

      let thumbnailUrl = null;
      if (thumbFile) {
        const thumbExt = thumbFile.name.split('.').pop();
        const thumbPath = `${userId}/${Date.now()}_thumb.${thumbExt}`;
        await supabase.storage.from('master-videos').upload(thumbPath, thumbFile);
        const { data: thumbUrlData } = supabase.storage
          .from('master-videos')
          .getPublicUrl(thumbPath);
        thumbnailUrl = thumbUrlData.publicUrl;
      }

      const { error: insertErr } = await supabase.from('master_videos').insert({
        id: Date.now(),
        user_id: userId,
        title: videoTitle.trim(),
        description: videoDesc.trim(),
        video_url: urlData.publicUrl,
        thumbnail_url: thumbnailUrl,
        price: parseFloat(videoPrice) || 0,
      });
      if (insertErr) throw insertErr;

      toast.success('视频发布成功！');
      setShowVideoForm(false);
      setVideoTitle(''); setVideoDesc(''); setVideoPrice(0);
      setVideoFile(null); setThumbFile(null);
      loadData();
    } catch (e) {
      toast.error('发布失败: ' + e.message);
    }
    setUploading(false);
  };

  // ========== 创建预约 ==========
  const handleCreateAppointment = async () => {
    if (!apptTitle.trim()) { toast.error('请输入标题'); return; }
    if (!apptTime) { toast.error('请选择时间'); return; }
    if (new Date(apptTime).getTime() < Date.now()) { toast.error('时间不能是过去'); return; }

    setCreating(true);
    try {
      const { error } = await supabase.from('master_appointments').insert({
        id: Date.now(),
        master_user_id: currentUserId,
        title: apptTitle.trim(),
        description: apptDesc.trim(),
        price: parseFloat(apptPrice) || 0,
        scheduled_time: new Date(apptTime).toISOString(),
        duration_minutes: parseInt(apptDuration) || 60,
      });
      if (error) throw error;

      toast.success('预约时段创建成功！');
      setShowApptForm(false);
      setApptTitle(''); setApptDesc(''); setApptPrice(0);
      setApptTime(''); setApptDuration(60);
      loadData();
    } catch (e) {
      toast.error('创建失败: ' + e.message);
    }
    setCreating(false);
  };

  // ========== 购买（支付占位） ==========
  const handleBuy = async (type, item) => {
    if (!currentUserId) { toast.error('请先登录'); return; }
    const sellerId = type === 'video' ? item.user_id : item.master_user_id;
    if (sellerId === currentUserId) { toast.error('不能购买自己的内容'); return; }
    if (!window.confirm(`确认支付 ¥${item.price} 购买「${item.title}」？`)) return;
    await handleExternalPayment(type, item.id, item.price, sellerId);
  };

  // ========== 删除 ==========
  const handleDeleteVideo = async (id) => {
    if (!window.confirm('确定删除这个视频？')) return;
    await supabase.from('master_videos').delete().eq('id', id);
    loadData();
  };
  const handleDeleteAppointment = async (id) => {
    if (!window.confirm('确定取消这个预约时段？')) return;
    await supabase.from('master_appointments').delete().eq('id', id);
    loadData();
  };

  // ========== 渲染 ==========
  if (loading) return <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>加载中...</div>;

  const levelBadge = masterLevel === '大神'
    ? { label: '大神', emoji: '👑', bg: '#fff3e0', color: '#e65100' }
    : masterLevel === '出山'
      ? { label: '出山', emoji: '⛰️', bg: '#e8f5e9', color: '#2e7d32' }
      : null;

  return (
    <div style={{ padding: '0 0 20px' }}>
      {/* 等级标识 */}
      {levelBadge && (
        <div style={{
          textAlign: 'center', padding: '10px 0 15px',
          fontSize: 14, color: levelBadge.color,
        }}>
          {levelBadge.emoji} 你是 <strong>{levelBadge.label}</strong>，可以发布内容赚取收入
          <span style={{ fontSize: 12, color: '#999', marginLeft: 8 }}>
            （能力均分 {abilityAvg}）
          </span>
        </div>
      )}

      {/* 子Tab */}
      <div style={{ display: 'flex', marginBottom: 15, borderRadius: 8, overflow: 'hidden' }}>
        <button onClick={() => setSubTab('video')} style={tabStyle(subTab === 'video')}>
          🎬 视频教学
        </button>
        <button onClick={() => setSubTab('appointment')} style={tabStyle(subTab === 'appointment')}>
          📅 预约指导
        </button>
      </div>

      {/* ========== 视频 Tab ========== */}
      {subTab === 'video' && (
        <>
          {masterLevel && (
            <button onClick={() => setShowVideoForm(!showVideoForm)} style={publishBtnStyle}>
              ＋ 发布视频
            </button>
          )}

          {/* 上传表单 */}
          {showVideoForm && (
            <div style={formCardStyle}>
              <div style={{ fontWeight: 'bold', marginBottom: 10, color: 'var(--text)' }}>发布教学视频</div>
              <input value={videoTitle} onChange={e => setVideoTitle(e.target.value)} placeholder="视频标题" style={inputStyle} />
              <textarea value={videoDesc} onChange={e => setVideoDesc(e.target.value)} placeholder="视频描述（选填）" style={{ ...inputStyle, height: 60, resize: 'vertical' }} />
              <div style={formRowStyle}>
                <label style={{ fontSize: 13, color: '#666' }}>价格 ¥</label>
                <input type="number" value={videoPrice} onChange={e => setVideoPrice(e.target.value)}
                  min="0" step="0.01" style={{ ...inputStyle, width: 120 }} />
              </div>
              <div style={formRowStyle}>
                <button onClick={() => videoInputRef.current?.click()} style={fileBtnStyle}>
                  📹 {videoFile ? videoFile.name : '选择视频（必选）'}
                </button>
                <input ref={videoInputRef} type="file" accept="video/*" hidden
                  onChange={e => setVideoFile(e.target.files[0])} />
              </div>
              <div style={formRowStyle}>
                <button onClick={() => thumbInputRef.current?.click()} style={fileBtnStyle}>
                  🖼️ {thumbFile ? thumbFile.name : '选择封面图（可选）'}
                </button>
                <input ref={thumbInputRef} type="file" accept="image/*" hidden
                  onChange={e => setThumbFile(e.target.files[0])} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                <button onClick={handleUploadVideo} disabled={uploading} style={submitBtnStyle}>
                  {uploading ? '上传中...' : '发布'}
                </button>
                <button onClick={() => setShowVideoForm(false)} style={cancelBtnStyle}>取消</button>
              </div>
            </div>
          )}

          {/* 视频列表 */}
          {videos.length === 0 ? (
            <div style={emptyStyle}>暂无教学视频</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {videos.map(v => {
                const isOwner = currentUserId === v.user_id;
                return (
                  <div key={v.id} style={cardStyle}>
                    {v.thumbnail_url ? (
                      <div style={{ ...thumbStyle, background: `url(${v.thumbnail_url}) center/cover` }} />
                    ) : (
                      <div style={{ ...thumbStyle, background: 'linear-gradient(135deg, #667eea, #764ba2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <span style={{ fontSize: 32 }}>🎬</span>
                      </div>
                    )}
                    <div style={{ padding: '10px 12px' }}>
                      <div style={{ fontSize: 13, fontWeight: 'bold', color: 'var(--text)', marginBottom: 4, lineHeight: 1.3 }}>
                        {v.title}
                      </div>
                      <div style={{ fontSize: 11, color: '#999', marginBottom: 6 }}>
                        作者 {v.user_id?.slice(0, 8)}...
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: 16, fontWeight: 'bold', color: '#e65100' }}>
                          ¥{v.price}
                        </span>
                        {isOwner ? (
                          <button onClick={() => handleDeleteVideo(v.id)} style={deleteBtnStyle}>删除</button>
                        ) : (
                          <button onClick={() => handleBuy('video', v)} style={buyBtnStyle}>购买</button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* ========== 预约 Tab ========== */}
      {subTab === 'appointment' && (
        <>
          {masterLevel && (
            <button onClick={() => setShowApptForm(!showApptForm)} style={publishBtnStyle}>
              ＋ 创建预约
            </button>
          )}

          {/* 预约表单 */}
          {showApptForm && (
            <div style={formCardStyle}>
              <div style={{ fontWeight: 'bold', marginBottom: 10, color: 'var(--text)' }}>创建指导预约</div>
              <input value={apptTitle} onChange={e => setApptTitle(e.target.value)} placeholder="预约标题（如：人物速写指导）" style={inputStyle} />
              <textarea value={apptDesc} onChange={e => setApptDesc(e.target.value)} placeholder="描述（选填）" style={{ ...inputStyle, height: 60, resize: 'vertical' }} />
              <div style={formRowStyle}>
                <label style={{ fontSize: 13, color: '#666' }}>价格 ¥</label>
                <input type="number" value={apptPrice} onChange={e => setApptPrice(e.target.value)}
                  min="0" step="0.01" style={{ ...inputStyle, width: 120 }} />
              </div>
              <div style={formRowStyle}>
                <label style={{ fontSize: 13, color: '#666' }}>时间</label>
                <input type="datetime-local" value={apptTime} onChange={e => setApptTime(e.target.value)}
                  style={{ ...inputStyle, flex: 1 }} />
              </div>
              <div style={formRowStyle}>
                <label style={{ fontSize: 13, color: '#666' }}>时长（分钟）</label>
                <input type="number" value={apptDuration} onChange={e => setApptDuration(e.target.value)}
                  min="5" max="180" style={{ ...inputStyle, width: 100 }} />
              </div>
              <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
                <button onClick={handleCreateAppointment} disabled={creating} style={submitBtnStyle}>
                  {creating ? '创建中...' : '创建'}
                </button>
                <button onClick={() => setShowApptForm(false)} style={cancelBtnStyle}>取消</button>
              </div>
            </div>
          )}

          {/* 预约列表 */}
          {appointments.length === 0 ? (
            <div style={emptyStyle}>暂无可用预约</div>
          ) : (
            appointments.map(a => {
              const isOwner = currentUserId === a.master_user_id;
              const scheduled = new Date(a.scheduled_time);
              return (
                <div key={a.id} style={{ ...cardStyle, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div style={{
                    width: 50, height: 50, borderRadius: 12, flexShrink: 0,
                    background: 'linear-gradient(135deg, #43e97b, #38f9d7)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 24,
                  }}>📅</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 'bold', color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {a.title}
                    </div>
                    <div style={{ fontSize: 12, color: '#999' }}>
                      🕒 {scheduled.toLocaleDateString()} {scheduled.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} | {a.duration_minutes}分钟
                    </div>
                    <div style={{ fontSize: 11, color: '#666' }}>
                      老师 {a.master_user_id?.slice(0, 8)}...
                    </div>
                  </div>
                  <div style={{ textAlign: 'right', flexShrink: 0 }}>
                    <div style={{ fontSize: 16, fontWeight: 'bold', color: '#e65100', marginBottom: 4 }}>¥{a.price}</div>
                    {isOwner ? (
                      <button onClick={() => handleDeleteAppointment(a.id)} style={deleteBtnStyle}>取消</button>
                    ) : (
                      <button onClick={() => handleBuy('appointment', a)} style={buyBtnStyle}>预约</button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </>
      )}

      {/* 非出山/大神提示 */}
      {!masterLevel && (
        <div style={{ textAlign: 'center', padding: 30, color: '#bbb', fontSize: 13, marginTop: 20 }}>
          🔒 能力均分达到 <strong>70</strong>（出山）或 <strong>85</strong>（大神）后，<br />
          即可发布教学视频和指导预约，赚取收入
        </div>
      )}
    </div>
  );
}

// ========== 样式 ==========
const tabStyle = (active) => ({
  flex: 1, padding: '10px 0', textAlign: 'center', fontSize: 14,
  background: active ? '#4a90d9' : '#e8e8e8',
  color: active ? 'white' : '#333', border: 'none', cursor: 'pointer',
});

const publishBtnStyle = {
  width: '100%', padding: '10px', marginBottom: 15,
  background: 'linear-gradient(135deg, #f0ad4e, #f7c466)',
  color: '#fff', border: 'none', borderRadius: 10,
  fontSize: 14, fontWeight: 'bold', cursor: 'pointer',
};

const formCardStyle = {
  background: 'var(--bg-card)', borderRadius: 12, padding: 15,
  marginBottom: 15, boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
};

const inputStyle = {
  width: '100%', padding: '10px', marginBottom: 10, borderRadius: 8,
  border: '1px solid var(--border)', fontSize: 14, boxSizing: 'border-box',
};

const formRowStyle = {
  display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10,
};

const fileBtnStyle = {
  padding: '8px 14px', borderRadius: 8, border: '1px dashed #ccc',
  background: 'var(--bg)', cursor: 'pointer', fontSize: 13, color: '#666',
  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%',
};

const submitBtnStyle = {
  flex: 1, padding: '10px', borderRadius: 8, fontSize: 14, fontWeight: 'bold',
  border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg, #4a90d9, #67b8f7)', color: '#fff',
};

const cancelBtnStyle = {
  flex: 1, padding: '10px', borderRadius: 8, fontSize: 14,
  border: 'none', cursor: 'pointer', background: '#e0e0e0', color: '#666',
};

const cardStyle = {
  background: 'var(--bg-card)', borderRadius: 12, overflow: 'hidden',
  boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
};

const thumbStyle = {
  height: 100, width: '100%',
};

const buyBtnStyle = {
  padding: '5px 14px', borderRadius: 14, fontSize: 12, fontWeight: 'bold',
  border: 'none', cursor: 'pointer', background: 'linear-gradient(135deg, #e65100, #ff6d00)', color: '#fff',
};

const deleteBtnStyle = {
  padding: '5px 14px', borderRadius: 14, fontSize: 12,
  border: 'none', cursor: 'pointer', background: '#eee', color: '#999',
};

const emptyStyle = {
  textAlign: 'center', padding: 40, color: '#bbb', fontSize: 14,
};

const appointmentCardStyle = {
  background: 'var(--bg-card)', borderRadius: 12, padding: 12, display: 'flex',
  alignItems: 'center', gap: 12, boxShadow: '0 2px 6px rgba(0,0,0,0.06)', marginBottom: 8,
};

export default MasterGuidance;
