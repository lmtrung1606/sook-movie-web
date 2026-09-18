import express from 'express';
// import { OpenAI } from 'openai';

const router = express.Router();

router.post('/chat', async (req, res) => {
  try {
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({ error: 'Tính năng AI đang bảo trì do chưa cấu hình API Key trên server.' });
    }

    /*
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
    const { messages } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: 'Messages array is required' });
    }

    // Prepare messages for OpenAI
    const systemPrompt = {
      role: 'system',
      content: 'You are an expert movie assistant for Sook Movie Web. Your job is to recommend movies, answer questions about movies, and be polite and enthusiastic. Keep your answers concise and engaging.',
    };

    const completion = await openai.chat.completions.create({
      model: 'gpt-3.5-turbo',
      messages: [systemPrompt, ...messages],
    });

    res.json({ response: completion.choices[0].message });
    */

    return res.status(503).json({ error: 'Tính năng AI tạm thời tắt (OpenAI chưa được bật).' });
  } catch (error: any) {
    console.error('OpenAI API Error:', error.message);
    res.status(500).json({ error: 'Failed to fetch AI response' });
  }
});

export default router;
