import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_FOCUS_AREAS = new Set([
  'samlet',
  'dagsoverblik',
  'maanedsoverblik',
  'konverteringer',
  'kanaler_afvisninger',
]);

const FOCUS_AREA_LABELS: Record<string, string> = {
  samlet: 'Samlet drift (alle nøgletal)',
  dagsoverblik: 'Dagsoverblik, opkald og ringerunde',
  maanedsoverblik: 'Månedsmål, ydelser og kapacitetsbelægning',
  konverteringer: 'Patientrejse, konverteringsrater og responstider',
  kanaler_afvisninger: 'Kanaleffekt, telefoni og afvisningsårsager',
};

interface GenerateReportRequestBody {
  focusArea?: unknown;
  scopeLabel?: unknown;
  customInstruction?: unknown;
  metricsSummary?: unknown;
}

interface GeneratedPointRaw {
  title: string;
  category:
    | 'Responstid'
    | 'Ringerunde'
    | 'Målopfyldelse'
    | 'Kapacitet'
    | 'Afvisningsårsager'
    | 'Kanaler'
    | 'Telefoni';
  priority: 'Høj' | 'Middel' | 'Lav';
  observation: string;
  recommendation: string;
  expectedImpact: string;
}

interface GeneratedReportPayload {
  title: string;
  executiveSummary: string;
  points: GeneratedPointRaw[];
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: apiKey.trim(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateWithRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') ||
        msg.includes('500') ||
        msg.includes('UNAVAILABLE') ||
        msg.includes('DEADLINE_EXCEEDED');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      const delayMs = 600 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function mapGeminiErrorToHttp(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API-nøglen blev afvist eller mangler rettigheder. Kontrollér API-nøglen i Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Kvoten for Gemini API er midlertidigt opbrugt. Prøv igen om lidt eller kontrollér din API-nøgle i Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 502,
      message: 'Den valgte Gemini-model er ikke tilgængelig i øjeblikket.',
    };
  }
  return {
    status: 502,
    message: 'Kunne ikke udtrække GAI-rapport fra Gemini i øjeblikket. Prøv venligst igen.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/gai/improvement-report', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as GenerateReportRequestBody;

    const focusArea =
      typeof body.focusArea === 'string' && ALLOWED_FOCUS_AREAS.has(body.focusArea)
        ? body.focusArea
        : null;
    if (!focusArea) {
      res.status(400).json({ error: 'Ugyldigt fokusområde angivet.' });
      return;
    }

    const scopeLabel =
      typeof body.scopeLabel === 'string' && body.scopeLabel.trim().length > 0
        ? body.scopeLabel.trim().slice(0, 200)
        : 'Alle afdelinger, ydelser, kanaler og medarbejdere';

    const customInstruction =
      typeof body.customInstruction === 'string'
        ? body.customInstruction.trim().slice(0, 400)
        : '';

    if (
      !body.metricsSummary ||
      typeof body.metricsSummary !== 'object' ||
      Array.isArray(body.metricsSummary)
    ) {
      res.status(400).json({ error: 'Manglende nøgletalsgrundlag til GAI-analyse.' });
      return;
    }

    const metricsJson = JSON.stringify(body.metricsSummary);
    if (metricsJson.length > 24000) {
      res.status(400).json({ error: 'Datagrundlaget overstiger den tilladte størrelse.' });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(500).json({
        error:
          'GEMINI_API_KEY er ikke konfigureret på serveren. Tilføj nøglen under Settings > Secrets.',
      });
      return;
    }

    const focusLabel = FOCUS_AREA_LABELS[focusArea] ?? focusArea;
    const prompt = [
      `Udarbejd en konkret dansk rapport med forbedringspunkter for OLCEA-klinikdriften.`,
      `Fokusområde: ${focusLabel}`,
      `Aktiv filterafgrænsning: ${scopeLabel}`,
      customInstruction
        ? `Supplerende instruks fra brugeren: ${customInstruction}`
        : 'Ingen supplerende brugerinstruks.',
      ``,
      `Regler:`,
      `- Brug KUN de faktiske tal i datagrundlaget nedenfor (fiktive demotal); opfind aldrig tal eller afdelinger.`,
      `- Lever 3 til 5 skarpe, handlingsorienterede forbedringspunkter sorteret efter vigtighed.`,
      `- Hvert punkt skal citere konkrete tal fra datagrundlaget i observationen og give en realistisk handling for bookingteamet eller klinikledelsen.`,
      `- Hold sproget præcist, professionelt og på dansk.`,
      ``,
      `Datagrundlag (JSON):`,
      metricsJson,
    ].join('\n');

    try {
      const response = await generateWithRetry(() =>
        ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'Du er driftsanalytiker for en dansk øjenklinikgruppe (OLCEA). Du analyserer lead-håndtering, ringerunde, målopfyldelse, responstider, kanaleffekt, telefoni, kapacitetsbelægning og afvisningsårsager. Svar udelukkende med valid JSON efter det angivne skema på præcist dansk.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: 'Kort, præcis dansk rapporttitel på maks 70 tegn.',
                },
                executiveSummary: {
                  type: Type.STRING,
                  description:
                    'Kort ledelsesresumé på 2–3 sætninger med de vigtigste fund og tal.',
                },
                points: {
                  type: Type.ARRAY,
                  description: 'Liste med 3 til 5 prioriterede forbedringspunkter.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: {
                        type: Type.STRING,
                        description: 'Kort handlingsorienteret overskrift på dansk.',
                      },
                      category: {
                        type: Type.STRING,
                        description:
                          'En af: Responstid, Ringerunde, Målopfyldelse, Kapacitet, Afvisningsårsager, Kanaler, Telefoni.',
                      },
                      priority: {
                        type: Type.STRING,
                        description: 'En af: Høj, Middel, Lav.',
                      },
                      observation: {
                        type: Type.STRING,
                        description:
                          'Konkret observation med eksakte tal fra datagrundlaget.',
                      },
                      recommendation: {
                        type: Type.STRING,
                        description:
                          'Konkret anbefalet handling for medarbejdere eller ledelse.',
                      },
                      expectedImpact: {
                        type: Type.STRING,
                        description:
                          'Forventet effekt på kontakt- eller bookingrate / kapacitet.',
                      },
                    },
                    required: [
                      'title',
                      'category',
                      'priority',
                      'observation',
                      'recommendation',
                      'expectedImpact',
                    ],
                  },
                },
              },
              required: ['title', 'executiveSummary', 'points'],
            },
          },
        }),
      );

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({
          error: 'Gemini returnerede et tomt svar. Prøv venligst igen.',
        });
        return;
      }

      const parsed = JSON.parse(rawText) as GeneratedReportPayload;
      if (
        !parsed ||
        typeof parsed.title !== 'string' ||
        typeof parsed.executiveSummary !== 'string' ||
        !Array.isArray(parsed.points) ||
        parsed.points.length === 0
      ) {
        res.status(502).json({
          error: 'GAI-svaret havde et uventet format. Prøv venligst igen.',
        });
        return;
      }

      res.json({
        title: parsed.title,
        executiveSummary: parsed.executiveSummary,
        points: parsed.points.slice(0, 6),
      });
    } catch (err) {
      const mapped = mapGeminiErrorToHttp(err);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build directory not found.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`OLCEA Dashboard server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
