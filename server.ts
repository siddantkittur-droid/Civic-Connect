import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { requireAuth, requireAdmin, type AuthRequest } from './src/middleware/auth.ts';
import {
  createComplaintRecord,
  getAllComplaintsForAdmin,
  getComplaintsForCitizen,
  getUserByUid,
  listAllUsersForAdmin,
  submitCitizenComplaintFeedback,
  syncAuthenticatedUser,
  updateCitizenProfile,
  updateComplaintByAdmin,
  updateUserRoleByAdmin,
  type AuthProviderType,
} from './src/db/users.ts';
import {
  dispatchComplaintResolutionNotifications,
  ensureResolutionDbTrigger,
  getNotificationsForCitizen,
  getNotificationsForComplaintAdmin,
  retryFailedNotification,
} from './src/services/notifications.ts';
import { normalizeIndianPhone, validateProfileInput } from './src/utils/authValidation.ts';
import { generateComplaintId } from './src/utils/complaintLogic.ts';
import {
  isStatusTransitionToResolved,
  validateNotificationPreferenceForUser,
  verifyWebhookSignature,
} from './src/utils/notificationLogic.ts';
import {
  isValidCoordinates,
  normalizeLocationRecord,
  parseNominatimAddress,
  type NominatimRawAddress,
} from './src/utils/locationLogic.ts';
import type { Complaint } from './src/types/index.ts';
import { db } from './src/db/index.ts';
import { complaints as complaintsTable } from './src/db/schema.ts';
import { eq } from 'drizzle-orm';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.set('trust proxy', 1);

function getPort(): number {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    return parseInt(process.argv[portArgIndex + 1], 10);
  }
  if (process.env.DEFAULT_APP_PORT) {
    return parseInt(process.env.DEFAULT_APP_PORT, 10);
  }
  if (process.env.PORT && !process.env.NGINX_PORT) {
    return parseInt(process.env.PORT, 10);
  }
  return 3000;
}

const PORT = getPort();

// Enable large JSON payloads for base64 civic photos & capture rawBody for webhook HMAC checks
app.use(
  express.json({
    limit: '25mb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  })
);

// Initialize GoogleGenAI client safely
let genAI: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  try {
    genAI = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  } catch (err) {
    console.error('Failed to initialize GoogleGenAI client:', err);
  }
}

// Health check endpoint
app.get('/api/health', (req: Request, res: Response) => {
  res.json({
    status: 'ok',
    aiAvailable: !!genAI,
    timestamp: new Date().toISOString(),
  });
});

// AI Civic Issue Analysis Endpoint
app.post('/api/ai/analyze-issue', async (req: Request, res: Response) => {
  try {
    const { imageBase64, imageMimeType, description = '', title = '' } = req.body;

    // If Gemini API is configured and image or description is provided
    if (genAI && (imageBase64 || description)) {
      try {
        const parts: any[] = [];

        if (imageBase64) {
          const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');
          parts.push({
            inlineData: {
              mimeType: imageMimeType || 'image/jpeg',
              data: cleanBase64,
            },
          });
        }

        parts.push({
          text: `You are the AI vision engine for the Public Grievance and Civic Issue Reporting System, an intelligent urban governance system deployed across Indian municipalities (such as BBMP Bengaluru, MCD Delhi, BMC Mumbai, PMC Pune).
Analyze this civic issue photograph and citizen report:
Citizen Title: "${title}"
Citizen Description: "${description}"

Categories available:
- roads_potholes: damaged roads, potholes, asphalt crater, broken road surface
- garbage_dumping: uncollected garbage, overflowing bins, open waste piles
- drainage_sewage: clogged drains, open manholes, sewage overflow, rajakaluve blockage
- water_supply: leaking pipeline, water tank burst, contaminated water supply
- streetlights_electricity: dark streetlights, sparking live wire, leaning pole
- public_sanitation: broken public toilet, unhygienic community latrine
- illegal_dumping: construction debris dumping, industrial waste dumping
- damaged_infrastructure: collapsed footpath slab, broken bridge railing, damaged road divider
- waterlogging_floods: flooded subway, monsoon street waterlogging, impassable road

Output a JSON object with:
- detectedIssue: concise title of the identified defect
- category: one of the 9 categories above
- confidenceScore: number between 0.70 and 0.99
- priority: "Critical" | "High" | "Medium" | "Low"
- priorityReason: technical explanation of public risk (e.g. accident risk for two-wheelers, waterborne disease risk, school/hospital proximity)
- suggestedDepartment: exact department name (e.g. "Public Works Department (Roads & Bridges)", "Solid Waste Management & Sanitation Board", "Water Supply & Sewerage Board", "Stormwater Drainage & Flood Control Cell", "Electricity Supply Company")
- civicActionGuidance: actionable instructions for municipal quick response team
- estimatedResolutionHours: 24, 48, 72, or 120
- tags: 3-5 keywords`,
        });

        const response = await genAI.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: { parts },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                detectedIssue: { type: Type.STRING },
                category: { type: Type.STRING },
                confidenceScore: { type: Type.NUMBER },
                priority: { type: Type.STRING },
                priorityReason: { type: Type.STRING },
                suggestedDepartment: { type: Type.STRING },
                civicActionGuidance: { type: Type.STRING },
                estimatedResolutionHours: { type: Type.INTEGER },
                tags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: [
                'detectedIssue',
                'category',
                'confidenceScore',
                'priority',
                'priorityReason',
                'suggestedDepartment',
                'civicActionGuidance',
                'estimatedResolutionHours',
                'tags',
              ],
            },
          },
        });

        const textOutput = response.text;
        if (textOutput) {
          const parsed = JSON.parse(textOutput);
          return res.json({
            success: true,
            source: 'gemini-vision',
            data: parsed,
          });
        }
      } catch (geminiError) {
        console.warn('Gemini API call failed, falling back to smart heuristics:', geminiError);
      }
    }

    // High quality intelligent heuristic fallback
    const combined = `${title} ${description}`.toLowerCase();
    let category = 'roads_potholes';
    let detectedIssue = 'Pothole & Road Surface Defect';
    let priority: 'Critical' | 'High' | 'Medium' | 'Low' = 'High';
    let priorityReason = 'Road surface damage creates accident vulnerability for two-wheeler commuters.';
    let suggestedDepartment = 'Public Works Department (Roads & Bridges)';
    let civicActionGuidance = 'Dispatch ward quick-repair asphalt patching van. Secure perimeter with reflective warning cones.';
    let estimatedResolutionHours = 48;
    let tags = ['pothole', 'asphalt-damage', 'pwd-repair', 'road-safety'];

    if (combined.includes('garbage') || combined.includes('dump') || combined.includes('waste') || combined.includes('kachra') || combined.includes('kasa')) {
      category = 'garbage_dumping';
      detectedIssue = 'Municipal Solid Waste Accumulation';
      priority = combined.includes('huge') || combined.includes('market') ? 'High' : 'Medium';
      priorityReason = 'Open municipal waste accumulation breeding vector-borne pests and creating offensive odors.';
      suggestedDepartment = 'Solid Waste Management & Sanitation Board';
      civicActionGuidance = 'Deploy 2 compactor tipper trucks, spray lime bleaching powder and sanitize perimeter.';
      estimatedResolutionHours = 24;
      tags = ['solid-waste', 'swm', 'sanitation', 'door-to-door'];
    } else if (combined.includes('water') || combined.includes('pipe') || combined.includes('leak') || combined.includes('neeru') || combined.includes('pani')) {
      category = 'water_supply';
      detectedIssue = 'Potable Pipeline Leakage & Disruption';
      priority = 'Critical';
      priorityReason = 'High velocity drinking water wastage causing residential low pressure and road erosion.';
      suggestedDepartment = 'Water Supply & Sewerage Board';
      civicActionGuidance = 'Isolate ward sub-feeder valve immediately, excavate pipeline joint, weld collar sleeve.';
      estimatedResolutionHours = 24;
      tags = ['bwssb-water', 'pipeline-burst', 'drinking-water', 'pipe-repair'];
    } else if (combined.includes('drain') || combined.includes('sewage') || combined.includes('manhole') || combined.includes('gutter')) {
      category = 'drainage_sewage';
      detectedIssue = 'Clogged Storm Drain & Sewage Overflow';
      priority = combined.includes('open') || combined.includes('danger') ? 'Critical' : 'High';
      priorityReason = 'Untreated sewage overflow creating critical biological hazard and property ingress.';
      suggestedDepartment = 'Stormwater Drainage & Flood Control Cell';
      civicActionGuidance = 'Mobilize high-power suction jetting machine to dislodge silt blockage.';
      estimatedResolutionHours = 36;
      tags = ['drainage', 'sewage-overflow', 'stormwater', 'jetting-machine'];
    } else if (combined.includes('light') || combined.includes('wire') || combined.includes('pole') || combined.includes('electric') || combined.includes('current')) {
      category = 'streetlights_electricity';
      detectedIssue = 'Public Lighting & Electrical Hazard';
      priority = combined.includes('wire') || combined.includes('spark') ? 'Critical' : 'Medium';
      priorityReason = 'Loss of night visibility on municipal transit path or danger of electrical shock.';
      suggestedDepartment = 'Electricity Supply Company (Lighting Grid)';
      civicActionGuidance = 'Check phase fuse on feeder pillar, replace burnt-out LED driver module.';
      estimatedResolutionHours = 24;
      tags = ['escom', 'streetlight', 'feeder-pillar', 'led-module'];
    } else if (combined.includes('flood') || combined.includes('waterlog') || combined.includes('subway')) {
      category = 'waterlogging_floods';
      detectedIssue = 'Severe Monsoon Waterlogging';
      priority = 'Critical';
      priorityReason = 'Impassable standing water endangering stalled vehicles and pedestrians.';
      suggestedDepartment = 'Stormwater Drainage & Flood Control Cell';
      civicActionGuidance = 'Deploy mobile diesel dewatering pump (150 HP) to route floodwater to storm canal.';
      estimatedResolutionHours = 24;
      tags = ['waterlogging', 'monsoon-cell', 'dewatering-pump', 'flood-relief'];
    }

    return res.json({
      success: true,
      source: 'smart-heuristic-analyzer',
      data: {
        detectedIssue,
        category,
        confidenceScore: 0.94,
        priority,
        priorityReason,
        suggestedDepartment,
        civicActionGuidance,
        estimatedResolutionHours,
        tags,
      },
    });
  } catch (error: any) {
    console.error('Error analyzing civic issue:', error);
    res.status(500).json({ error: error.message || 'Analysis failed' });
  }
});

// AI Translation Endpoint
app.post('/api/ai/translate', async (req: Request, res: Response) => {
  try {
    const { text, targetLang } = req.body;
    if (!text) {
      return res.status(400).json({ error: 'Text is required' });
    }

    if (genAI) {
      try {
        const langMap: Record<string, string> = {
          kn: 'Kannada (ಕನ್ನಡ)',
          hi: 'Hindi (हिन्दी)',
          en: 'English',
        };
        const langName = langMap[targetLang] || 'English';

        const response = await genAI.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: `Translate the following Indian civic grievance text accurately into ${langName}. Preserve technical municipal terms (like ward, pothole, BWSSB, PWD, transformer, manhole).
Text to translate:
"${text}"

Return ONLY the translated text without extra formatting or markdown quotes.`,
        });

        return res.json({
          translatedText: response.text?.trim() || text,
          targetLang,
        });
      } catch (err) {
        console.warn('AI translation fallback triggered:', err);
      }
    }

    // Fallback echoes text
    return res.json({
      translatedText: text,
      targetLang,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ---------------------------------------------------------------------------
// OpenStreetMap Nominatim Geocoding Proxy (Rate-limited, Cached, Policy-Safe)
// ---------------------------------------------------------------------------

const NOMINATIM_USER_AGENT = 'CivicConnect-PublicGrievancePortal/1.0 (grievance@pgcirs.gov.in)';
const GEOCODE_CACHE_TTL_MS = 10 * 60 * 1000;
const reverseGeocodeCache = new Map<string, { expiresAt: number; payload: unknown }>();
const searchGeocodeCache = new Map<string, { expiresAt: number; payload: unknown }>();
let lastNominatimCallMs = 0;

async function throttledNominatimFetch(url: string): Promise<globalThis.Response> {
  const now = Date.now();
  const waitMs = Math.max(0, 1050 - (now - lastNominatimCallMs));
  if (waitMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }
  lastNominatimCallMs = Date.now();
  return fetch(url, {
    headers: {
      'User-Agent': NOMINATIM_USER_AGENT,
      'Accept': 'application/json',
      'Accept-Language': 'en',
    },
    signal: AbortSignal.timeout(7000),
  });
}

app.get('/api/location/reverse', async (req: Request, res: Response) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (!isValidCoordinates(lat, lng)) {
    res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
    return;
  }

  const cacheKey = `${lat.toFixed(5)},${lng.toFixed(5)}`;
  const cached = reverseGeocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  try {
    const upstreamUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}&addressdetails=1`;

    const upstreamRes = await throttledNominatimFetch(upstreamUrl);
    if (!upstreamRes.ok) {
      res.status(502).json({
        error: 'Unable to fetch address details for these coordinates. Please verify or enter address manually.',
      });
      return;
    }

    const rawData = (await upstreamRes.json()) as {
      display_name?: string;
      address?: NominatimRawAddress;
      error?: string;
    };
    if (rawData.error) {
      res.status(404).json({
        error: 'No readable street address was found at this exact point. You can enter the address manually.',
      });
      return;
    }

    const parsed = parseNominatimAddress(rawData.address, rawData.display_name || '');
    const payload = {
      address: parsed,
      displayName: rawData.display_name || parsed.formattedAddress,
    };

    if (reverseGeocodeCache.size > 500) {
      reverseGeocodeCache.clear();
    }
    reverseGeocodeCache.set(cacheKey, {
      expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS,
      payload,
    });

    res.json(payload);
  } catch (err) {
    console.warn('Reverse geocoding request failed:', err);
    res.status(503).json({
      error: 'Address lookup timed out or network is unavailable. Please enter or edit the address manually.',
    });
  }
});

app.get('/api/location/search', async (req: Request, res: Response) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2 || q.length > 120) {
    res.status(400).json({ error: 'Please enter at least 2 characters to search a location.' });
    return;
  }

  const cacheKey = q.toLowerCase();
  const cached = searchGeocodeCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    res.json(cached.payload);
    return;
  }

  try {
    const upstreamUrl = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=in&q=${encodeURIComponent(
      q
    )}`;
    const upstreamRes = await throttledNominatimFetch(upstreamUrl);
    if (!upstreamRes.ok) {
      res.status(502).json({
        error: 'Location search is temporarily unavailable. You can click or drag the map marker directly.',
      });
      return;
    }

    const rawList = (await upstreamRes.json()) as Array<{
      place_id: number;
      lat: string;
      lon: string;
      display_name: string;
      address?: NominatimRawAddress;
    }>;

    const results = (Array.isArray(rawList) ? rawList : [])
      .map((item) => {
        const parsedLat = Number(item.lat);
        const parsedLng = Number(item.lon);
        if (!isValidCoordinates(parsedLat, parsedLng)) return null;
        return {
          placeId: String(item.place_id),
          displayName: item.display_name,
          lat: parsedLat,
          lng: parsedLng,
          address: parseNominatimAddress(item.address, item.display_name),
        };
      })
      .filter(Boolean);

    const payload = { results };
    if (searchGeocodeCache.size > 300) {
      searchGeocodeCache.clear();
    }
    searchGeocodeCache.set(cacheKey, {
      expiresAt: Date.now() + GEOCODE_CACHE_TTL_MS,
      payload,
    });

    res.json(payload);
  } catch (err) {
    console.warn('Location search failed:', err);
    res.status(503).json({
      error: 'Unable to search locations right now. You can pick your location directly on the map.',
    });
  }
});

// ---------------------------------------------------------------------------
// Authentication, Rate-Limiting, Profile & Role-Protected Routes
// ---------------------------------------------------------------------------

interface OtpRateBucket {
  timestamps: number[];
  lastSentAt: number;
}

const otpRateMap = new Map<string, OtpRateBucket>();
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_WINDOW_MS = 15 * 60 * 1000;
const OTP_MAX_REQUESTS_PER_WINDOW = 5;

function sanitizeImageUrl(raw: unknown): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) return '';
  if (/^https?:\/\//i.test(val)) return val;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(val)) return val;
  return '';
}

function serializeUserProfile(row: NonNullable<Awaited<ReturnType<typeof getUserByUid>>>) {
  return {
    id: String(row.id),
    uid: row.uid,
    name: row.fullName || '',
    email: row.email || '',
    phone: row.phone || '',
    emailVerified: Boolean(row.emailVerified),
    phoneVerified: Boolean(row.phoneVerified),
    notificationPreference:
      row.notificationPreference === 'sms' ||
      row.notificationPreference === 'both' ||
      row.notificationPreference === 'email'
        ? row.notificationPreference
        : row.authProvider === 'phone'
        ? 'sms'
        : 'email',
    role: row.role === 'admin' ? 'admin' : 'citizen',
    authProvider: row.authProvider === 'phone' ? 'phone' : 'google',
    profileCompleted: Boolean(row.profileCompleted),
    city: row.city || 'Bengaluru',
    ward: row.ward || 'Ward 82 (Indiranagar)',
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

// Server-side OTP request preflight (validates Indian mobile format & checks cooldown/window rate limit)
app.post('/api/auth/otp-preflight', (req: Request, res: Response) => {
  const normalizedPhone = normalizeIndianPhone(String(req.body?.phone || ''));
  if (!normalizedPhone) {
    res.status(400).json({
      error: 'Enter a valid 10-digit mobile number.',
    });
    return;
  }

  const mode = req.body?.mode === 'check' ? 'check' : 'record';
  const now = Date.now();
  if (otpRateMap.size > 5000) {
    for (const [key, bucket] of otpRateMap.entries()) {
      if (now - bucket.lastSentAt > OTP_WINDOW_MS) {
        otpRateMap.delete(key);
      }
    }
  }

  const clientIp = req.ip || 'unknown';
  const rateKey = `${normalizedPhone}:${clientIp}`;
  const bucket = otpRateMap.get(rateKey) || { timestamps: [], lastSentAt: 0 };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < OTP_WINDOW_MS);

  const msSinceLast = now - bucket.lastSentAt;
  if (bucket.lastSentAt > 0 && msSinceLast < OTP_COOLDOWN_MS) {
    const retryAfterSec = Math.ceil((OTP_COOLDOWN_MS - msSinceLast) / 1000);
    res.status(429).json({
      error: 'Too many attempts. Please wait before trying again.',
      retryAfterSec,
    });
    return;
  }

  if (bucket.timestamps.length >= OTP_MAX_REQUESTS_PER_WINDOW) {
    res.status(429).json({
      error: 'Too many attempts. Please wait before trying again.',
      retryAfterSec: 900,
    });
    return;
  }

  if (mode === 'record') {
    bucket.timestamps.push(now);
    bucket.lastSentAt = now;
    otpRateMap.set(rateKey, bucket);
  }

  res.json({
    allowed: true,
    normalizedPhone,
    cooldownSeconds: 60,
  });
});

// Record successful SMS dispatch so cooldown/window limits apply after real delivery
app.post('/api/auth/otp-sent', (req: Request, res: Response) => {
  const normalizedPhone = normalizeIndianPhone(String(req.body?.phone || ''));
  if (!normalizedPhone) {
    res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
    return;
  }

  const now = Date.now();
  const clientIp = req.ip || 'unknown';
  const rateKey = `${normalizedPhone}:${clientIp}`;
  const bucket = otpRateMap.get(rateKey) || { timestamps: [], lastSentAt: 0 };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < OTP_WINDOW_MS);
  bucket.timestamps.push(now);
  bucket.lastSentAt = now;
  otpRateMap.set(rateKey, bucket);

  res.json({ recorded: true, cooldownSeconds: 60 });
});

// Synchronize verified Firebase user with PostgreSQL profile
app.post('/api/auth/session', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const decoded = req.user!;
    const signInProvider = decoded.firebase?.sign_in_provider;
    const authProvider: AuthProviderType = signInProvider === 'phone' ? 'phone' : 'google';

    const dbUser = await syncAuthenticatedUser({
      uid: decoded.uid,
      email: typeof decoded.email === 'string' ? decoded.email : '',
      emailVerified: Boolean(decoded.email_verified),
      phone: typeof decoded.phone_number === 'string' ? decoded.phone_number : '',
      fullName: typeof decoded.name === 'string' ? decoded.name : '',
      authProvider,
    });

    res.json({ user: serializeUserProfile(dbUser) });
  } catch (error) {
    console.error('Session sync failed:', error);
    res.status(500).json({ error: 'Unable to establish your authenticated profile. Please try again.' });
  }
});

// Fetch current authenticated profile from PostgreSQL
app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dbUser = await getUserByUid(req.user!.uid);
    if (!dbUser) {
      res.status(404).json({ error: 'Profile record not found. Please sign in again.' });
      return;
    }
    res.json({ user: serializeUserProfile(dbUser) });
  } catch (error) {
    console.error('Failed to fetch profile:', error);
    res.status(500).json({ error: 'Unable to load your profile right now.' });
  }
});

// Update citizen profile (name, optional email, city, ward, notificationPreference) - NEVER modifies role
app.patch('/api/auth/profile', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const existingUser = await getUserByUid(req.user!.uid);
    if (!existingUser) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    const validation = validateProfileInput({
      fullName: String(
        req.body?.fullName !== undefined ? req.body.fullName : existingUser.fullName || ''
      ),
      email: req.body?.email !== undefined ? String(req.body.email) : existingUser.email,
      city: req.body?.city !== undefined ? String(req.body.city) : existingUser.city,
      ward: req.body?.ward !== undefined ? String(req.body.ward) : existingUser.ward,
    });

    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    let validatedPreference: 'email' | 'sms' | 'both' | undefined;
    if (req.body?.notificationPreference !== undefined) {
      const prefCheck = validateNotificationPreferenceForUser(req.body.notificationPreference, {
        emailVerified: Boolean(existingUser.emailVerified),
        phoneVerified: Boolean(existingUser.phoneVerified),
      });
      if (!prefCheck.valid) {
        res.status(400).json({ error: prefCheck.error });
        return;
      }
      validatedPreference = prefCheck.preference;
    }

    const updated = await updateCitizenProfile(req.user!.uid, {
      fullName: validation.sanitized.fullName,
      email: req.body?.email !== undefined ? validation.sanitized.email : undefined,
      city: validation.sanitized.city,
      ward: validation.sanitized.ward,
      notificationPreference: validatedPreference,
    });

    if (!updated) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }

    res.json({ user: serializeUserProfile(updated) });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Unable to update your profile right now.' });
  }
});

// Citizen: Retrieve only own submitted grievances from PostgreSQL
app.get('/api/complaints/my', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rows = await getComplaintsForCitizen(req.user!.uid);
    res.json({ complaints: rows });
  } catch (error) {
    console.error('Failed to fetch citizen complaints:', error);
    res.status(500).json({ error: 'Unable to load your complaint history.' });
  }
});

// Citizen: Submit a new grievance persisted in PostgreSQL under verified UID
app.post('/api/complaints', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const category = String(body.category || 'roads_potholes');
    const priority = String(body.priority || 'Medium');
    const priorityReason = String(body.priorityReason || 'Registered civic defect');
    const location = body.location;

    if (
      !title ||
      title.length < 3 ||
      !location ||
      typeof location.address !== 'string' ||
      location.address.trim().length < 3 ||
      !isValidCoordinates(Number(location.lat), Number(location.lng))
    ) {
      res.status(400).json({
        error: 'Valid complaint title, geographic coordinates, and address are required.',
      });
      return;
    }

    const normalizedLocation = normalizeLocationRecord({
      ...location,
      lat: Number(location.lat),
      lng: Number(location.lng),
    });

    const dbUser = await getUserByUid(req.user!.uid);
    const cityCode = String(normalizedLocation.city || 'BLR').slice(0, 3).toUpperCase() || 'BLR';
    const id = generateComplaintId('KA', cityCode);
    const now = new Date().toISOString();
    const citizenName = dbUser?.fullName || String(body.citizenName || 'Concerned Citizen');

    const record = await createComplaintRecord(req.user!.uid, {
      id,
      title,
      description: description || 'Civic grievance registered by citizen via portal.',
      category: category as any,
      priority: priority as any,
      priorityReason,
      status: 'Submitted',
      createdAt: now,
      updatedAt: now,
      location: normalizedLocation,
      departmentId: String(body.departmentId || 'municipal'),
      departmentName: String(body.departmentName || 'City Municipal Corporation General Cell'),
      assignedOfficer: String(body.assignedOfficer || 'Zonal Quick Response Team Dispatcher'),
      citizenName,
      citizenPhone: dbUser?.phone || String(body.citizenPhone || ''),
      citizenEmail: dbUser?.email || String(body.citizenEmail || ''),
      photoUrl: sanitizeImageUrl(body.photoUrl),
      slaHours: Number(body.slaHours || 48),
      slaDeadline: String(body.slaDeadline || new Date(Date.now() + 48 * 3600 * 1000).toISOString()),
      upvotes: 1,
      timeline: [
        {
          status: 'Submitted',
          timestamp: now,
          note: 'Grievance submitted by verified citizen with GPS location and documentation.',
          author: `${citizenName} (Citizen)`,
        },
        {
          status: 'Under Review',
          timestamp: now,
          note: `Automated AI classification: ${priority} priority assigned (${priorityReason}).`,
          author: 'Public Grievance and Civic Issue Reporting System AI Engine',
        },
      ],
    });

    res.status(201).json({ complaint: record });
  } catch (error) {
    console.error('Create complaint failed:', error);
    res.status(500).json({ error: 'Unable to save grievance record.' });
  }
});

// Citizen: Submit feedback only on own complaint
app.post('/api/complaints/:id/feedback', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const rating = Number(req.body?.rating);
    const comment = String(req.body?.comment || '').trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Rating must be between 1 and 5 stars.' });
      return;
    }

    const result = await submitCitizenComplaintFeedback(
      req.params.id,
      req.user!.uid,
      rating,
      comment
    );
    if (result.status === 'not_found') {
      res.status(404).json({ error: 'Complaint record not found in database.' });
      return;
    }
    if (result.status === 'forbidden') {
      res.status(403).json({ error: 'You can only submit feedback for your own complaints.' });
      return;
    }

    res.json({ complaint: result.complaint });
  } catch (error) {
    console.error('Feedback error:', error);
    res.status(500).json({ error: 'Unable to save feedback.' });
  }
});

// Admin-only: Get all persisted complaints
app.get('/api/admin/complaints', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await getAllComplaintsForAdmin();
    res.json({ complaints: rows });
  } catch (error) {
    console.error('Admin get complaints failed:', error);
    res.status(500).json({ error: 'Unable to retrieve administrative complaint records.' });
  }
});

// Citizen: Fetch own resolution & alert notifications (masked recipients only)
app.get('/api/notifications/my', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const notifications = await getNotificationsForCitizen(req.user!.uid);
    res.json({ notifications });
  } catch (error) {
    console.error('Failed to fetch citizen notifications:', error);
    res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

// Admin-only: Update complaint status, assignment, and remarks (triggers automatic resolution notification on transition to Resolved)
app.patch('/api/admin/complaints/:id', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const newStatus = String(req.body?.status || '') as any;
    const remarks = String(req.body?.remarks || '').trim();
    const officerName = String(
      req.body?.officerName || req.dbUser?.fullName || 'Municipal Officer'
    ).trim();
    const sanitizedResPhoto = sanitizeImageUrl(req.body?.resolutionPhotoUrl);
    const resolutionPhotoUrl = sanitizedResPhoto || undefined;

    const validStatuses = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Rejected'];
    if (!validStatuses.includes(newStatus)) {
      res.status(400).json({ error: 'Invalid complaint status value.' });
      return;
    }

    const result = await updateComplaintByAdmin(
      req.params.id,
      newStatus,
      remarks,
      officerName,
      resolutionPhotoUrl
    );
    if (!result) {
      res.status(404).json({ error: 'Complaint record not found.' });
      return;
    }

    let notificationDispatch: {
      triggered: boolean;
      resolutionEventId?: string;
      notifications: unknown[];
    } = { triggered: false, notifications: [] };

    if (isStatusTransitionToResolved(result.previousStatus, result.complaint.status)) {
      try {
        notificationDispatch = await dispatchComplaintResolutionNotifications({
          complaint: result.complaint,
          citizenUid: result.citizenUid,
          previousStatus: result.previousStatus,
          triggeredBy: 'admin_api',
        });
      } catch (notifyErr) {
        console.error('Non-fatal notification dispatch error on complaint resolution:', notifyErr);
      }
    }

    res.json({
      complaint: result.complaint,
      notificationTriggered: notificationDispatch.triggered,
      notifications: notificationDispatch.notifications,
    });
  } catch (error) {
    console.error('Admin update complaint failed:', error);
    res.status(500).json({ error: 'Unable to update complaint status.' });
  }
});

// Admin-only: View notification delivery status for a specific complaint
app.get(
  '/api/admin/complaints/:id/notifications',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const notifications = await getNotificationsForComplaintAdmin(req.params.id);
      res.json({ notifications });
    } catch (error) {
      console.error('Admin fetch notifications failed:', error);
      res.status(500).json({ error: 'Unable to load notification delivery logs.' });
    }
  }
);

// Admin-only: Safely retry a Failed email/SMS notification (never duplicates Sent messages)
app.post(
  '/api/admin/notifications/:notificationId/retry',
  requireAuth,
  requireAdmin,
  async (req: AuthRequest, res: Response) => {
    try {
      const outcome = await retryFailedNotification(req.params.notificationId);
      if (outcome.status === 'not_found') {
        res.status(404).json({ error: 'Notification record not found.' });
        return;
      }
      if (outcome.status === 'unsupported_channel') {
        res.status(400).json({ error: 'Only Email and SMS notifications support manual retry.' });
        return;
      }
      if (outcome.status === 'already_sent') {
        res.json({
          retried: false,
          message: 'Notification was already delivered.',
          notification: outcome.notification,
        });
        return;
      }
      res.json({
        retried: true,
        notification: outcome.notification,
      });
    } catch (error) {
      console.error('Admin retry notification failed:', error);
      res.status(500).json({ error: 'Unable to retry notification right now.' });
    }
  }
);

// Signed Webhook Receiver for PostgreSQL / external resolution event triggers
app.post('/api/webhooks/complaint-resolved', async (req: Request, res: Response) => {
  const secret = process.env.NOTIFICATION_WEBHOOK_SECRET?.trim();
  if (!secret) {
    res.status(503).json({
      error: 'Webhook endpoint is disabled until NOTIFICATION_WEBHOOK_SECRET is configured.',
    });
    return;
  }

  const signature = req.header('x-civicconnect-signature');
  const rawBody = (req as Request & { rawBody?: string }).rawBody || JSON.stringify(req.body || {});
  if (!verifyWebhookSignature(secret, signature, rawBody)) {
    res.status(401).json({ error: 'Invalid or expired webhook signature.' });
    return;
  }

  try {
    const complaintId = String(req.body?.complaintId || '').trim();
    const previousStatus = String(req.body?.previousStatus || 'In Progress').trim();
    const explicitEventId = req.body?.resolutionEventId
      ? String(req.body.resolutionEventId).trim()
      : undefined;

    if (!complaintId) {
      res.status(400).json({ error: 'complaintId is required.' });
      return;
    }

    // Always verify authoritative complaint & citizen ownership directly from PostgreSQL
    const rows = await db
      .select()
      .from(complaintsTable)
      .where(eq(complaintsTable.id, complaintId))
      .limit(1);
    const row = rows[0];
    if (!row) {
      res.status(404).json({ error: 'Complaint record not found.' });
      return;
    }
    if (row.status !== 'Resolved') {
      res.status(409).json({
        error: 'Complaint status in database is not Resolved; webhook skipped.',
      });
      return;
    }
    if (!isStatusTransitionToResolved(previousStatus, row.status)) {
      res.json({ triggered: false, reason: 'Already resolved prior to event.' });
      return;
    }

    const complaintObj: Complaint = {
      id: row.id,
      title: row.title,
      description: row.description,
      category: row.category as Complaint['category'],
      priority: row.priority as Complaint['priority'],
      priorityReason: row.priorityReason,
      status: row.status as Complaint['status'],
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      location: {
        ...(row.locationJson as Complaint['location']),
        formattedAddress: row.formattedAddress || undefined,
        city: row.city || '',
      },
      departmentId: row.departmentId,
      departmentName: row.departmentName,
      assignedOfficer: row.assignedOfficer,
      citizenName: row.citizenName,
      citizenPhone: row.citizenPhone,
      citizenEmail: row.citizenEmail,
      photoUrl: row.photoUrl,
      resolutionPhotoUrl: row.resolutionPhotoUrl || undefined,
      officialRemarks: row.officialRemarks || undefined,
      timeline: (row.timelineJson as Complaint['timeline']) || [],
      slaHours: row.slaHours,
      slaDeadline: row.slaDeadline,
      feedback: (row.feedbackJson as Complaint['feedback']) || undefined,
      upvotes: row.upvotes,
    };

    const result = await dispatchComplaintResolutionNotifications({
      complaint: complaintObj,
      citizenUid: row.citizenUid,
      previousStatus,
      triggeredBy: 'webhook',
      explicitEventId,
    });

    res.json({
      triggered: result.triggered,
      resolutionEventId: result.resolutionEventId,
      notifications: result.notifications,
    });
  } catch (error) {
    console.error('Webhook complaint-resolved processing failed:', error);
    res.status(500).json({ error: 'Failed to process resolution notification webhook.' });
  }
});

// Admin-only: List authorized user directory
app.get('/api/admin/users', requireAuth, requireAdmin, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await listAllUsersForAdmin();
    res.json({
      users: rows.map((u) => ({
        id: String(u.id),
        uid: u.uid,
        name: u.fullName || 'Pending Profile',
        email: u.email,
        phone: u.phone,
        authProvider: u.authProvider,
        role: u.role,
        profileCompleted: u.profileCompleted,
        city: u.city,
        ward: u.ward,
        createdAt: u.createdAt instanceof Date ? u.createdAt.toISOString() : String(u.createdAt),
      })),
    });
  } catch (error) {
    console.error('Admin list users failed:', error);
    res.status(500).json({ error: 'Unable to fetch user directory.' });
  }
});

// Admin-only: Grant or revoke Administrator role (trusted server operation)
app.patch('/api/admin/users/:uid/role', requireAuth, requireAdmin, async (req: AuthRequest, res: Response) => {
  try {
    const targetUid = req.params.uid;
    const requestedRole = req.body?.role;
    if (requestedRole !== 'citizen' && requestedRole !== 'admin') {
      res.status(400).json({ error: 'Role must be either citizen or admin.' });
      return;
    }
    if (targetUid === req.user!.uid && requestedRole !== 'admin') {
      res.status(400).json({ error: 'You cannot revoke your own administrator access.' });
      return;
    }

    const updated = await updateUserRoleByAdmin(targetUid, requestedRole);
    if (!updated) {
      res.status(404).json({ error: 'Target user not found.' });
      return;
    }

    res.json({ user: serializeUserProfile(updated) });
  } catch (error) {
    console.error('Admin update role failed:', error);
    res.status(500).json({ error: 'Unable to update user role.' });
  }
});

// Serve Vite middleware in dev or static files in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  void ensureResolutionDbTrigger();

  app.listen(PORT, () => {
    console.log(`Public Grievance and Civic Issue Reporting System server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
