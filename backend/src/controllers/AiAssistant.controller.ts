import { Response } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ReportModel } from '../models/Report.model';

const chatSchema = z.object({
  message: z.string().min(1).max(2000),
  screen_context: z.string().max(120).optional(),
  extra_context: z.string().max(2000).optional(),
});

async function callGemini(systemPrompt: string, userPrompt: string): Promise<string> {
  if (!env.geminiApiKey) {
    return 'GEMINI_API_KEY não configurada no servidor. Configure a variável de ambiente para ativar respostas da IA.';
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    env.geminiModel
  )}:generateContent?key=${encodeURIComponent(env.geminiApiKey)}`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 700 },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Gemini API ${res.status}: ${errText.slice(0, 180)}`);
  }

  const json = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  return text?.trim() || 'Sem resposta da IA no momento.';
}

export class AiAssistantController {
  static async chat(req: AuthenticatedRequest, res: Response): Promise<void> {
    const parsed = chatSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Envie uma mensagem válida.' });
      return;
    }

    const screen = parsed.data.screen_context || 'geral';
    const systemPrompt = [
      'Você é a IA assistente da oficina e borracharia MG Motos.',
      'Responda em português brasileiro, de forma direta, prática e curta.',
      `Contexto atual da tela: ${screen}.`,
      parsed.data.extra_context ? `Dados extras da tela: ${parsed.data.extra_context}` : '',
    ]
      .filter(Boolean)
      .join(' ');

    try {
      const reply = await callGemini(systemPrompt, parsed.data.message);
      res.json({ reply, model: env.geminiModel, screen_context: screen });
    } catch (err) {
      res.status(502).json({
        code: 'GEMINI_ERROR',
        message: err instanceof Error ? err.message : 'Falha ao consultar Gemini.',
      });
    }
  }

  static async purchaseForecast(req: AuthenticatedRequest, res: Response): Promise<void> {
    const summary = await ReportModel.getSummary(req.params.unitId);
    const lowStock = summary.low_stock_items;

    if (lowStock.length === 0) {
      res.json({
        recommendations: [],
        reply: 'Nenhum item abaixo do estoque mínimo no momento.',
        model: env.geminiModel,
      });
      return;
    }

    const listText = lowStock
      .map(
        (p) =>
          `- ${p.name}: atual ${p.stock_quantity} / mínimo ${p.min_stock_quantity}`
      )
      .join('\n');

    const prompt = `Gere uma lista objetiva de compras recomendadas para reposição da oficina MG Motos com base nestes itens em alerta:\n${listText}`;

    try {
      const reply = await callGemini(
        'Você é especialista em compras de oficina mecânica de motos e borracharia. Seja conciso.',
        prompt
      );
      res.json({
        recommendations: lowStock.map((p) => ({
          product_id: p.id,
          name: p.name,
          current_stock: p.stock_quantity,
          min_stock: p.min_stock_quantity,
          suggested_qty: Math.max(1, p.min_stock_quantity * 2 - p.stock_quantity),
        })),
        reply,
        model: env.geminiModel,
      });
    } catch (err) {
      res.status(502).json({
        code: 'GEMINI_ERROR',
        message: err instanceof Error ? err.message : 'Falha ao gerar previsão.',
      });
    }
  }
}
