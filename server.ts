import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');
const DATA_DIR = path.resolve(__dirname, 'data');
const PLAYERS_FILE = path.join(DATA_DIR, 'verified_players.json');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

interface VerifiedPlayerRecord {
  uid: string;
  nickname: string;
  region: string;
  updatedAt: string;
}

function readPlayersRegistry(): Record<string, VerifiedPlayerRecord> {
  try {
    if (!fs.existsSync(PLAYERS_FILE)) return {};
    const raw = fs.readFileSync(PLAYERS_FILE, 'utf8');
    return JSON.parse(raw) as Record<string, VerifiedPlayerRecord>;
  } catch {
    return {};
  }
}

function writePlayersRegistry(registry: Record<string, VerifiedPlayerRecord>): void {
  fs.writeFileSync(PLAYERS_FILE, JSON.stringify(registry, null, 2), 'utf8');
}

const MIME_EXT: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const APK_CONFIG_FILE = path.join(DATA_DIR, 'apk_config.json');
const APK_FILE_PATH = path.join(UPLOADS_DIR, 'leroi-store-app.apk');
const PUBLIC_APK_FILE = path.resolve(__dirname, 'public', 'leroi-store.apk');
const OWNER_EMAIL_SERVER = 'mattlevisko@gmail.com';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function readFirebaseAppletConfig(): FirebaseAppletConfig | null {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
  } catch {
    return null;
  }
}

const FIREBASE_APPLET_CONFIG = readFirebaseAppletConfig();

interface ApkConfigRecord {
  available: boolean;
  enabled: boolean;
  sourceType: 'file' | 'url' | 'none';
  downloadUrl: string;
  externalUrl: string;
  fileName: string;
  fileSizeBytes: number;
  version: string;
  notes: string;
  updatedAt: string;
}

function readApkConfig(): ApkConfigRecord {
  try {
    if (fs.existsSync(APK_CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(APK_CONFIG_FILE, 'utf8')) as Partial<ApkConfigRecord>;
      const sourceType =
        parsed.sourceType === 'file' || parsed.sourceType === 'url' ? parsed.sourceType : 'none';
      const fileExists = fs.existsSync(APK_FILE_PATH);
      if (sourceType === 'file' && fileExists) {
        const stat = fs.statSync(APK_FILE_PATH);
        return {
          available: Boolean(parsed.enabled ?? true),
          enabled: Boolean(parsed.enabled ?? true),
          sourceType: 'file',
          downloadUrl: '/download/leroi-store.apk',
          externalUrl: '',
          fileName: parsed.fileName || 'Leroi-Store.apk',
          fileSizeBytes: stat.size,
          version: parsed.version || '1.0.0',
          notes: parsed.notes || '',
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
      if (sourceType === 'url' && parsed.externalUrl) {
        return {
          available: Boolean(parsed.enabled ?? true),
          enabled: Boolean(parsed.enabled ?? true),
          sourceType: 'url',
          downloadUrl: parsed.externalUrl,
          externalUrl: parsed.externalUrl,
          fileName: parsed.fileName || 'Leroi-Store.apk',
          fileSizeBytes: Number(parsed.fileSizeBytes) || 0,
          version: parsed.version || '1.0.0',
          notes: parsed.notes || '',
          updatedAt: parsed.updatedAt || new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fallback below
  }

  if (fs.existsSync(PUBLIC_APK_FILE)) {
    const stat = fs.statSync(PUBLIC_APK_FILE);
    return {
      available: true,
      enabled: true,
      sourceType: 'file',
      downloadUrl: '/download/leroi-store.apk',
      externalUrl: '',
      fileName: 'Leroi-Store.apk',
      fileSizeBytes: stat.size,
      version: '1.0.0',
      notes: '',
      updatedAt: stat.mtime.toISOString(),
    };
  }

  return {
    available: false,
    enabled: false,
    sourceType: 'none',
    downloadUrl: '',
    externalUrl: '',
    fileName: '',
    fileSizeBytes: 0,
    version: '1.0.0',
    notes: '',
    updatedAt: '',
  };
}

function writeApkConfig(config: ApkConfigRecord): void {
  fs.writeFileSync(APK_CONFIG_FILE, JSON.stringify(config, null, 2), 'utf8');
}

async function verifyFirebaseAdminRequest(
  req: express.Request
): Promise<{ ok: true; uid: string; email: string } | { ok: false; status: number; error: string }> {
  const authHeader = String(req.headers.authorization || '').trim();
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  const idToken = match?.[1]?.trim() || '';
  if (!idToken) {
    return { ok: false, status: 401, error: 'Authentification administrateur requise.' };
  }
  if (!FIREBASE_APPLET_CONFIG?.apiKey || !FIREBASE_APPLET_CONFIG?.projectId) {
    return { ok: false, status: 500, error: 'Configuration Firebase serveur manquante.' };
  }

  try {
    const lookupResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
        FIREBASE_APPLET_CONFIG.apiKey
      )}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      }
    );
    if (!lookupResp.ok) {
      return { ok: false, status: 401, error: 'Session expirée. Reconnectez-vous.' };
    }
    const lookupJson = (await lookupResp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = lookupJson.users?.[0];
    if (!fbUser?.localId || !fbUser.email || !fbUser.emailVerified) {
      return { ok: false, status: 403, error: 'Compte Google vérifié requis.' };
    }

    const email = fbUser.email.toLowerCase();
    if (email === OWNER_EMAIL_SERVER) {
      return { ok: true, uid: fbUser.localId, email };
    }

    const dbId = FIREBASE_APPLET_CONFIG.firestoreDatabaseId || '(default)';
    const adminCheckUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIREBASE_APPLET_CONFIG.projectId
    )}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(fbUser.localId)}`;
    const adminResp = await fetch(adminCheckUrl, {
      headers: { Authorization: `Bearer ${idToken}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!adminResp.ok) {
      return { ok: false, status: 403, error: 'Accès réservé aux administrateurs Leroi Store.' };
    }
    return { ok: true, uid: fbUser.localId, email };
  } catch {
    return { ok: false, status: 500, error: 'Erreur lors de la vérification administrateur.' };
  }
}

async function startServer() {
  const app = express();

  // Direct binary APK upload (must run before express.json)
  app.post(
    '/api/apk/upload',
    express.raw({ type: '*/*', limit: '65mb' }),
    async (req, res) => {
      try {
        const authCheck = await verifyFirebaseAdminRequest(req);
        if (!authCheck.ok) {
          res.status(authCheck.status).json({ error: authCheck.error });
          return;
        }

        const buf = req.body as Buffer;
        if (!Buffer.isBuffer(buf) || buf.length < 1024) {
          res.status(400).json({ error: 'Fichier APK invalide ou vide.' });
          return;
        }
        if (buf.length > 60 * 1024 * 1024) {
          res.status(400).json({ error: 'Le fichier APK ne doit pas dépasser 60 Mo.' });
          return;
        }

        // Verify APK / ZIP magic bytes (PK\x03\x04)
        if (buf[0] !== 0x50 || buf[1] !== 0x4b || buf[2] !== 0x03 || buf[3] !== 0x04) {
          res.status(400).json({
            error: 'Fichier non reconnu comme un APK Android valide (archive .apk requise).',
          });
          return;
        }

        const rawNameHeader = String(req.headers['x-apk-filename'] || 'Leroi-Store.apk');
        let decodedName = rawNameHeader;
        try {
          decodedName = decodeURIComponent(rawNameHeader);
        } catch {
          // Keep raw
        }
        const safeFileName =
          decodedName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'Leroi-Store.apk';
        const finalFileName = safeFileName.toLowerCase().endsWith('.apk')
          ? safeFileName
          : `${safeFileName}.apk`;

        const rawVersion = String(req.headers['x-apk-version'] || '1.0.0').trim().slice(0, 24);
        let decodedNotes = String(req.headers['x-apk-notes'] || '');
        try {
          decodedNotes = decodeURIComponent(decodedNotes);
        } catch {
          // Keep raw
        }
        const safeNotes = decodedNotes.trim().slice(0, 200);

        fs.writeFileSync(APK_FILE_PATH, buf);
        const nextConfig: ApkConfigRecord = {
          available: true,
          enabled: true,
          sourceType: 'file',
          downloadUrl: '/download/leroi-store.apk',
          externalUrl: '',
          fileName: finalFileName,
          fileSizeBytes: buf.length,
          version: rawVersion || '1.0.0',
          notes: safeNotes,
          updatedAt: new Date().toISOString(),
        };
        writeApkConfig(nextConfig);
        res.json({ ok: true, ...nextConfig });
      } catch (error) {
        console.error('APK upload error:', error);
        res.status(500).json({ error: "Erreur serveur lors de l'import du fichier APK." });
      }
    }
  );

  app.use(
    express.json({
      limit: '6mb',
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
      },
    })
  );

  // Serve uploaded photos for accounts & announcements
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'leroi-store' });
  });

  app.get('/api/apk/config', (_req, res) => {
    res.json({ ok: true, ...readApkConfig() });
  });

  app.post('/api/apk/config', async (req, res) => {
    try {
      const authCheck = await verifyFirebaseAdminRequest(req);
      if (!authCheck.ok) {
        res.status(authCheck.status).json({ error: authCheck.error });
        return;
      }

      const { action, externalUrl, version, notes, enabled } = req.body as {
        action?: 'delete' | 'save';
        externalUrl?: string;
        version?: string;
        notes?: string;
        enabled?: boolean;
      };

      if (action === 'delete') {
        if (fs.existsSync(APK_FILE_PATH)) {
          fs.unlinkSync(APK_FILE_PATH);
        }
        if (fs.existsSync(APK_CONFIG_FILE)) {
          fs.unlinkSync(APK_CONFIG_FILE);
        }
        res.json({ ok: true, ...readApkConfig() });
        return;
      }

      const cleanUrl = typeof externalUrl === 'string' ? externalUrl.trim() : '';
      if (!cleanUrl) {
        res.status(400).json({ error: 'Entrez un lien de téléchargement ou projet APK valide.' });
        return;
      }
      let parsedUrl: URL;
      try {
        parsedUrl = new URL(cleanUrl);
      } catch {
        res.status(400).json({ error: 'URL invalide. Utilisez un lien complet commençant par https://.' });
        return;
      }
      if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
        res.status(400).json({ error: 'Seuls les liens https:// ou http:// sont acceptés.' });
        return;
      }

      const nextConfig: ApkConfigRecord = {
        available: enabled !== false,
        enabled: enabled !== false,
        sourceType: 'url',
        downloadUrl: parsedUrl.toString(),
        externalUrl: parsedUrl.toString(),
        fileName: 'Leroi-Store.apk',
        fileSizeBytes: 0,
        version: (typeof version === 'string' ? version.trim() : '1.0.0').slice(0, 24) || '1.0.0',
        notes: (typeof notes === 'string' ? notes.trim() : '').slice(0, 200),
        updatedAt: new Date().toISOString(),
      };
      writeApkConfig(nextConfig);
      res.json({ ok: true, ...nextConfig });
    } catch (error) {
      console.error('APK config save error:', error);
      res.status(500).json({ error: "Erreur lors de l'enregistrement de la configuration APK." });
    }
  });

  app.get('/download/leroi-store.apk', (_req, res) => {
    const cfg = readApkConfig();
    if (cfg.sourceType === 'file' && cfg.available) {
      const target = fs.existsSync(APK_FILE_PATH) ? APK_FILE_PATH : PUBLIC_APK_FILE;
      if (fs.existsSync(target)) {
        res.setHeader('Content-Type', 'application/vnd.android.package-archive');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${cfg.fileName || 'Leroi-Store.apk'}"`
        );
        res.sendFile(target);
        return;
      }
    }
    if (cfg.sourceType === 'url' && cfg.available && cfg.externalUrl) {
      res.redirect(302, cfg.externalUrl);
      return;
    }
    res.status(404).send("Aucun fichier APK n'est encore publié sur Leroi Store.");
  });

  // Safe image upload endpoint storing validated images on disk and returning a short URL for Firestore
  app.post('/api/upload', (req, res) => {
    try {
      const { dataUrl } = req.body as { dataUrl?: string };
      if (!dataUrl || typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Aucune image fournie.' });
        return;
      }

      const match = /^data:(image\/(?:jpeg|jpg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Format image invalide (JPEG, PNG, WEBP ou GIF uniquement).' });
        return;
      }

      const mimeType = match[1];
      const base64Data = match[2];
      const buffer = Buffer.from(base64Data, 'base64');

      if (buffer.length === 0 || buffer.length > 4 * 1024 * 1024) {
        res.status(400).json({ error: 'Image trop volumineuse (maximum 4 Mo).' });
        return;
      }

      const ext = MIME_EXT[mimeType] || '.jpg';
      const safeName = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
      const targetPath = path.join(UPLOADS_DIR, safeName);

      fs.writeFileSync(targetPath, buffer);
      res.json({ url: `/uploads/${safeName}` });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({ error: "Erreur lors de l'enregistrement de l'image." });
    }
  });

  // Optional server-side staff access code check against environment fallback
  app.post('/api/verify-admin-code', (req, res) => {
    const { code } = req.body as { code?: string };
    const configured = process.env.ADMIN_ACCESS_CODE || 'LEROI2026';
    if (typeof code === 'string' && code.trim() === configured) {
      res.json({ valid: true });
      return;
    }
    res.status(403).json({ valid: false, error: 'Code administrateur invalide.' });
  });

  // Verify Free Fire Player ID -> lookup external gateway (if configured) or persistent verified registry
  // Limite simple par IP pour protéger le quota Gemini
  const aiHits = new Map<string, number[]>();
  const aiLimited = (ip: string) => {
    const now = Date.now();
    const recent = (aiHits.get(ip) || []).filter((t) => now - t < 60_000);
    recent.push(now);
    aiHits.set(ip, recent);
    return recent.length > 10;
  };

  app.post('/api/drk-chat', async (req, res) => {
    if (aiLimited(req.ip || '')) return res.status(429).json({ error: 'Trop de messages, patiente une minute.' });
    const { messages, context } = req.body || {};
    if (!process.env.GEMINI_API_KEY || !Array.isArray(messages) || !messages.length) {
      return res.status(503).json({ error: 'Assistant indisponible pour le moment.' });
    }
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: messages.slice(-10).map((m: { role?: string; text?: string }) => ({
          role: m.role === 'model' ? 'model' : 'user',
          parts: [{ text: String(m.text || '').slice(0, 1000) }],
        })),
        config: {
          systemInstruction:
            "Tu es DRK, l'assistant de Leroi Store (diamants Free Fire, comptes, tournois, programme Prime). " +
            'Réponds en français, brièvement, en tutoyant. Utilise uniquement les données ci-dessous ; ' +
            "si tu ne sais pas, renvoie vers le support. Ne promets ni remboursement ni livraison.\nDonnées : " +
            String(context || '').slice(0, 12000),
        },
      });
      return res.json({ reply: response.text });
    } catch (err) {
      console.error('DRK', err);
      return res.status(502).json({ error: 'Assistant indisponible pour le moment.' });
    }
  });

  app.post('/api/sensi', async (req, res) => {
    if (aiLimited(req.ip || '')) return res.status(429).json({ error: 'Trop de demandes, patiente une minute.' });
    if (!process.env.GEMINI_API_KEY) return res.status(503).json({ error: 'IA non configurée.' });
    const profile = ['phone', 'ram', 'fingers', 'style', 'weapon']
      .map((k) => `${k}: ${String(req.body?.[k] || '').slice(0, 60)}`)
      .join(', ');
    const numbers = ['general', 'redDot', 'x2', 'x4', 'sniper', 'freeLook', 'dpi', 'fireButton'];
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Propose des réglages de sensibilité Free Fire (0 à 200), un DPI, une taille de bouton de tir en % et 3 conseils courts en français pour : ${profile}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ...Object.fromEntries(numbers.map((n) => [n, { type: Type.INTEGER }])),
              tips: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [...numbers, 'tips'],
          },
        },
      });
      return res.json(JSON.parse(response.text || ''));
    } catch (err) {
      console.error('SENSI', err);
      return res.status(502).json({ error: 'Génération impossible. Réessaie.' });
    }
  });

  app.post('/api/verify-player', async (req, res) => {
    try {
      const { uid, region } = req.body as { uid?: string; region?: string };
      const cleanUid = typeof uid === 'string' ? uid.trim() : '';
      const cleanRegion = typeof region === 'string' && region.trim() ? region.trim() : 'Afrique / MENA';

      if (!/^\d{6,14}$/.test(cleanUid)) {
        res.status(400).json({
          ok: false,
          error: 'Un ID Free Fire valide contient uniquement entre 6 et 14 chiffres.',
        });
        return;
      }

      // 1. Check external Free Fire Lookup API if configured in environment secrets
      const externalUrl = process.env.FREEFIRE_LOOKUP_API_URL?.trim();
      if (externalUrl) {
        try {
          const regionCodeMap: Record<string, string> = {
            'Afrique / MENA': 'ME',
            Europe: 'EU',
            Global: 'SG',
          };
          const apiRegion = regionCodeMap[cleanRegion] || cleanRegion;
          const target = new URL(externalUrl);
          target.searchParams.set('uid', cleanUid);
          target.searchParams.set('region', apiRegion);

          const headers: Record<string, string> = { Accept: 'application/json' };
          const apiKey = process.env.FREEFIRE_LOOKUP_API_KEY?.trim();
          if (apiKey) {
            headers['x-api-key'] = apiKey;
            headers['x-rapidapi-key'] = apiKey;
          }

          const extResp = await fetch(target.toString(), { headers, signal: AbortSignal.timeout(6000) });
          if (extResp.ok) {
            const payload = (await extResp.json()) as Record<string, unknown>;
            const dataObj = (payload.data || payload.player || payload) as Record<string, unknown>;
            const basicInfo = (
              dataObj.basicInfo ||
              dataObj.accountInfo ||
              dataObj.AccountInfo ||
              payload.basicInfo ||
              payload.AccountInfo ||
              payload
            ) as Record<string, unknown>;

            const candidates = [
              basicInfo?.nickname,
              basicInfo?.AccountName,
              basicInfo?.username,
              dataObj?.nickname,
              dataObj?.AccountName,
              dataObj?.username,
              payload?.nickname,
              payload?.AccountName,
              payload?.username,
              payload?.name,
            ];
            const extName = candidates.find((c): c is string => typeof c === 'string' && c.trim().length > 0) || '';

            if (extName.trim()) {
              const registry = readPlayersRegistry();
              registry[cleanUid] = {
                uid: cleanUid,
                nickname: extName.trim().slice(0, 40),
                region: cleanRegion,
                updatedAt: new Date().toISOString(),
              };
              writePlayersRegistry(registry);

              res.json({
                ok: true,
                found: true,
                uid: cleanUid,
                nickname: extName.trim().slice(0, 40),
                region: cleanRegion,
                source: 'garena_api',
              });
              return;
            }
          }
        } catch (extErr) {
          console.warn('External FF lookup failed, checking verified registry:', extErr);
        }
      }

      // 2. Try Garena Shop2Game official player_id_login endpoint directly
      try {
        const homeResp = await fetch('https://shop2game.com/', {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          },
          signal: AbortSignal.timeout(4500),
        });
        const rawCookies = homeResp.headers.getSetCookie ? homeResp.headers.getSetCookie() : [];
        const cookieStr = rawCookies.map((c) => c.split(';')[0]).join('; ');

        const shopResp = await fetch('https://shop2game.com/api/auth/player_id_login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Origin: 'https://shop2game.com',
            Referer: 'https://shop2game.com/?app=100067',
            ...(cookieStr ? { Cookie: cookieStr } : {}),
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
          body: JSON.stringify({ app_id: 100067, login_id: cleanUid }),
          signal: AbortSignal.timeout(5000),
        });

        if (shopResp.ok) {
          const shopData = (await shopResp.json()) as {
            nickname?: string;
            region?: string;
            error?: string;
          };
          if (typeof shopData?.nickname === 'string' && shopData.nickname.trim()) {
            const foundNick = shopData.nickname.trim().slice(0, 40);
            const registry = readPlayersRegistry();
            registry[cleanUid] = {
              uid: cleanUid,
              nickname: foundNick,
              region: shopData.region || cleanRegion,
              updatedAt: new Date().toISOString(),
            };
            writePlayersRegistry(registry);

            res.json({
              ok: true,
              found: true,
              uid: cleanUid,
              nickname: foundNick,
              region: shopData.region || cleanRegion,
              source: 'shop2game',
            });
            return;
          }
        }
      } catch (shopErr) {
        console.warn('Direct shop2game lookup unavailable:', shopErr);
      }

      // 3. Check local verified player registry (previously resolved players for this UID)
      const registry = readPlayersRegistry();
      const existing = registry[cleanUid];
      if (existing?.nickname) {
        res.json({
          ok: true,
          found: true,
          uid: cleanUid,
          nickname: existing.nickname,
          region: existing.region || cleanRegion,
          source: 'verified_registry',
        });
        return;
      }

      // 4. Not found yet — never invent a fake player name
      res.json({
        ok: true,
        found: false,
        uid: cleanUid,
        region: cleanRegion,
        externalApiConfigured: Boolean(externalUrl),
      });
    } catch (error) {
      console.error('verify-player error:', error);
      res.status(500).json({ ok: false, error: 'Impossible de vérifier cet identifiant joueur.' });
    }
  });

  // AI Account Price Estimator using Gemini (@google/genai)
  app.post('/api/estimate-account', async (req, res) => {
    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
        res.status(503).json({
          error:
            "Le service d'estimation IA nécessite la configuration de GEMINI_API_KEY dans les secrets.",
        });
        return;
      }

      const {
        primeLevel = 0,
        evoGunsCount = 0,
        evoGunsMaxCount = 0,
        legendarySkinsCount = 0,
        simpleSkinsCount = 0,
        rank = 'Héroïque',
        level = 60,
        elitePassesCount = 0,
        extras = '',
      } = req.body as {
        primeLevel?: number;
        evoGunsCount?: number;
        evoGunsMaxCount?: number;
        legendarySkinsCount?: number;
        simpleSkinsCount?: number;
        rank?: string;
        level?: number;
        elitePassesCount?: number;
        extras?: string;
      };

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'Évalue la valeur marchande réaliste en FCFA (Afrique de l’Ouest / Centrale) de ce compte Garena Free Fire destiné à la vente sur Leroi Store :',
        `- Niveau Prime du compte : Prime ${Number(primeLevel) || 0}`,
        `- Niveau du joueur : ${Number(level) || 60}`,
        `- Rang actuel : ${String(rank || 'Héroïque')}`,
        `- Armes Évolutives (Évo) possédées : ${Number(evoGunsCount) || 0} (dont ${Number(evoGunsMaxCount) || 0} au niveau maximum)`,
        `- Skins & tenues légendaires / rares : ${Number(legendarySkinsCount) || 0}`,
        `- Skins simples / tenues classiques : ${Number(simpleSkinsCount) || 0}`,
        `- Passes d'élite / Booyah Pass : ${Number(elitePassesCount) || 0}`,
        `- Détails supplémentaires : ${String(extras || 'Aucun').slice(0, 300)}`,
        '',
        'Repères du marché Leroi Store en FCFA :',
        '- Compte standard débutant (sans arme Évo, peu de skins) : 5 000 à 12 000 FCFA',
        '- Compte intermédiaire (1 à 3 armes Évo, 5–15 skins légendaires) : 15 000 à 30 000 FCFA',
        '- Compte avancé / Héroïque (3 à 6 armes Évo, Prime 2+, nombreux légendaires) : 32 000 à 55 000 FCFA',
        '- Compte Grandmaster / Full Évo max / Prime 3+ / très anciens passes : 60 000 à 120 000+ FCFA',
      ].join('\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'Tu es un expert en estimation de comptes Garena Free Fire pour la boutique africaine Leroi Store (devise FCFA). Réponds uniquement en JSON valide selon le schéma demandé. Les prix doivent être des entiers multiples de 500 FCFA.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              estimatedPriceCfa: {
                type: Type.INTEGER,
                description: 'Prix recommandé en FCFA (multiple de 500)',
              },
              minPriceCfa: {
                type: Type.INTEGER,
                description: 'Borne basse réaliste en FCFA',
              },
              maxPriceCfa: {
                type: Type.INTEGER,
                description: 'Borne haute réaliste en FCFA',
              },
              tierLabel: {
                type: Type.STRING,
                description: 'Catégorie du compte (ex: Compte Compétitif, Compte Élite, Compte Standard)',
              },
              reasoning: {
                type: Type.STRING,
                description: 'Analyse claire en français en 1 à 2 phrases expliquant le prix estimé.',
              },
            },
            required: ['estimatedPriceCfa', 'minPriceCfa', 'maxPriceCfa', 'tierLabel', 'reasoning'],
          },
        },
      });

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        res.status(502).json({ error: "Réponse vide du modèle d'estimation IA." });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        estimatedPriceCfa: number;
        minPriceCfa: number;
        maxPriceCfa: number;
        tierLabel: string;
        reasoning: string;
      };

      res.json(parsed);
    } catch (error) {
      console.error('estimate-account error:', error);
      const message =
        error instanceof Error ? error.message : "Erreur lors de l'estimation IA du compte.";
      res.status(500).json({ error: message });
    }
  });

  // ------------------------------------------------------------------
  // OPTGateway Payment Gateway Integration (https://pay.optgateway.com/v1)
  // ------------------------------------------------------------------
  const OPTGATEWAY_API_BASE = (
    process.env.OPTGATEWAY_BASE_URL?.trim() || 'https://pay.optgateway.com/v1'
  ).replace(/\/$/, '');
  const OPTGATEWAY_EVENTS_FILE = path.join(DATA_DIR, 'optgateway_events.json');

  function getOptGatewayApiKey(): string {
    const candidates = [
      process.env.OPTGATEWAY_API_KEY,
      process.env.OPTGATEWAY_KEY,
      process.env.OPTGATEWAY_SECRET_KEY,
      process.env.PAYCENTRAL_API_KEY,
    ];
    for (const raw of candidates) {
      const val = raw?.trim();
      if (val && !val.startsWith('MY_')) {
        return val;
      }
    }
    return '';
  }

  function readOptGatewayEvents(): Record<string, { status: string; updatedAt: string }> {
    try {
      if (!fs.existsSync(OPTGATEWAY_EVENTS_FILE)) return {};
      return JSON.parse(fs.readFileSync(OPTGATEWAY_EVENTS_FILE, 'utf8')) as Record<
        string,
        { status: string; updatedAt: string }
      >;
    } catch {
      return {};
    }
  }

  function writeOptGatewayEvent(key: string, status: string): void {
    if (!key) return;
    const events = readOptGatewayEvents();
    events[key] = { status, updatedAt: new Date().toISOString() };
    fs.writeFileSync(OPTGATEWAY_EVENTS_FILE, JSON.stringify(events, null, 2), 'utf8');
  }

  function normalizeOptGatewayStatus(rawStatus: unknown): 'pending' | 'paid' | 'failed' | 'cancelled' | 'expired' {
    const s = String(rawStatus || '').trim().toLowerCase();
    if (['paid', 'succeeded', 'success', 'complete', 'completed'].includes(s)) return 'paid';
    if (['failed', 'error', 'declined'].includes(s)) return 'failed';
    if (['cancelled', 'canceled'].includes(s)) return 'cancelled';
    if (['expired'].includes(s)) return 'expired';
    return 'pending';
  }

  function extractOptGatewayErrorDetails(
    raw: Record<string, unknown>,
    dataObj: Record<string, unknown>,
    fallback: string
  ): { message: string; code: string } {
    const errObj =
      raw.error && typeof raw.error === 'object' ? (raw.error as Record<string, unknown>) : null;
    const dataErrObj =
      dataObj.error && typeof dataObj.error === 'object'
        ? (dataObj.error as Record<string, unknown>)
        : null;
    const candidates = [
      raw.message,
      typeof raw.error === 'string' ? raw.error : null,
      errObj?.message,
      errObj?.detail,
      dataObj.message,
      typeof dataObj.error === 'string' ? dataObj.error : null,
      dataErrObj?.message,
    ];
    let message = fallback;
    for (const c of candidates) {
      if (typeof c === 'string' && c.trim()) {
        message = c.trim();
        break;
      }
    }
    const codeCandidates = [raw.code, errObj?.code, dataObj.code, dataErrObj?.code];
    let code = '';
    for (const c of codeCandidates) {
      if (typeof c === 'string' && c.trim()) {
        code = c.trim();
        break;
      }
    }
    return { message, code };
  }

  function extractOptGatewayError(
    raw: Record<string, unknown>,
    dataObj: Record<string, unknown>,
    fallback: string
  ): string {
    return extractOptGatewayErrorDetails(raw, dataObj, fallback).message;
  }

  function buildOptGatewayCurrencyHint(
    environment: 'sandbox' | 'live',
    currency: string,
    errMsg: string
  ): string {
    const mentionsCurrency = /xaf|devise|currency|sandbox|fournisseur/i.test(errMsg);
    if (environment === 'sandbox' && (currency === 'XAF' || mentionsCurrency)) {
      return "Le XAF reste la devise officielle de Leroi Store et aucune conversion automatique n'est appliquée aux paiements réels. Le fournisseur Sandbox d'OPTGateway accepte uniquement CDF ou USD pour les tests : sélectionnez explicitement CDF ou USD en mode Test Sandbox, ou passez en Production (clé sk_live_) avec le XAF activé sur OPTGateway.";
    }
    if (environment === 'live' && mentionsCurrency) {
      return "Leroi Store envoie strictement le montant en XAF sans aucune conversion automatique. Vérifiez dans votre compte OPTGateway Production que l'encaissement en XAF (zone CEMAC) est activé.";
    }
    return '';
  }

  const SANDBOX_XAF_TO_CURRENCY_RATE = {
    CDF: 4.65,
    USD: Number((1 / 600).toFixed(6)),
  };

  app.get('/api/payments/optgateway/config', (_req, res) => {
    const apiKey = getOptGatewayApiKey();
    const environment: 'sandbox' | 'live' | 'unconfigured' = !apiKey
      ? 'unconfigured'
      : apiKey.startsWith('sk_live_')
      ? 'live'
      : 'sandbox';
    res.json({
      ok: true,
      gateway: 'optgateway',
      configured: Boolean(apiKey),
      webhookConfigured: Boolean(process.env.OPTGATEWAY_WEBHOOK_SECRET?.trim()),
      environment,
      siteCurrency: 'XAF',
      liveCurrency: 'XAF',
      sandboxDefaultCurrency: 'CDF',
      sandboxSupportedCurrencies: ['CDF', 'USD'],
      sandboxRatesFromXaf: SANDBOX_XAF_TO_CURRENCY_RATE,
      autoConversionDisabled: true,
    });
  });

  app.post('/api/payments/optgateway/initiate', async (req, res) => {
    try {
      const apiKey = getOptGatewayApiKey();
      if (!apiKey) {
        res.status(503).json({
          error:
            "La clé API OPTGateway (OPTGATEWAY_API_KEY) n'est pas encore détectée par le serveur. Vérifiez le panneau Secrets et redémarrez l'aperçu.",
          environment: 'unconfigured',
        });
        return;
      }

      const {
        mode = 'checkout',
        amount,
        currency = 'XAF',
        paymentMethod,
        phone,
        description,
        merchantReference,
        customerName,
        customerEmail,
        returnBaseUrl,
        metadata,
      } = req.body as {
        mode?: 'direct' | 'checkout';
        amount?: number;
        currency?: string;
        paymentMethod?: string;
        phone?: string;
        description?: string;
        merchantReference?: string;
        customerName?: string;
        customerEmail?: string;
        returnBaseUrl?: string;
        metadata?: Record<string, unknown>;
      };

      const numAmount = Number(amount) || 0;
      if (numAmount <= 0 || numAmount > 50000000) {
        res.status(400).json({
          error: 'Le montant OPTGateway doit être supérieur à 0.',
        });
        return;
      }

      const environment: 'sandbox' | 'live' = apiKey.startsWith('sk_live_') ? 'live' : 'sandbox';
      const requestedCurrency = String(currency || 'XAF').trim().toUpperCase();

      if (!['XAF', 'CDF', 'USD'].includes(requestedCurrency)) {
        res.status(400).json({
          error: `Devise non prise en charge (${requestedCurrency}). La devise officielle du site est XAF.`,
          environment,
          currency: requestedCurrency,
        });
        return;
      }

      // Never convert real (Production) payments into another currency
      if (environment === 'live' && requestedCurrency !== 'XAF') {
        res.status(400).json({
          error:
            'En mode Production, tous les paiements réels doivent être traités exclusivement en XAF (aucune conversion automatique autorisée).',
          environment,
          currency: requestedCurrency,
        });
        return;
      }

      const safeCurrency = environment === 'live' ? 'XAF' : requestedCurrency;
      const formattedAmount = safeCurrency === 'USD' ? numAmount.toFixed(2) : String(Math.round(numAmount));
      const safeRef = (merchantReference || `LEROI-${Date.now()}`).trim().slice(0, 100);
      const safeDesc = (description || 'Achat Leroi Store').trim().slice(0, 200);

      const baseOrigin =
        (typeof returnBaseUrl === 'string' && returnBaseUrl.startsWith('http')
          ? returnBaseUrl
          : process.env.APP_URL) || 'http://localhost:3000';
      const cleanOrigin = baseOrigin.replace(/\/$/, '');

      if (mode === 'checkout') {
        const sessionMethods =
          paymentMethod === 'Carte'
            ? ['card']
            : paymentMethod === 'illicocash'
            ? ['illicocash']
            : ['mobile_money', 'card', 'illicocash'];

        const sessionResp = await fetch(`${OPTGATEWAY_API_BASE}/checkout/sessions`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: formattedAmount,
            currency: safeCurrency,
            reference: safeRef,
            description: safeDesc,
            methods: sessionMethods,
            return_url: `${cleanOrigin}/?optgateway_return=1&ref=${encodeURIComponent(safeRef)}`,
            metadata: {
              merchant_reference: safeRef,
              site_currency: 'XAF',
              environment,
              ...(metadata || {}),
            },
          }),
          signal: AbortSignal.timeout(12000),
        });

        const raw = (await sessionResp.json().catch(() => ({}))) as Record<string, unknown>;
        const dataObj = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<
          string,
          unknown
        >;
        const sessionId = String(
          dataObj.id || dataObj.session_id || raw.id || raw.session_id || ''
        ).trim();
        const checkoutUrl = String(
          dataObj.url || dataObj.checkout_url || raw.url || raw.checkout_url || ''
        ).trim();

        if (!sessionResp.ok || !sessionId || !checkoutUrl) {
          const { message: errMsg, code: errorCode } = extractOptGatewayErrorDetails(
            raw,
            dataObj,
            `OPTGateway a refusé la création de session (HTTP ${sessionResp.status}).`
          );
          res.status(sessionResp.status >= 400 ? sessionResp.status : 502).json({
            error: errMsg,
            errorCode: errorCode || undefined,
            environment,
            currency: safeCurrency,
            siteCurrency: 'XAF',
            hint: buildOptGatewayCurrencyHint(environment, safeCurrency, errMsg),
          });
          return;
        }

        res.json({
          ok: true,
          mode: 'checkout',
          environment,
          sessionId,
          checkoutUrl,
          amount: Number(formattedAmount),
          currency: safeCurrency,
          status: String(dataObj.status || 'open'),
          reference: safeRef,
        });
        return;
      }

      // Direct Mobile Money / Wallet initiation via POST /v1/payments
      const cleanPhone = typeof phone === 'string' ? phone.replace(/[\s\-()]/g, '') : '';
      const digitsOnly = cleanPhone.replace(/^\+/, '');
      if (!/^\d{8,15}$/.test(digitsOnly)) {
        res.status(400).json({
          error:
            'Entrez un numéro Mobile Money valide avec indicatif pays (ex: +24107123456 ou +243810000000).',
          environment,
          currency: safeCurrency,
        });
        return;
      }

      const methodKey = paymentMethod === 'illicocash' ? 'illicocash' : 'mobile_money';
      const formattedPhone =
        cleanPhone.startsWith('+') || cleanPhone.startsWith('00') ? cleanPhone : `+${cleanPhone}`;

      const payResp = await fetch(`${OPTGATEWAY_API_BASE}/payments`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: formattedAmount,
          currency: safeCurrency,
          method: methodKey,
          provider: paymentMethod || undefined,
          reference: safeRef,
          description: safeDesc,
          customer: {
            phone: formattedPhone,
            ...(customerName ? { name: customerName.slice(0, 80) } : {}),
            ...(customerEmail ? { email: customerEmail.slice(0, 120) } : {}),
          },
          metadata: {
            merchant_reference: safeRef,
            site_currency: 'XAF',
            environment,
            ...(metadata || {}),
          },
        }),
        signal: AbortSignal.timeout(12000),
      });

      const raw = (await payResp.json().catch(() => ({}))) as Record<string, unknown>;
      const dataObj = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<
        string,
        unknown
      >;
      const transactionId = String(
        dataObj.id || dataObj.payment_id || dataObj.transaction_id || raw.id || safeRef
      ).trim();
      const checkoutUrl = String(
        dataObj.url || dataObj.checkout_url || dataObj.redirect_url || ''
      ).trim();

      if (!payResp.ok) {
        const { message: errMsg, code: errorCode } = extractOptGatewayErrorDetails(
          raw,
          dataObj,
          `OPTGateway a refusé le paiement direct (HTTP ${payResp.status}).`
        );
        res.status(payResp.status >= 400 ? payResp.status : 502).json({
          error: errMsg,
          errorCode: errorCode || undefined,
          environment,
          currency: safeCurrency,
          siteCurrency: 'XAF',
          hint: buildOptGatewayCurrencyHint(environment, safeCurrency, errMsg),
        });
        return;
      }

      res.json({
        ok: true,
        mode: checkoutUrl ? 'checkout' : 'direct',
        environment,
        transactionId,
        sessionId: checkoutUrl ? transactionId : undefined,
        checkoutUrl: checkoutUrl || undefined,
        status: String(dataObj.status || 'pending'),
        message:
          String(raw.message || dataObj.message || '').trim() ||
          'Demande envoyée via OPTGateway. Validez sur votre téléphone.',
        amount: Number(formattedAmount),
        currency: safeCurrency,
        reference: safeRef,
      });
    } catch (error) {
      console.error('optgateway initiate error:', error);
      res.status(500).json({
        error:
          error instanceof Error
            ? error.message
            : "Erreur serveur lors de la connexion à OPTGateway.",
      });
    }
  });

  app.get('/api/payments/optgateway/status/:id', async (req, res) => {
    try {
      const apiKey = getOptGatewayApiKey();
      if (!apiKey) {
        res.status(503).json({
          error: "La clé API OPTGateway (OPTGATEWAY_API_KEY) n'est pas configurée.",
        });
        return;
      }

      const id = req.params.id?.trim();
      const kind = req.query.kind === 'session' ? 'session' : 'payment';
      const ref = typeof req.query.reference === 'string' ? req.query.reference.trim() : '';

      if (!id || !/^[a-zA-Z0-9_-]{4,120}$/.test(id)) {
        res.status(400).json({ error: 'Identifiant de paiement OPTGateway invalide.' });
        return;
      }

      // Check verified webhook store first
      const events = readOptGatewayEvents();
      const cached = events[id] || (ref ? events[ref] : undefined);
      if (cached) {
        const cachedStatus = normalizeOptGatewayStatus(cached.status);
        if (cachedStatus !== 'pending') {
          res.json({ ok: true, status: cachedStatus, rawStatus: cached.status, source: 'webhook' });
          return;
        }
      }

      const endpoint =
        kind === 'session'
          ? `${OPTGATEWAY_API_BASE}/checkout/sessions/${encodeURIComponent(id)}`
          : `${OPTGATEWAY_API_BASE}/payments/${encodeURIComponent(id)}`;

      const statusResp = await fetch(endpoint, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(10000),
      });

      const raw = (await statusResp.json().catch(() => ({}))) as Record<string, unknown>;
      const dataObj = (raw.data && typeof raw.data === 'object' ? raw.data : raw) as Record<
        string,
        unknown
      >;

      if (!statusResp.ok) {
        res.status(statusResp.status >= 400 ? statusResp.status : 502).json({
          error: extractOptGatewayError(
            raw,
            dataObj,
            'Impossible de vérifier le statut sur OPTGateway.'
          ),
        });
        return;
      }

      const rawStatus = dataObj.payment_status || dataObj.status || raw.status || 'pending';
      const normalized = normalizeOptGatewayStatus(rawStatus);
      res.json({
        ok: true,
        status: normalized,
        rawStatus: String(rawStatus),
        failureReason: String(dataObj.failure_reason || dataObj.reason || ''),
      });
    } catch (error) {
      console.error('optgateway status error:', error);
      res.status(500).json({ error: 'Erreur lors de la vérification du statut OPTGateway.' });
    }
  });

  app.post(['/webhooks/optgateway', '/api/payments/optgateway/webhook'], (req, res) => {
    const secret = process.env.OPTGATEWAY_WEBHOOK_SECRET?.trim();
    if (secret) {
      const sigHeader = String(
        req.headers['optgateway-signature'] || req.headers['x-optgateway-signature'] || ''
      ).trim();
      const rawBody =
        (req as express.Request & { rawBody?: string }).rawBody ?? JSON.stringify(req.body ?? {});

      if (!sigHeader) {
        res.status(401).json({ error: 'Missing OPTGateway webhook signature' });
        return;
      }

      const parts = sigHeader.split(',').reduce<Record<string, string>>((acc, part) => {
        const idx = part.indexOf('=');
        if (idx > 0) {
          acc[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
        }
        return acc;
      }, {});

      let isValid = false;
      if (parts.t && parts.v1) {
        const expectedV1 = crypto
          .createHmac('sha256', secret)
          .update(`${parts.t}.${rawBody}`)
          .digest('hex');
        const sigBuf = Buffer.from(parts.v1, 'utf8');
        const expBuf = Buffer.from(expectedV1, 'utf8');
        isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
      } else {
        const normalizedSig = sigHeader.replace(/^sha256=/, '');
        const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
        const sigBuf = Buffer.from(normalizedSig, 'utf8');
        const expBuf = Buffer.from(expected, 'utf8');
        isValid = sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf);
      }

      if (!isValid) {
        res.status(401).json({ error: 'Invalid OPTGateway webhook signature' });
        return;
      }
    }

    try {
      const body = (req.body || {}) as Record<string, unknown>;
      const eventId = typeof body.id === 'string' ? body.id.trim() : '';
      const eventType = String(body.type || body.event || '').trim().toLowerCase();
      const dataObj = (body.data && typeof body.data === 'object' ? body.data : body) as Record<
        string,
        unknown
      >;
      const nestedMeta =
        dataObj.metadata && typeof dataObj.metadata === 'object'
          ? (dataObj.metadata as Record<string, unknown>)
          : {};

      const existingEvents = readOptGatewayEvents();
      if (eventId && existingEvents[`evt:${eventId}`]) {
        res.json({ received: true, duplicate: true });
        return;
      }

      let rawStatus = '';
      if (eventType === 'checkout.session.completed' || eventType === 'payment.succeeded') {
        rawStatus = 'paid';
      } else if (eventType === 'checkout.session.expired') {
        rawStatus = 'expired';
      } else if (eventType === 'payment.failed') {
        rawStatus = 'failed';
      } else if (eventType === 'payment.cancelled' || eventType === 'payment.canceled') {
        rawStatus = 'cancelled';
      } else {
        rawStatus = String(dataObj.payment_status || dataObj.status || body.status || '');
      }

      const keys = [
        dataObj.id,
        dataObj.session_id,
        dataObj.checkout_session_id,
        dataObj.payment_id,
        dataObj.reference,
        body.reference,
        nestedMeta.merchant_reference,
        nestedMeta.order_reference,
      ]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean);

      if (rawStatus) {
        for (const key of keys) {
          writeOptGatewayEvent(key, rawStatus);
        }
        if (eventId) {
          writeOptGatewayEvent(`evt:${eventId}`, rawStatus);
        }
      }
    } catch (err) {
      console.error('optgateway webhook parse error:', err);
    }

    res.json({ received: true });
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript');
      res.send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function injectQuery(id) {
  return id;
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export class ErrorOverlay extends HTMLElement {}
`);
    });
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Leroi Store running on http://localhost:${PORT}`);
  });
}

startServer();
