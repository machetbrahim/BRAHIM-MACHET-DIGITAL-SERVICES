import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import multer from 'multer';
import JSZip from 'jszip';
import { z } from 'zod';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const BASE_STORAGE_DIR = path.resolve(process.cwd(), 'private_storage');
const TOKEN_SECRET = process.env.DOWNLOAD_TOKEN_SECRET || crypto.randomBytes(32).toString('hex');

fs.mkdirSync(BASE_STORAGE_DIR, { recursive: true });

// Shared Gemini client (server-side only)
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Strict safe ID validator to prevent path traversal
const safeIdRegex = /^[a-zA-Z0-9_\-]+$/;
function assertSafeId(value: string): string {
  if (!value || !safeIdRegex.test(value) || value.length > 128) {
    throw new Error('Invalid identifier format');
  }
  return value;
}

function safeOrderFolder(orderId: string, subFolder: string): string {
  const cleanOrder = assertSafeId(orderId);
  const allowedFolders = ['CLIENT_REFERENCES', 'PRODUCTION', 'QUALITY_CONTROL', 'PREVIEW', 'FINAL_DELIVERABLES', 'DELIVERY_RECORDS', 'RECEIPTS'];
  if (!allowedFolders.includes(subFolder)) {
    throw new Error('Invalid folder category');
  }
  const target = path.resolve(BASE_STORAGE_DIR, cleanOrder, subFolder);
  if (!target.startsWith(BASE_STORAGE_DIR + path.sep)) {
    throw new Error('Invalid storage path');
  }
  fs.mkdirSync(target, { recursive: true });
  return target;
}

function sanitizeFileName(raw: string): string {
  const base = path.basename(raw || 'file');
  return base.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 180) || 'file';
}

// Signed expiring token helpers (HMAC-SHA256)
function createSignedToken(payload: { orderId: string; folder: string; fileName: string; displayName?: string; exp: number }): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySignedToken(token: string): { orderId: string; folder: string; fileName: string; displayName?: string; exp: number } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expected = crypto.createHmac('sha256', TOKEN_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const data = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!data || typeof data.exp !== 'number' || Date.now() > data.exp) return null;
    return data;
  } catch {
    return null;
  }
}

// Multer configuration with strict allowlist & size limit
const ALLOWED_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/zip',
  'application/x-zip-compressed',
  'application/x-rar-compressed',
  'application/vnd.rar',
  'application/x-7z-compressed',
  'text/plain',
  'text/csv',
  'text/html',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'video/mp4',
  'video/webm',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error(`Unsupported file type: ${file.mimetype}`));
    }
  },
});

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));

// Simple per-IP rate limiter for AI endpoints (prevents abuse)
const aiCallLog = new Map<string, number[]>();
function checkRateLimit(ip: string, maxPerMinute = 20): boolean {
  const now = Date.now();
  const windowStart = now - 60_000;
  const recent = (aiCallLog.get(ip) || []).filter((t) => t > windowStart);
  if (recent.length >= maxPerMinute) return false;
  recent.push(now);
  aiCallLog.set(ip, recent);
  return true;
}

// Helper for extracting real status of configured integrations (never fake connected!)
app.get('/api/integrations/status', (_req: Request, res: Response) => {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const hasEmail = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const hasDrive = Boolean(process.env.GOOGLE_DRIVE_FOLDER_ID && process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
  const hasPaypal = Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);

  res.json({
    gemini: {
      configured: hasGemini,
      label: 'Gemini AI Engine',
      detail: hasGemini
        ? 'Connected via server-side environment secret.'
        : 'Missing GEMINI_API_KEY in Settings > Secrets.',
    },
    email: {
      configured: hasEmail,
      label: 'Transactional Email (Resend)',
      detail: hasEmail
        ? `Configured sender: ${process.env.EMAIL_FROM}`
        : 'RESEND_API_KEY and EMAIL_FROM are not configured. Emails will be logged as UNCONFIGURED.',
    },
    googleDrive: {
      configured: hasDrive,
      label: 'Google Drive Private Folders',
      detail: hasDrive
        ? 'Google Drive service account configured.'
        : 'GOOGLE_DRIVE_FOLDER_ID and GOOGLE_SERVICE_ACCOUNT_JSON not configured. Private server order folders are used locally.',
    },
    paypal: {
      configured: hasPaypal,
      label: 'PayPal API & Webhooks',
      detail: hasPaypal
        ? `Configured (${process.env.PAYPAL_MODE || 'sandbox'} mode).`
        : 'PAYPAL_CLIENT_ID / PAYPAL_CLIENT_SECRET not configured. Manual verification workflow is active.',
    },
  });
});

// --- File Upload into Private Order Folder ---
app.post('/api/files/upload', (req: Request, res: Response) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed' });
    }
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'No file uploaded' });
      const orderId = String(req.body.orderId || '');
      const folder = String(req.body.folder || 'CLIENT_REFERENCES');
      const targetDir = safeOrderFolder(orderId, folder);
      const uniqueName = `${Date.now()}-${sanitizeFileName(file.originalname)}`;
      const fullPath = path.resolve(targetDir, uniqueName);
      if (!fullPath.startsWith(BASE_STORAGE_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid destination path' });
      }
      fs.writeFileSync(fullPath, file.buffer);
      const storageRef = `${orderId}/${folder}/${uniqueName}`;
      return res.json({
        storageRef,
        fileName: file.originalname,
        savedName: uniqueName,
        mimeType: file.mimetype,
        size: file.size,
        uploadedAt: new Date().toISOString(),
        driveFolderPath: `BRAHIM_MACHET_DIGITAL_SERVICES/ORDERS/${orderId}/${folder}/`,
      });
    } catch (e) {
      return res.status(400).json({ error: e instanceof Error ? e.message : 'Upload rejected' });
    }
  });
});

// Verify which private files currently exist on server storage (no directory listing leaked)
const checkSchema = z.object({
  orderId: z.string().regex(safeIdRegex).max(128),
  folder: z.enum(['CLIENT_REFERENCES', 'PRODUCTION', 'QUALITY_CONTROL', 'PREVIEW', 'FINAL_DELIVERABLES', 'DELIVERY_RECORDS', 'RECEIPTS']),
  fileNames: z.array(z.string().min(1).max(240)).max(50),
});

app.post('/api/files/check', (req: Request, res: Response) => {
  const parsed = checkSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid file check parameters' });
  }
  const { orderId, folder, fileNames } = parsed.data;
  const exists: Record<string, boolean> = {};
  for (const rawName of fileNames) {
    const cleanName = path.basename(rawName);
    const fullPath = path.resolve(BASE_STORAGE_DIR, orderId, folder, cleanName);
    exists[cleanName] = fullPath.startsWith(BASE_STORAGE_DIR + path.sep) && fs.existsSync(fullPath);
  }
  return res.json({ exists });
});

// Generate a short-lived signed download link (no public Drive links!)
const linkSchema = z.object({
  orderId: z.string().regex(safeIdRegex).max(128),
  folder: z.enum(['CLIENT_REFERENCES', 'PRODUCTION', 'QUALITY_CONTROL', 'PREVIEW', 'FINAL_DELIVERABLES', 'DELIVERY_RECORDS', 'RECEIPTS']),
  fileName: z.string().min(1).max(240),
  displayName: z.string().min(1).max(240).optional(),
  ttlMinutes: z.number().min(1).max(10080).optional(),
});

app.post('/api/files/sign-download', (req: Request, res: Response) => {
  const parsed = linkSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid download link parameters' });
  }
  const { orderId, folder, fileName, displayName, ttlMinutes = 60 } = parsed.data;
  const cleanName = path.basename(fileName);
  const fullPath = path.resolve(BASE_STORAGE_DIR, orderId, folder, cleanName);
  if (!fullPath.startsWith(BASE_STORAGE_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return res.status(404).json({ error: 'Requested file not found in private order storage', code: 'FILE_MISSING' });
  }
  const safeDisplay = displayName ? path.basename(displayName).replace(/[\r\n"]/g, '_').slice(0, 180) : cleanName;
  const exp = Date.now() + ttlMinutes * 60_000;
  const token = createSignedToken({ orderId, folder, fileName: cleanName, displayName: safeDisplay, exp });
  return res.json({
    url: `/api/files/download/${encodeURIComponent(token)}`,
    viewUrl: `/api/files/view/${encodeURIComponent(token)}`,
    fileName: safeDisplay,
    expiresAt: new Date(exp).toISOString(),
  });
});

// Serve authorized private file via valid HMAC token
app.get('/api/files/download/:token', (req: Request, res: Response) => {
  const data = verifySignedToken(req.params.token);
  if (!data) {
    return res.status(403).json({ error: 'Invalid or expired download link' });
  }
  try {
    const cleanStored = path.basename(data.fileName);
    const fullPath = path.resolve(BASE_STORAGE_DIR, assertSafeId(data.orderId), data.folder, cleanStored);
    if (!fullPath.startsWith(BASE_STORAGE_DIR + path.sep) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File no longer available', code: 'FILE_MISSING' });
    }
    const downloadLabel = path.basename(data.displayName || cleanStored).replace(/[\r\n"]/g, '_') || cleanStored;
    const asciiFallback = sanitizeFileName(downloadLabel);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(downloadLabel)}`,
    );
    return res.sendFile(fullPath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed to stream file download' });
      }
    });
  } catch {
    return res.status(400).json({ error: 'Invalid file request' });
  }
});

// Serve authorized preview or final document inline for browser viewing / fallback download
app.get('/api/files/view/:token', (req: Request, res: Response) => {
  const data = verifySignedToken(req.params.token);
  if (!data) {
    return res.status(403).json({ error: 'Invalid or expired preview link' });
  }
  try {
    const fullPath = path.resolve(BASE_STORAGE_DIR, assertSafeId(data.orderId), data.folder, path.basename(data.fileName));
    if (!fullPath.startsWith(BASE_STORAGE_DIR + path.sep) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File no longer available', code: 'FILE_MISSING' });
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, max-age=3600');
    return res.sendFile(fullPath, (err) => {
      if (err && !res.headersSent) {
        res.status(500).json({ error: 'Failed to stream file' });
      }
    });
  } catch {
    return res.status(400).json({ error: 'Invalid preview request' });
  }
});

// Generate a real ZIP archive containing approved deliverables for an order
const zipSchema = z.object({
  orderId: z.string().regex(safeIdRegex).max(128),
  orderNumber: z.string().min(4).max(40),
  fileNames: z.array(z.string().min(1).max(240)).min(1).max(50),
});

app.post('/api/delivery/package-zip', async (req: Request, res: Response) => {
  const parsed = zipSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid ZIP packaging request' });
  }
  try {
    const { orderId, orderNumber, fileNames } = parsed.data;
    const deliverablesDir = safeOrderFolder(orderId, 'FINAL_DELIVERABLES');
    const recordsDir = safeOrderFolder(orderId, 'DELIVERY_RECORDS');
    const zip = new JSZip();
    let added = 0;

    for (const rawName of fileNames) {
      const clean = path.basename(rawName);
      const srcPath = path.resolve(deliverablesDir, clean);
      if (srcPath.startsWith(BASE_STORAGE_DIR + path.sep) && fs.existsSync(srcPath)) {
        zip.file(clean, fs.readFileSync(srcPath));
        added++;
      }
    }
    if (added === 0) {
      return res.status(404).json({ error: 'No matching approved deliverable files found on server storage' });
    }

    const zipName = `${sanitizeFileName(orderNumber)}-deliverables.zip`;
    const zipBuffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const outPath = path.resolve(recordsDir, zipName);
    if (!outPath.startsWith(BASE_STORAGE_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid output path' });
    }
    fs.writeFileSync(outPath, zipBuffer);

    const exp = Date.now() + 72 * 60 * 60_000;
    const token = createSignedToken({ orderId, folder: 'DELIVERY_RECORDS', fileName: zipName, exp });
    return res.json({
      zipName,
      size: zipBuffer.length,
      fileCount: added,
      downloadUrl: `/api/files/download/${encodeURIComponent(token)}`,
      expiresAt: new Date(exp).toISOString(),
    });
  } catch (e) {
    return res.status(500).json({ error: e instanceof Error ? e.message : 'ZIP generation failed' });
  }
});

// Send email using Resend if configured; otherwise honestly report UNCONFIGURED
const emailSchema = z.object({
  to: z.string().email().max(200),
  subject: z.string().min(1).max(200),
  template: z.string().min(1).max(80),
  htmlBody: z.string().min(1).max(16000),
  orderNumber: z.string().max(40).optional(),
});

app.post('/api/email/send', async (req: Request, res: Response) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid email payload' });
  }
  const { to, subject, template, htmlBody } = parsed.data;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;

  if (!apiKey || !from) {
    return res.json({
      delivered: false,
      status: 'UNCONFIGURED',
      providerResponse: 'Transactional email provider (RESEND_API_KEY / EMAIL_FROM) is not configured. Email was not sent.',
    });
  }

  try {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html: htmlBody,
      }),
    });
    const text = await resp.text();
    if (!resp.ok) {
      return res.json({
        delivered: false,
        status: 'FAILED',
        providerResponse: `Provider error (${resp.status}): ${text.slice(0, 500)}`,
      });
    }
    return res.json({
      delivered: true,
      status: 'SENT',
      providerResponse: `Accepted by email provider (${template}): ${text.slice(0, 300)}`,
    });
  } catch (e) {
    return res.json({
      delivered: false,
      status: 'FAILED',
      providerResponse: e instanceof Error ? e.message : 'Email network error',
    });
  }
});

// --- Server-Side Gemini AI Agents ---

// 1. Reception Agent: analyze incoming client request
const receptionSchema = z.object({
  serviceName: z.string().min(1).max(180),
  description: z.string().min(5).max(5000),
  desiredOutputFormat: z.string().max(160).optional(),
  deadline: z.string().max(60).optional(),
  optionalBudget: z.string().max(80).optional(),
  additionalInstructions: z.string().max(2000).optional(),
  language: z.enum(['en', 'fr', 'ar']).default('en'),
  hasAttachments: z.boolean().optional(),
});

app.post('/api/ai/reception', async (req: Request, res: Response) => {
  if (!checkRateLimit(req.ip || 'local')) {
    return res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment.' });
  }
  const parsed = receptionSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid request analysis payload' });
  }
  const ai = getGeminiClient();
  if (!ai) {
    return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });
  }

  const langLabel = parsed.data.language === 'ar' ? 'Arabic' : parsed.data.language === 'fr' ? 'French' : 'English';
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `You are the Reception Agent for BRAHIM MACHET DIGITAL SERVICES. Analyze the client's project request carefully. Respond in ${langLabel}. Never invent prices, never guarantee unavailable capabilities, and never promise unapproved deadlines. Identify any missing information needed before quotation, assess complexity honestly, classify required skills, prepare a concise internal summary, suggest an initial production plan, and flag unsupported or business-decision items.`,
      input: JSON.stringify(parsed.data),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            classifiedService: { type: 'string' },
            complexity: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'COMPLEX'] },
            internalSummary: { type: 'string' },
            missingInformation: { type: 'array', items: { type: 'string' } },
            followUpQuestions: { type: 'array', items: { type: 'string' } },
            requiredSkills: { type: 'array', items: { type: 'string' } },
            suggestedProductionPlan: { type: 'array', items: { type: 'string' } },
            needsFounderDecision: { type: 'boolean' },
            flaggedIssues: { type: 'array', items: { type: 'string' } },
            recommendedInitialStatus: { type: 'string', enum: ['NEW_REQUEST', 'WAITING_FOR_INFORMATION'] },
          },
          required: ['classifiedService', 'complexity', 'internalSummary', 'missingInformation', 'followUpQuestions', 'requiredSkills', 'suggestedProductionPlan', 'needsFounderDecision', 'flaggedIssues', 'recommendedInitialStatus'],
        },
      },
    });
    const raw = interaction.output_text?.trim() || '{}';
    const data = JSON.parse(raw);
    return res.json({ ok: true, analysis: data });
  } catch (e) {
    return res.status(502).json({ error: e instanceof Error ? e.message : 'Gemini Reception Agent failed' });
  }
});

// 2. Quotation Proposal Agent (Founder MUST review & approve before sending)
const quotationAiSchema = z.object({
  serviceName: z.string().min(1).max(180),
  description: z.string().min(5).max(5000),
  desiredOutputFormat: z.string().max(160).optional(),
  deadline: z.string().max(60).optional(),
  configuredPriceNote: z.string().max(240).optional(),
  currency: z.string().max(10).default('USD'),
  language: z.enum(['en', 'fr', 'ar']).default('en'),
});

app.post('/api/ai/quotation-draft', async (req: Request, res: Response) => {
  if (!checkRateLimit(req.ip || 'local')) {
    return res.status(429).json({ error: 'Rate limit exceeded.' });
  }
  const parsed = quotationAiSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid quotation draft request' });
  const ai = getGeminiClient();
  if (!ai) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });

  const langLabel = parsed.data.language === 'ar' ? 'Arabic' : parsed.data.language === 'fr' ? 'French' : 'English';
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `Draft a professional commercial quotation scope and deliverables list for BRAHIM MACHET DIGITAL SERVICES in ${langLabel}. Do NOT invent final pricing if not configured — write clear scope, deliverables, payment terms template, and founder review notes.`,
      input: JSON.stringify(parsed.data),
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            scope: { type: 'string' },
            deliverables: { type: 'string' },
            paymentTerms: { type: 'string' },
            complexityNote: { type: 'string' },
          },
          required: ['scope', 'deliverables', 'paymentTerms', 'complexityNote'],
        },
      },
    });
    const draft = JSON.parse(interaction.output_text?.trim() || '{}');
    return res.json({ ok: true, draft });
  } catch (e) {
    return res.status(502).json({ error: e instanceof Error ? e.message : 'Quotation draft failed' });
  }
});

// 3. Modular Production & Quality Control Agent Executor
const agentRunSchema = z.object({
  agentKey: z.enum([
    'PROJECT_MANAGER_AGENT',
    'RESEARCH_DOCUMENT_AGENT',
    'VISUAL_PRODUCTION_AGENT',
    'VIDEO_PRODUCTION_AGENT',
    'WEB_APP_AGENT',
    'QUALITY_CONTROL_AGENT',
  ]),
  orderNumber: z.string().min(4).max(40),
  serviceName: z.string().min(1).max(180),
  description: z.string().min(5).max(5000),
  additionalContext: z.string().max(3000).optional(),
  language: z.enum(['en', 'fr', 'ar']).default('en'),
});

const AGENT_PROMPTS: Record<string, string> = {
  PROJECT_MANAGER_AGENT: 'You are the Project Manager Agent. Break the approved order into concrete, sequential production tasks with clear deliverable criteria, dependencies, and realistic internal review checkpoints. Return concise markdown.',
  RESEARCH_DOCUMENT_AGENT: 'You are the Research & Document Agent. Produce structured, rigorous research outlines, executive summaries, citations guidance, or academic/workbook draft content matching the request. Be thorough and honest about facts requiring verification.',
  VISUAL_PRODUCTION_AGENT: 'You are the Visual Production Agent. Produce a detailed art direction brief, infographic layout specification, slide-by-slide visual hierarchy, typography/palette guidance, and image prompt blueprint.',
  VIDEO_PRODUCTION_AGENT: 'You are the Video Production Agent. Produce a timed script, storyboard shots, narration cues, motion graphics directions, and asset checklist. Clearly note that final rendered video requires an external video renderer.',
  WEB_APP_AGENT: 'You are the Web & Application Agent. Produce a clean technical architecture specification, component breakdown, data schema, responsive layout blueprint, and starter HTML5/interactive structure.',
  QUALITY_CONTROL_AGENT: 'You are the Quality Control Agent. Audit the project deliverables against the client brief, formatting requirements, language accuracy, completeness, and integrity. Provide a clear PASS / CORRECTION_REQUIRED recommendation and checklist.',
};

app.post('/api/ai/run-agent', async (req: Request, res: Response) => {
  if (!checkRateLimit(req.ip || 'local')) {
    return res.status(429).json({ error: 'Rate limit exceeded.' });
  }
  const parsed = agentRunSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid agent execution payload' });
  const ai = getGeminiClient();
  if (!ai) return res.status(503).json({ error: 'GEMINI_API_KEY is not configured on the server.' });

  const langLabel = parsed.data.language === 'ar' ? 'Arabic' : parsed.data.language === 'fr' ? 'French' : 'English';
  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: `${AGENT_PROMPTS[parsed.data.agentKey]} Write in ${langLabel}. Keep output clear, structured, and immediately actionable for the founder's quality control review.`,
      input: `Order: ${parsed.data.orderNumber}\nService: ${parsed.data.serviceName}\nBrief: ${parsed.data.description}\nContext: ${parsed.data.additionalContext || 'None'}`,
      store: false,
    });
    const output = interaction.output_text?.trim() || '';
    if (!output) {
      return res.status(502).json({ error: 'Agent returned empty response.' });
    }
    return res.json({ ok: true, agentKey: parsed.data.agentKey, output });
  } catch (e) {
    return res.status(502).json({ error: e instanceof Error ? e.message : 'Agent execution error' });
  }
});

// Mount Vite in development or static dist in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BRAHIM MACHET DIGITAL SERVICES server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
