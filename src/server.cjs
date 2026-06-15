const express = require('express');
const cors = require('cors');

// 注意：这里用 Node 18+ 自带的 fetch
const app = express();
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.raw({ type: 'application/octet-stream', limit: '50mb' }));

// Hive AI 代理
app.post('/detect/hive', async (req, res) => {
  try {
    const response = await fetch('https://api.thehive.ai/api/v2/task/sync', {
      method: 'POST',
      headers: {
        'Authorization': `Token ${req.body.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(req.body.payload),
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Hugging Face 代理
app.post('/detect/hf', async (req, res) => {
  try {
    const { model, token, image } = req.body;
    // image 是 base64 字符串，转成 buffer
    const buffer = Buffer.from(image, 'base64');
    
    const response = await fetch(`https://api-inference.huggingface.co/models/${model}`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`,
        'Content-Type': 'application/octet-stream',
      },
      body: buffer,
    });
    const data = await response.json();
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(3001, () => {
  console.log('✅ AI检测代理服务器运行在 http://localhost:3001');
});
