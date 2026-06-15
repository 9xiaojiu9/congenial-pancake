import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';

const DIMENSIONS = ['透视', '结构', '比例', '光影', '色彩', '构成', '完成度'];
const LEVELS = ['basic', 'intermediate', 'advanced'];
const LEVEL_LABELS = { basic: '基础（≤50分）', intermediate: '进阶（51-70分）', advanced: '高阶（>70分）' };

function MaterialManager({ onClose }) {
  const [materials, setMaterials] = useState([]);
  const [filterDimension, setFilterDimension] = useState('');
  const [filterLevel, setFilterLevel] = useState('');
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    dimension: '',
    level: 'basic',
    title: '',
    description: '',
    tasksText: '',
    image_url: '',
  });
  const [message, setMessage] = useState('');
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadMaterials();
  }, [filterDimension, filterLevel]);

  const loadMaterials = async () => {
    let query = supabase.from('practice_materials').select('*');
    if (filterDimension) query = query.eq('dimension', filterDimension);
    if (filterLevel) query = query.eq('level', filterLevel);
    const { data } = await query.order('dimension').order('level');
    setMaterials(data || []);
  };

  // 处理文件上传
  const handleImageUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // 限制文件大小和类型（可选）
    if (file.size > 5 * 1024 * 1024) {
      setMessage('图片不能超过 5MB');
      return;
    }

    setUploading(true);
    setMessage('');

    try {
      // 生成唯一文件名，避免冲突
      const fileName = `${Date.now()}_${file.name}`;
      const { data, error } = await supabase.storage
        .from('practice-images')
        .upload(fileName, file);

      if (error) throw error;

      // 获取公开 URL
      const { data: publicUrlData } = supabase.storage
        .from('practice-images')
        .getPublicUrl(fileName);

      // 自动填入图片链接
      setForm({ ...form, image_url: publicUrlData.publicUrl });
      setMessage('图片上传成功！');
    } catch (err) {
      setMessage('图片上传失败: ' + err.message);
    } finally {
      setUploading(false);
      // 清空文件选择器，以便重新选择同一个文件
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    if (!form.dimension || !form.title.trim()) {
      setMessage('维度和标题不能为空');
      return;
    }

    const tasksArray = form.tasksText
      .split('\n')
      .map(line => line.trim())
      .filter(line => line.length > 0);

    if (tasksArray.length === 0) {
      setMessage('至少需要一项任务');
      return;
    }

    const payload = {
      dimension: form.dimension,
      level: form.level,
      title: form.title,
      description: form.description,
      tasks: tasksArray,
      image_url: form.image_url || null,
    };

    if (editing) {
      const { error } = await supabase.from('practice_materials').update(payload).eq('id', editing.id);
      if (error) setMessage('更新失败: ' + error.message);
      else {
        setMessage('更新成功');
        setEditing(null);
        resetForm();
        loadMaterials();
      }
    } else {
      const { error } = await supabase.from('practice_materials').insert(payload);
      if (error) setMessage('添加失败: ' + error.message);
      else {
        setMessage('添加成功');
        resetForm();
        loadMaterials();
      }
    }
  };

  const handleEdit = (material) => {
    setEditing(material);
    setForm({
      dimension: material.dimension,
      level: material.level,
      title: material.title,
      description: material.description || '',
      tasksText: (material.tasks || []).join('\n'),
      image_url: material.image_url || '',
    });
  };

  const handleDelete = async (id) => {
    if (!window.confirm('确定删除此资料吗？')) return;
    const { error } = await supabase.from('practice_materials').delete().eq('id', id);
    if (error) setMessage('删除失败: ' + error.message);
    else {
      setMessage('删除成功');
      loadMaterials();
    }
  };

  const resetForm = () => {
    setForm({ dimension: '', level: 'basic', title: '', description: '', tasksText: '', image_url: '' });
  };

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, width: '100%', height: '100%', backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000 }}>
      <div style={{ width: '90%', maxWidth: 500, maxHeight: '80%', backgroundColor: 'white', borderRadius: 8, padding: 20, overflowY: 'auto' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 15 }}>
          <h3 style={{ margin: 0 }}>练习资料管理</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>✖</button>
        </div>

        {message && <div style={{ padding: 8, marginBottom: 10, backgroundColor: message.includes('成功') ? '#e8f5e9' : '#ffebee', borderRadius: 4 }}>{message}</div>}

        {/* 筛选 */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 15 }}>
          <select value={filterDimension} onChange={e => setFilterDimension(e.target.value)} style={{ flex: 1, padding: 6, borderRadius: 4, border: '1px solid #ccc' }}>
            <option value="">全部维度</option>
            {DIMENSIONS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={filterLevel} onChange={e => setFilterLevel(e.target.value)} style={{ flex: 1, padding: 6, borderRadius: 4, border: '1px solid #ccc' }}>
            <option value="">全部等级</option>
            {LEVELS.map(l => <option key={l} value={l}>{LEVEL_LABELS[l]}</option>)}
          </select>
        </div>

        {/* 编辑表单 */}
        <div style={{ border: '1px solid #ddd', borderRadius: 8, padding: 12, marginBottom: 15 }}>
          <h4>{editing ? '编辑资料' : '新增资料'}</h4>
          <select value={form.dimension} onChange={e => setForm({ ...form, dimension: e.target.value })} style={{ width: '100%', padding: 6, marginBottom: 8, borderRadius: 4, border: '1px solid #ccc' }}>
            <option value="">选择维度</option>
            {DIMENSIONS.map(d => <option key={d} value={d}>{d}</option>)}
          </select>
          <select value={form.level} onChange={e => setForm({ ...form, level: e.target.value })} style={{ width: '100%', padding: 6, marginBottom: 8, borderRadius: 4, border: '1px solid #ccc' }}>
            {LEVELS.map(l => <option key={l} value={l}>{LEVEL_LABELS[l]}</option>)}
          </select>
          <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} placeholder="标题" style={{ width: '100%', padding: 6, marginBottom: 8, borderRadius: 4, border: '1px solid #ccc' }} />
          <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="描述" rows={3} style={{ width: '100%', padding: 6, marginBottom: 8, borderRadius: 4, border: '1px solid #ccc' }} />
          
          {/* 任务列表 */}
          <label style={{ fontSize: 13, color: '#666' }}>任务列表（每行一个任务）</label>
          <textarea value={form.tasksText} onChange={e => setForm({ ...form, tasksText: e.target.value })} placeholder={"任务1\n任务2\n任务3"} rows={5} style={{ width: '100%', padding: 6, marginBottom: 8, borderRadius: 4, border: '1px solid #ccc' }} />
          
          {/* 图片上传 & URL输入 */}
          <label style={{ fontSize: 13, color: '#666' }}>图片（可上传或粘贴链接）</label>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input
              value={form.image_url}
              onChange={e => setForm({ ...form, image_url: e.target.value })}
              placeholder="https://example.com/image.jpg"
              style={{ flex: 1, padding: 6, borderRadius: 4, border: '1px solid #ccc' }}
            />
            <label style={{
              padding: '6px 12px',
              background: '#4a90d9',
              color: 'white',
              borderRadius: 4,
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}>
              {uploading ? '上传中...' : '选择图片'}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
                disabled={uploading}
              />
            </label>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={handleSave} style={{ padding: '8px 16px', background: '#4a90d9', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>
              {editing ? '保存修改' : '添加'}
            </button>
            {editing && <button onClick={() => { setEditing(null); resetForm(); }} style={{ padding: '8px 16px', background: '#e0e0e0', border: 'none', borderRadius: 4, cursor: 'pointer' }}>取消编辑</button>}
          </div>
        </div>

        {/* 资料列表 */}
        <div>
          {materials.map(m => (
            <div key={m.id} style={{ border: '1px solid #eee', borderRadius: 6, padding: 10, marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <strong>{m.dimension} - {LEVEL_LABELS[m.level]}</strong>
                <span style={{ fontSize: 13 }}>{m.title}</span>
              </div>
              {m.image_url && (
                <img src={m.image_url} alt={m.title} style={{ width: '100%', maxHeight: 150, objectFit: 'cover', borderRadius: 4, marginTop: 8 }} />
              )}
              <p style={{ fontSize: 13, color: '#666', margin: '4px 0' }}>{m.description}</p>
              <ul style={{ fontSize: 13, margin: 0, paddingLeft: 20 }}>
                {m.tasks.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
              <div style={{ marginTop: 8, display: 'flex', gap: 6 }}>
                <button onClick={() => handleEdit(m)} style={{ padding: '4px 10px', fontSize: 13, background: '#5cb85c', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>编辑</button>
                <button onClick={() => handleDelete(m.id)} style={{ padding: '4px 10px', fontSize: 13, background: '#d9534f', color: 'white', border: 'none', borderRadius: 4, cursor: 'pointer' }}>删除</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default MaterialManager;