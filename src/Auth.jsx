import React, { useState, useEffect } from 'react';
import { supabase } from './supabaseClient.js';

function Auth({ onLogin }) {
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [generatedCode, setGeneratedCode] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [mode, setMode] = useState('login');

  // 生成随机验证码
  const generateCode = () => {
    return Math.floor(100000 + Math.random() * 900000).toString();
  };

  // 发送验证码
  const sendCode = async () => {
    if (!phone.trim() || phone.trim().length < 11) {
      setMessage('请输入完整的11位手机号');
      return;
    }

    setLoading(true);
    setMessage('');

    if (mode === 'register') {
      const { data: existing } = await supabase
        .from('profiles')
        .select('phone')
        .eq('phone', phone.trim())
        .maybeSingle();
      if (existing) {
        setMessage('❌ 该手机号已注册，请直接登录');
        setLoading(false);
        return;
      }
    }

    const code = generateCode();
    setGeneratedCode(code);
    console.log('📱 验证码:', code);
    setMessage(`✅ 验证码已发送（测试环境验证码: ${code}）`);

    setStep('code');
    setCountdown(60);
    const timer = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) { clearInterval(timer); return 0; }
        return prev - 1;
      });
    }, 1000);

    setLoading(false);
  };

  // 验证验证码
  const verifyCode = () => {
    if (!code.trim() || code.length < 6) {
      setMessage('请输入6位验证码');
      return;
    }

    if (code.trim() !== generatedCode) {
      setMessage('❌ 验证码错误，请重试');
      return;
    }

    setMessage('');

    if (mode === 'register') {
      setStep('setPassword');
    } else if (mode === 'forgot') {
      setStep('resetPassword');
    }
  };

  // 注册 - 设置密码
  const handleSetPassword = async () => {
    if (!password || password.length < 6) {
      setMessage('密码至少6位');
      return;
    }
    if (password !== confirmPassword) {
      setMessage('两次密码输入不一致');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const email = phone.trim() + '@phone.self';
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: email,
        password: password,
        options: {
          data: {
            phone: phone.trim(),
          }
        }
      });
      if (authError) throw authError;

      if (authData?.user) {
        await supabase.from('profiles').upsert({
          id: authData.user.id,
          phone: phone.trim(),
          domain: '绘画',
          nickname: '画师' + phone.slice(-4),
          updated_at: new Date().toISOString(),
        });
      }

      setMessage('✅ 注册成功！请用手机号和密码登录');
      setTimeout(() => {
        setMode('login');
        setStep('phone');
        setPassword('');
        setConfirmPassword('');
        setCode('');
        setMessage('');
      }, 1500);
    } catch (err) {
      setMessage('❌ 注册失败: ' + err.message);
    }
    setLoading(false);
  };

  // 登录
  const handleLogin = async () => {
    if (!phone.trim() || !password.trim()) {
      setMessage('请填写手机号和密码');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const email = phone.trim() + '@phone.self';
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email,
        password: password,
      });
      if (error) {
        if (error.message.includes('Invalid login credentials')) {
          setMessage('❌ 手机号或密码错误');
        } else {
          setMessage('❌ ' + error.message);
        }
        setLoading(false);
        return;
      }
      if (data?.user) {
        onLogin();
      }
    } catch (err) {
      setMessage('❌ ' + err.message);
    }
    setLoading(false);
  };

  // 重置密码
  const handleResetPassword = async () => {
    if (!password || password.length < 6) {
      setMessage('密码至少6位');
      return;
    }
    if (password !== confirmPassword) {
      setMessage('两次密码输入不一致');
      return;
    }

    setLoading(true);
    setMessage('');

    try {
      const email = phone.trim() + '@phone.self';
      const { data: userData } = await supabase.auth.getUser();
      
      const { error: loginError } = await supabase.auth.signInWithPassword({
        email: email,
        password: generatedCode,
      });
      
      if (loginError) {
        const { error } = await supabase.auth.updateUser({
          password: password,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.updateUser({
          password: password,
        });
        if (error) throw error;
      }

      setMessage('✅ 密码重置成功！请用新密码登录');
      setTimeout(() => {
        setMode('login');
        setStep('phone');
        setPassword('');
        setConfirmPassword('');
        setCode('');
        setMessage('');
      }, 1500);
    } catch (err) {
      setMessage('❌ 重置失败: ' + err.message);
    }
    setLoading(false);
  };

  // ✨ 回车键判断（兼容小键盘）
  const isEnterKey = (e) => e.key === 'Enter' || e.key === 'NumpadEnter';

  const renderContent = () => {
    if (mode === 'login') {
      return (
        <>
          <div style={{ marginBottom: 12 }}>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="手机号"
              maxLength={11}
              onKeyDown={e => isEnterKey(e) && handleLogin()}
              style={inputStyle}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="密码"
              onKeyDown={e => isEnterKey(e) && handleLogin()}
              style={inputStyle}
            />
          </div>
          <button onClick={handleLogin} disabled={loading} style={btnStyle(loading ? '#ccc' : '#4a90d9')}>
            {loading ? '⏳ 登录中...' : '📱 登录'}
          </button>
          <div style={{ marginTop: 8, textAlign: 'right' }}>
            <span onClick={() => { setMode('forgot'); setStep('phone'); setMessage(''); }} style={{ color: '#4a90d9', cursor: 'pointer', fontSize: 13 }}>
              忘记密码？
            </span>
          </div>
        </>
      );
    }

    if (mode === 'register' && step === 'phone') {
      return (
        <>
          <div style={{ marginBottom: 12 }}>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="手机号"
              maxLength={11}
              onKeyDown={e => isEnterKey(e) && sendCode()}
              style={inputStyle}
            />
          </div>
          <button onClick={sendCode} disabled={loading} style={btnStyle(loading ? '#ccc' : '#4a90d9')}>
            {loading ? '⏳ 发送中...' : '📱 获取验证码'}
          </button>
        </>
      );
    }

    if (mode === 'register' && step === 'code') {
      return (
        <>
          <div style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>
            验证码已发送至 <strong>{phone}</strong>
            <span onClick={() => setStep('phone')} style={{ color: '#4a90d9', cursor: 'pointer', marginLeft: 8 }}>修改</span>
          </div>
          <div style={{ marginBottom: 12 }}>
            <input
              type="text"
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="输入验证码"
              maxLength={6}
              onKeyDown={e => isEnterKey(e) && verifyCode()}
              style={{ ...inputStyle, textAlign: 'center', letterSpacing: 8 }}
            />
          </div>
          <button onClick={verifyCode} disabled={code.length < 6} style={btnStyle(code.length < 6 ? '#ccc' : '#4a90d9')}>
            验证
          </button>
          {countdown > 0 ? (
            <p style={{ fontSize: 12, color: '#999', marginTop: 8 }}>{countdown}秒后重新发送</p>
          ) : (
            <p onClick={sendCode} style={{ fontSize: 12, color: '#4a90d9', cursor: 'pointer', marginTop: 8 }}>重新发送验证码</p>
          )}
        </>
      );
    }

    if (mode === 'register' && step === 'setPassword') {
      return (
        <>
          <p style={{ fontSize: 14, color: '#666', marginBottom: 15 }}>设置登录密码</p>
          <div style={{ marginBottom: 12 }}>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="设置密码（至少6位）"
              style={inputStyle}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="确认密码"
              onKeyDown={e => isEnterKey(e) && handleSetPassword()}
              style={inputStyle}
            />
          </div>
          <button onClick={handleSetPassword} disabled={loading} style={btnStyle(loading ? '#ccc' : '#5cb85c')}>
            {loading ? '⏳ 注册中...' : '✅ 完成注册'}
          </button>
        </>
      );
    }

    if (mode === 'forgot' && step === 'phone') {
      return (
        <>
          <p style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>输入注册时使用的手机号</p>
          <div style={{ marginBottom: 12 }}>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
              placeholder="手机号"
              maxLength={11}
              onKeyDown={e => isEnterKey(e) && sendCode()}
              style={inputStyle}
            />
          </div>
          <button onClick={sendCode} disabled={loading} style={btnStyle(loading ? '#ccc' : '#e67e22')}>
            {loading ? '⏳ 发送中...' : '📱 发送重置验证码'}
          </button>
        </>
      );
    }

    if (mode === 'forgot' && step === 'code') {
      return (
        <>
          <p style={{ fontSize: 14, color: '#666', marginBottom: 10 }}>输入验证码</p>
          <div style={{ marginBottom: 12 }}>
            <input
              type="text"
              value={code}
              onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="输入验证码"
              maxLength={6}
              onKeyDown={e => isEnterKey(e) && verifyCode()}
              style={{ ...inputStyle, textAlign: 'center', letterSpacing: 8 }}
            />
          </div>
          <button onClick={verifyCode} disabled={code.length < 6} style={btnStyle(code.length < 6 ? '#ccc' : '#e67e22')}>
            验证
          </button>
          {countdown > 0 ? (
            <p style={{ fontSize: 12, color: '#999', marginTop: 8 }}>{countdown}秒后重新发送</p>
          ) : (
            <p onClick={sendCode} style={{ fontSize: 12, color: '#4a90d9', cursor: 'pointer', marginTop: 8 }}>重新发送验证码</p>
          )}
        </>
      );
    }

    if (mode === 'forgot' && step === 'resetPassword') {
      return (
        <>
          <p style={{ fontSize: 14, color: '#666', marginBottom: 15 }}>设置新密码</p>
          <div style={{ marginBottom: 12 }}>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="新密码（至少6位）"
              style={inputStyle}
            />
          </div>
          <div style={{ marginBottom: 12 }}>
            <input
              type="password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              placeholder="确认新密码"
              onKeyDown={e => isEnterKey(e) && handleResetPassword()}
              style={inputStyle}
            />
          </div>
          <button onClick={handleResetPassword} disabled={loading} style={btnStyle(loading ? '#ccc' : '#e67e22')}>
            {loading ? '⏳ 重置中...' : '✅ 重置密码'}
          </button>
        </>
      );
    }
  };

  return (
    <div style={{ maxWidth: 350, margin: '40px auto', textAlign: 'center', fontFamily: 'sans-serif' }}>
      <h3>🪐 半度星球</h3>
      
      <div style={{ display: 'flex', marginBottom: 20, borderRadius: 8, overflow: 'hidden' }}>
        {[
          { key: 'login', label: '登录' },
          { key: 'register', label: '注册' },
        ].map(m => (
          <button
            key={m.key}
            onClick={() => { setMode(m.key); setStep('phone'); setMessage(''); setPassword(''); setConfirmPassword(''); setCode(''); }}
            style={{
              flex: 1, padding: '10px 0',
              background: mode === m.key ? '#4a90d9' : '#f0f0f0',
              color: mode === m.key ? 'white' : '#333',
              border: 'none', fontSize: 15, fontWeight: 'bold', cursor: 'pointer',
            }}
          >
            {m.label}
          </button>
        ))}
      </div>

      {renderContent()}

      <div style={{ marginTop: 20, padding: '12px 0', borderTop: '1px solid #f0f0f0' }}>
        <button
          onClick={() => alert('微信登录即将开放，敬请期待！')}
          style={{
            width: '100%', padding: 12, background: '#07c160',
            color: 'white', border: 'none', borderRadius: 8, fontSize: 16,
            cursor: 'pointer'
          }}
        >
          💚 微信登录（即将开放）
        </button>
      </div>

      {message && (
        <div style={{
          color: message.includes('✅') ? '#2e7d32' : '#e65100',
          marginTop: 10, fontSize: 13,
          background: message.includes('✅') ? '#e8f5e9' : '#fff3e0',
          padding: 8, borderRadius: 6
        }}>
          {message}
        </div>
      )}

      <div style={{ marginTop: 10, fontSize: 11, color: '#ccc' }}>
        登录即表示同意《用户协议》和《隐私政策》
      </div>
    </div>
  );
}

const inputStyle = {
  width: '100%', padding: 12, borderRadius: 8, border: '1px solid #ddd',
  fontSize: 15, outline: 'none', boxSizing: 'border-box',
};

const btnStyle = (bg) => ({
  width: '100%', padding: 12, background: bg,
  color: 'white', border: 'none', borderRadius: 8, fontSize: 16,
  cursor: 'pointer', marginBottom: 10,
});

export default Auth;
