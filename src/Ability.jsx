import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';
import RadarChart from './RadarChart.jsx';
import Upload from './Upload.jsx';
import ReviewSquare from './ReviewSquare.jsx';

const DIMENSION_NAMES = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];
const ABILITY_FIELDS = ['ability_perspective', 'ability_structure', 'ability_proportion', 'ability_light', 'ability_color', 'ability_composition', 'ability_completeness'];

function Ability({ user }) {
  const [tab, setTab] = useState('radar');
  const [scores, setScores] = useState(null);
  const [weakest, setWeakest] = useState(null);
  const [strongest, setStrongest] = useState(null);
  const [loading, setLoading] = useState(true);
  const [settledCount, setSettledCount] = useState(0);
  const [message, setMessage] = useState('');

  const [myArtworks, setMyArtworks] = useState([]);
  const [loadingArtworks, setLoadingArtworks] = useState(false);

  useEffect(() => {
    if (user) loadAbility();
  }, [user]);

  useEffect(() => {
    if (tab === 'myworks' && user) loadMyArtworks();
  }, [tab, user]);

  const loadAbility = async () => {
    setLoading(true);
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select(`settled_count, base_set, ${ABILITY_FIELDS.join(',')}`)
        .eq('id', user.id)
        .single();

      if (!profile?.base_set || !profile?.settled_count || profile.settled_count === 0) {
        setScores(null);
        setLoading(false);
        return;
      }

      const avg = {};
      let hasData = false;
      DIMENSION_NAMES.forEach((d, i) => {
        const val = profile[ABILITY_FIELDS[i]];
        if (val !== null && val !== undefined) {
          avg[d] = Math.round(val * 10) / 10;
          hasData = true;
        } else {
          avg[d] = 0;
        }
      });

      if (!hasData) {
        setScores(null);
        setLoading(false);
        return;
      }

      setScores(avg);
      setSettledCount(profile.settled_count);

      let minD = DIMENSION_NAMES[0], maxD = DIMENSION_NAMES[0];
      DIMENSION_NAMES.forEach(d => {
        if (avg[d] < avg[minD]) minD = d;
        if (avg[d] > avg[maxD]) maxD = d;
      });
      setWeakest({ name: minD, score: avg[minD] });
      setStrongest({ name: maxD, score: avg[maxD] });
    } catch (err) {
      console.log('加载能力数据失败:', err);
      setMessage('加载失败，请稍后重试');
    }
    setLoading(false);
  };

  const loadMyArtworks = async () => {
    if (!user) return;
    setLoadingArtworks(true);
    const { data } = await supabase
      .from('artworks')
      .select('*')
      .eq('user_id', user.id)
      .order('upload_time', { ascending: false });
    setMyArtworks(data || []);
    setLoadingArtworks(false);
  };

  const deleteArtwork = async (artworkId) => {
    if (!window.confirm('确定删除这个作品吗？此操作不可撤销。')) return;
    setMessage('正在删除...');
    const { error } = await supabase.from('artworks').delete().eq('id', artworkId);
    if (error) { setMessage('❌ 删除失败: ' + error.message); setTimeout(() => setMessage(''), 3000); }
    else { setMessage('✅ 作品已彻底删除'); setTimeout(() => setMessage(''), 2000); loadMyArtworks(); }
  };

  const getEncouragement = (score) => {
    if (score < 30) return '还有很大提升空间，继续加油！';
    if (score < 50) return '基础不错，坚持练习会越来越好！';
    if (score < 60) return '已经掌握得不错了，尝试更高阶的挑战！';
    if (score < 70) return '准成熟画手！继续向成熟画手迈进！';
    if (score < 80) return '成熟画手！你已经具备专业水准！';
    return '出山！你已经是大神级别的画师！';
  };

  const getLevelLabel = (score) => {
    if (score < 60) return '成长中';
    if (score < 70) return '准成熟画手';
    if (score < 80) return '成熟画手';
    return '出山/大神';
  };

  const tabStyle = (t) => ({
    flex: 1, padding: '10px 0', textAlign: 'center',
    background: tab === t ? '#4a90d9' : '#e8e8e8',
    color: tab === t ? 'white' : '#333', border: 'none',
    fontSize: 13, cursor: 'pointer', borderRadius: 0,
  });

  return (
    <div style={{ padding: '0 10px' }}>
      <h3>能力</h3>

      {settledCount > 0 && scores && (
        <div style={{ textAlign: 'center', fontSize: 12, color: '#999', marginBottom: 8 }}>
          已结算 {settledCount} 张作品 · {
            getLevelLabel(Math.min(...DIMENSION_NAMES.map(d => scores[d] || 0)))
          }
        </div>
      )}

      <div style={{ display: 'flex', marginBottom: 15, borderRadius: 8, overflow: 'hidden' }}>
        <button style={tabStyle('radar')} onClick={() => setTab('radar')}>📊 能力图</button>
        <button style={tabStyle('upload')} onClick={() => setTab('upload')}>📤 上传</button>
        <button style={tabStyle('myworks')} onClick={() => setTab('myworks')}>🖼️ 我的作品</button>
        <button style={tabStyle('review')} onClick={() => setTab('review')}>⭐ 评分</button>
      </div>

      {message && (
        <div style={{ padding: 8, marginBottom: 10, borderRadius: 4, fontSize: 13,
          background: message.includes('✅') ? '#e8f5e9' : message.includes('❌') ? '#ffebee' : '#fff3e0',
          color: message.includes('✅') ? '#2e7d32' : message.includes('❌') ? '#c62828' : '#e65100' }}>
          {message}
        </div>
      )}

      {tab === 'radar' && (
        <div>
          {loading ? (
            <p style={{ textAlign: 'center', color: '#999', padding: 30 }}>加载中...</p>
          ) : scores ? (
            <>
              <RadarChart scores={scores} />

              <div style={{ marginTop: 15, padding: 15, background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                <p style={{ fontWeight: 'bold', marginBottom: 10 }}>七维能力分析</p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {DIMENSION_NAMES.map(d => (
                    <span key={d} style={{
                      padding: '6px 12px', borderRadius: 16, fontSize: 13,
                      background: d === weakest?.name ? '#ffebee' : '#f0f8ff',
                      color: d === weakest?.name ? '#d9534f' : '#333',
                      fontWeight: d === weakest?.name || d === strongest?.name ? 'bold' : 'normal',
                      border: d === strongest?.name ? '2px solid #5cb85c' : 'none',
                    }}>
                      {d}: {scores[d]}
                      {d === strongest?.name && ' 💪'}
                      {d === weakest?.name && ' ⚠️'}
                    </span>
                  ))}
                </div>
              </div>

              {weakest && (
                <div style={{ marginTop: 10, padding: 15, background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                  <p style={{ fontSize: 14, color: '#666' }}>
                    当前最需要加强的是 <strong style={{ color: '#d9534f' }}>{weakest.name}</strong>（{weakest.score}分）
                  </p>
                  <p style={{ fontSize: 13, color: '#999', marginTop: 5 }}>{getEncouragement(weakest.score)}</p>
                  <p style={{ fontSize: 13, color: '#4a90d9', marginTop: 8 }}>
                    建议：前往「练习」页面，选择针对性训练来提升 {weakest.name} 能力。
                  </p>
                </div>
              )}

              {strongest && (
                <div style={{ marginTop: 10, padding: 15, background: '#fff', borderRadius: 12, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
                  <p style={{ fontSize: 14, color: '#666' }}>
                    你的最强项是 <strong style={{ color: '#5cb85c' }}>{strongest.name}</strong>（{strongest.score}分）💪
                  </p>
                  <p style={{ fontSize: 13, color: '#999', marginTop: 5 }}>
                    你的 {strongest.name} 能力很突出，可以去帮助其他画友！
                  </p>
                </div>
              )}
            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
              <p style={{ fontSize: 16 }}>暂无能力数据</p>
              <p style={{ fontSize: 13, marginTop: 8 }}>上传作品并获取他人评分后，这里将展示你的七维能力雷达图</p>
              <button onClick={() => setTab('upload')}
                style={{ marginTop: 15, padding: '10px 20px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                去上传作品
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'upload' && <Upload onSuccess={() => setTab('review')} />}

      {tab === 'myworks' && (
        <div>
          <h4 style={{ marginBottom: 10 }}>我的作品</h4>
          {loadingArtworks ? (
            <p style={{ textAlign: 'center', color: '#999', padding: 30 }}>加载中...</p>
          ) : myArtworks.length === 0 ? (
            <div style={{ textAlign: 'center', padding: 40, color: '#999' }}>
              <p>还没有上传过作品</p>
              <button onClick={() => setTab('upload')}
                style={{ marginTop: 10, padding: '10px 20px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 8, cursor: 'pointer' }}>
                去上传
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
              {myArtworks.map(aw => (
                <div key={aw.id} style={{ borderRadius: 10, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.08)', background: '#fff', position: 'relative' }}>
                  <img src={aw.thumb_url || `data:image/jpeg;base64,${aw.thumb_base64 || aw.image_base64}`} alt="我的作品"
                    style={{ width: '100%', height: 140, objectFit: 'cover', display: 'block' }} loading="lazy" />
                  {aw.ai_status === 'confirmed' && (
                    <span style={{ position: 'absolute', top: 4, right: 4, background: '#c62828', color: 'white', padding: '2px 6px', borderRadius: 4, fontSize: 10, fontWeight: 'bold' }}>⛔ AI</span>
                  )}
                  <div style={{ padding: '6px 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: 11, color: '#4a90d9' }}>
                        {aw.status === 'settled' ? '✅ 已结算' : aw.status === 'review' ? '🚨 审查中' : '⏳ 待评分'}
                      </span>
                      <div style={{ fontSize: 10, color: '#999', marginTop: 1 }}>
                        {new Date(aw.upload_time).toLocaleDateString()}
                      </div>
                    </div>
                    <button onClick={() => deleteArtwork(aw.id)} style={{ padding: '4px 8px', background: '#d9534f', color: 'white', border: 'none', borderRadius: 4, fontSize: 12, cursor: 'pointer' }}>删除</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'review' && <ReviewSquare />}
    </div>
  );
}

export default Ability;
