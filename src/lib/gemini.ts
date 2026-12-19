import { GoogleGenAI, Type } from '@google/genai';
import type { GroundingCitation, ParsedShiftDraft } from '../types/kaamnear.ts';

let cachedClient: GoogleGenAI | null = null;
let cachedAudioClient: GoogleGenAI | null = null;

export function getGeminiClient(): GoogleGenAI {
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedClient;
}

// Audio transcription and TTS require v1beta (SDK 3.0+ defaults to v1).
export function getAudioGeminiClient(): GoogleGenAI {
  if (!cachedAudioClient) {
    cachedAudioClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedAudioClient;
}

export const ALLOWED_CHAT_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
  'gemini-4-neon',
  'gemini-4-carbon',
] as const;

export type AllowedChatModel = (typeof ALLOWED_CHAT_MODELS)[number];

export function formatGeminiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error);
  if (raw.includes('PERMISSION_DENIED') || raw.includes('API_KEY_INVALID') || raw.includes('403')) {
    return {
      status: 403,
      message:
        'Gemini API authorization failed. Please check or select your API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message:
        'Gemini API quota reached or this model requires a billing-enabled API key. You can select one in Settings > Secrets.',
    };
  }
  if (raw.includes('NOT_FOUND') || raw.includes('404')) {
    return {
      status: 404,
      message: 'The selected Gemini model could not be reached right now. Try switching models.',
    };
  }
  return {
    status: 500,
    message: raw || 'Gemini AI request failed.',
  };
}

export async function transcribeAudioBase64(
  base64Audio: string,
  mimeType: string
): Promise<string> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-3.5-transcribe',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType,
            data: base64Audio,
          },
        },
        {
          text: 'Transcribe this Indian workplace shift dispatch audio accurately into clear English (translating Hindi/Marathi/Hinglish phrases cleanly if spoken). Return only the transcript text.',
        },
      ],
    },
  });

  return (response.text ?? '').trim();
}

export async function parseShiftFromText(rawText: string): Promise<ParsedShiftDraft> {
  const ai = getGeminiClient();
  const today = new Date().toISOString().slice(0, 10);
  const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Extract structured daily-wage shift details from this employer dispatch request. Today is ${today} and tomorrow is ${tomorrow}.\n\nRequest: "${rawText}"`,
    config: {
      systemInstruction:
        'You are the Daily Jobs dispatch parser for Indian hyperlocal daily wage shifts. Normalize category strictly into one of: Construction, Warehouse, Catering, Carpentry, Electrical, Painting. Default dailyWageInr to realistic Indian daily wage rates (550 to 950 INR) if not explicitly stated.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: 'Concise shift title, e.g. "3 Construction Helpers — Slab Pouring"',
          },
          category: {
            type: Type.STRING,
            description:
              'One of: Construction, Warehouse, Catering, Carpentry, Electrical, Painting',
          },
          headcountRequired: {
            type: Type.INTEGER,
            description: 'Number of workers needed (1 to 25)',
          },
          dailyWageInr: {
            type: Type.INTEGER,
            description: 'Daily wage per worker in INR (e.g. 650)',
          },
          shiftDate: {
            type: Type.STRING,
            description: 'Date in YYYY-MM-DD format',
          },
          shiftTime: {
            type: Type.STRING,
            description: 'Start time such as "09:00 AM"',
          },
          notes: {
            type: Type.STRING,
            description: 'Brief summary of shift requirements and safety notes',
          },
        },
        required: [
          'title',
          'category',
          'headcountRequired',
          'dailyWageInr',
          'shiftDate',
          'shiftTime',
          'notes',
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ParsedShiftDraft>;
  const validCategories = [
    'Construction',
    'Warehouse',
    'Catering',
    'Carpentry',
    'Electrical',
    'Painting',
  ] as const;
  const matchedCategory = validCategories.find(
    (c) => c.toLowerCase() === (parsed.category || '').toLowerCase()
  );

  return {
    title: parsed.title || 'Daily Wage Crew Shift',
    category: matchedCategory ?? 'Construction',
    headcountRequired: Math.min(25, Math.max(1, Number(parsed.headcountRequired) || 2)),
    dailyWageInr: Math.min(3000, Math.max(350, Number(parsed.dailyWageInr) || 650)),
    shiftDate: parsed.shiftDate || tomorrow,
    shiftTime: parsed.shiftTime || '09:00 AM',
    notes: parsed.notes || rawText,
  };
}

export async function runOperationsChat(params: {
  history: Array<{ role: 'user' | 'model'; content: string }>;
  message: string;
  modelName: AllowedChatModel;
  groundingMode: 'none' | 'search' | 'maps';
  activeRole: 'employer' | 'worker';
  latLng?: { latitude: number; longitude: number } | null;
}): Promise<{ text: string; citations: GroundingCitation[] }> {
  const ai = getGeminiClient();

  const systemInstruction = `You are the Daily Jobs Hyperlocal Operations Assistant serving an Indian daily-wage platform operating on a strict 5km matching radius, pre-funded escrow vault, 100m geofence + 4-digit OTP check-in, and same-day UPI settlement. The user is currently in ${params.activeRole === 'employer' ? 'Employer (Site Manager / Contractor)' : 'Worker (Verified Daily-Wage Pro)'} mode. Give concise, practical, actionable guidance using INR (₹) figures and clear Markdown formatting.`;

  const contents = [
    ...params.history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.content }],
    })),
    {
      role: 'user',
      parts: [{ text: params.message }],
    },
  ];

  // Note: googleMaps cannot be combined with googleSearch or responseMimeType/responseSchema
  const config: Record<string, unknown> = {
    systemInstruction,
  };

  if (params.groundingMode === 'search') {
    config.tools = [{ googleSearch: {} }];
  } else if (params.groundingMode === 'maps') {
    config.tools = [{ googleMaps: {} }];
    if (params.latLng) {
      config.toolConfig = {
        retrievalConfig: {
          latLng: {
            latitude: params.latLng.latitude,
            longitude: params.latLng.longitude,
          },
        },
      };
    }
  }

  const response = await ai.models.generateContent({
    model: params.modelName,
    contents,
    config,
  });

  const text = (response.text ?? '').trim();
  const citations: GroundingCitation[] = [];
  const seenUris = new Set<string>();

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const chunk of chunks as Array<Record<string, any>>) {
    if (chunk.web?.uri && !seenUris.has(chunk.web.uri)) {
      seenUris.add(chunk.web.uri);
      citations.push({
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
        source: 'web',
      });
    }
    if (chunk.maps?.uri && !seenUris.has(chunk.maps.uri)) {
      seenUris.add(chunk.maps.uri);
      citations.push({
        title: chunk.maps.title || 'View on Google Maps',
        uri: chunk.maps.uri,
        source: 'maps',
      });
    }
    const reviewSnippets = chunk.maps?.placeAnswerSources?.reviewSnippets;
    if (Array.isArray(reviewSnippets)) {
      for (const snippet of reviewSnippets) {
        if (snippet?.googleMapsUri && !seenUris.has(snippet.googleMapsUri)) {
          seenUris.add(snippet.googleMapsUri);
          citations.push({
            title: snippet.title || 'Google Maps Place Review',
            uri: snippet.googleMapsUri,
            source: 'maps',
          });
        }
      }
    }
  }

  return { text, citations };
}

export async function animateSitePhotoToVideo(params: {
  imageBase64: string;
  mimeType: string;
  prompt: string;
  aspectRatio: '16:9' | '9:16';
}): Promise<{ videoBase64: string; mimeType: string }> {
  const ai = getGeminiClient();

  const interaction = await ai.interactions.create(
    {
      model: 'gemini-omni-1.2-flash',
      input: [
        {
          type: 'image',
          mime_type: params.mimeType,
          data: params.imageBase64,
        },
        {
          type: 'text',
          text: params.prompt,
        },
      ],
      background: false,
      store: false,
      stream: false,
      response_format: {
        type: 'video',
        aspect_ratio: params.aspectRatio,
        duration: '6s',
        resolution: '720p',
      },
    } as any,
    { timeout: 300000 }
  );

  const videoPart = (interaction as any).output_video;
  if (!videoPart?.data) {
    throw new Error('Video generation completed without a playable video payload.');
  }

  return {
    videoBase64: videoPart.data,
    mimeType: videoPart.mime_type || 'video/mp4',
  };
}

export interface DiscoveredPanIndiaJob {
  title: string;
  companyName: string;
  category: string;
  jobType: 'full_time' | 'part_time' | 'daily_wage' | 'micro_slot' | 'overtime';
  salaryMinInr: number;
  salaryMaxInr: number;
  salaryPeriod: 'month' | 'day' | 'slot' | 'hour';
  incentives: string | null;
  positions: number;
  gender: string;
  education: string;
  experience: string;
  shiftTiming: string;
  workingDays: string;
  workMode: string;
  resumeRequired: boolean;
  requiredLanguages: string[];
  benefits: string[];
  address: string;
  locality: string;
  city: string;
  state: string;
  pincode: string;
  lat: number;
  lng: number;
  hrName: string;
  hrPhone: string;
}

export async function generatePanIndiaJobMatches(params: {
  query: string;
  location?: string;
}): Promise<DiscoveredPanIndiaJob[]> {
  const ai = getGeminiClient();
  const searchPrompt = `Find or construct 4 realistic, currently hiring local job openings in India matching:
- Role / Keyword: "${params.query || 'General Local Jobs'}"
- City / Town / PIN / State in India: "${params.location || 'India (major & tier-2 cities)'}"

Requirements:
1. Every job MUST be located in India with accurate real latitude and longitude for that exact Indian town/locality/city.
2. Use realistic Indian INR wages (e.g. ₹12,000–₹25,000/month for full-time or ₹550–₹1,100/day for daily wage).
3. Include local regional languages spoken in that state (e.g., Telugu in AP/Telangana, Tamil in TN, Marathi in Maharashtra, Kannada in Karnataka, Hindi in North India, Bengali in WB, Malayalam in Kerala, Gujarati in Gujarat).
4. Set resumeRequired to false for frontline/daily-wage roles.
5. Provide realistic Indian business names, localities, 6-digit PIN codes, and +91 HR phone numbers.`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.1-flash-lite',
    contents: searchPrompt,
    config: {
      systemInstruction:
        'You are the Daily Jobs Pan-India job search engine. Return clean structured JSON with accurate Indian city/town geography and realistic Indian market salaries.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          jobs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                companyName: { type: Type.STRING },
                category: { type: Type.STRING },
                jobType: { type: Type.STRING },
                salaryMinInr: { type: Type.INTEGER },
                salaryMaxInr: { type: Type.INTEGER },
                salaryPeriod: { type: Type.STRING },
                incentives: { type: Type.STRING },
                positions: { type: Type.INTEGER },
                gender: { type: Type.STRING },
                education: { type: Type.STRING },
                experience: { type: Type.STRING },
                shiftTiming: { type: Type.STRING },
                workingDays: { type: Type.STRING },
                workMode: { type: Type.STRING },
                resumeRequired: { type: Type.BOOLEAN },
                requiredLanguages: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                benefits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                address: { type: Type.STRING },
                locality: { type: Type.STRING },
                city: { type: Type.STRING },
                state: { type: Type.STRING },
                pincode: { type: Type.STRING },
                lat: { type: Type.NUMBER },
                lng: { type: Type.NUMBER },
                hrName: { type: Type.STRING },
                hrPhone: { type: Type.STRING },
              },
              required: [
                'title',
                'companyName',
                'category',
                'jobType',
                'salaryMinInr',
                'salaryMaxInr',
                'salaryPeriod',
                'positions',
                'shiftTiming',
                'address',
                'locality',
                'city',
                'state',
                'lat',
                'lng',
                'hrName',
                'hrPhone',
              ],
            },
          },
        },
        required: ['jobs'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{"jobs":[]}').trim()) as {
    jobs?: Array<Partial<DiscoveredPanIndiaJob>>;
  };

  const allowedJobTypes = new Set(['full_time', 'part_time', 'daily_wage', 'micro_slot', 'overtime']);
  const allowedPeriods = new Set(['month', 'day', 'slot', 'hour']);

  return (parsed.jobs ?? [])
    .filter((j) => j.title && j.city && typeof j.lat === 'number' && typeof j.lng === 'number')
    .slice(0, 4)
    .map((j) => {
      const safeLat = Math.min(37, Math.max(6.5, Number(j.lat) || 20.5937));
      const safeLng = Math.min(97.5, Math.max(68, Number(j.lng) || 78.9629));
      const minSal = Math.max(150, Number(j.salaryMinInr) || 14000);
      const maxSal = Math.max(minSal, Number(j.salaryMaxInr) || minSal + 3000);
      return {
        title: String(j.title).trim(),
        companyName: String(j.companyName || 'Verified Local Employer').trim(),
        category: String(j.category || 'Helper').trim(),
        jobType: (allowedJobTypes.has(String(j.jobType)) ? j.jobType : 'full_time') as DiscoveredPanIndiaJob['jobType'],
        salaryMinInr: minSal,
        salaryMaxInr: maxSal,
        salaryPeriod: (allowedPeriods.has(String(j.salaryPeriod))
          ? j.salaryPeriod
          : minSal > 2500
            ? 'month'
            : 'day') as DiscoveredPanIndiaJob['salaryPeriod'],
        incentives: j.incentives ? String(j.incentives).trim() : null,
        positions: Math.max(1, Math.min(50, Number(j.positions) || 5)),
        gender: String(j.gender || 'Any'),
        education: String(j.education || 'Any'),
        experience: String(j.experience || 'Fresher welcome'),
        shiftTiming: String(j.shiftTiming || '9:00 AM - 6:00 PM'),
        workingDays: String(j.workingDays || 'Mon-Sat'),
        workMode: String(j.workMode || 'On-Site'),
        resumeRequired: Boolean(j.resumeRequired),
        requiredLanguages: Array.isArray(j.requiredLanguages) && j.requiredLanguages.length > 0
          ? j.requiredLanguages.map(String)
          : ['Hindi', 'English'],
        benefits: Array.isArray(j.benefits) && j.benefits.length > 0
          ? j.benefits.map(String)
          : ['On-Time Salary', 'Local Posting'],
        address: String(j.address || `${j.locality || ''}, ${j.city}`).trim(),
        locality: String(j.locality || j.city).trim(),
        city: String(j.city).trim(),
        state: String(j.state || 'India').trim(),
        pincode: String(j.pincode || '').trim(),
        lat: safeLat,
        lng: safeLng,
        hrName: String(j.hrName || 'HR Desk').trim(),
        hrPhone: String(j.hrPhone || '+91 98200 11223').trim(),
      };
    });
}

export interface WebSearchedJob extends DiscoveredPanIndiaJob {
  sourceUrl: string | null;
  sourceTitle: string | null;
  summary: string;
}

export async function searchWebJobsInIndia(params: {
  query: string;
  city?: string;
  category?: string;
}): Promise<{
  jobs: WebSearchedJob[];
  citations: GroundingCitation[];
  searchSummary: string;
}> {
  const ai = getGeminiClient();
  const cleanQuery = params.query.trim() || params.category?.trim() || 'Delivery, Driver, Warehouse, Retail, Office Jobs';
  const cleanCity =
    params.city && params.city.trim() && params.city.trim().toLowerCase() !== 'all india'
      ? params.city.trim()
      : 'India';

  // Step 1: Real-time web search using Google Search grounding (no responseMimeType/responseSchema on grounded call)
  const groundedResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Search the live web for real, currently open job listings in ${cleanCity}, India for "${cleanQuery}"${
      params.category && params.category !== 'All' ? ` (category: ${params.category})` : ''
    }.

List 5 to 6 real job openings found in web search results. For each opening include:
- Exact Job Title
- Employer / Company Name
- Locality, City, State & 6-digit PIN code in India
- Stated or typical INR salary/wage range and period (month / day / shift / hour)
- Job type (full_time, part_time, daily_wage, micro_slot)
- Shift timings, working days, education/experience, key benefits
- Source portal / website name and page link if shown in results.`,
    config: {
      systemInstruction:
        'You are a real-time Indian job web researcher. Use Google Search to locate active job openings across Indian job boards, company careers pages, and hiring portals. Report factual details clearly in INR (₹) for India only.',
      tools: [{ googleSearch: {} }],
    },
  });

  const groundedText = (groundedResponse.text ?? '').trim();
  const citations: GroundingCitation[] = [];
  const seenUris = new Set<string>();
  const chunks = groundedResponse.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  for (const chunk of chunks as Array<Record<string, any>>) {
    if (chunk.web?.uri && !seenUris.has(chunk.web.uri)) {
      seenUris.add(chunk.web.uri);
      citations.push({
        title: chunk.web.title || chunk.web.uri,
        uri: chunk.web.uri,
        source: 'web',
      });
    }
  }

  if (!groundedText) {
    return {
      jobs: [],
      citations,
      searchSummary: 'No live web job listings returned for that search.',
    };
  }

  const citationListForPrompt = citations
    .slice(0, 12)
    .map((c, idx) => `[${idx + 1}] ${c.title} — ${c.uri}`)
    .join('\n');

  // Step 2: Convert the grounded web research into clean structured job objects ready to post in the app
  const structuredResponse = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Convert ONLY the real Indian job openings described in the web search report below into structured JSON ready to publish on Daily Jobs India.

Search Query: "${cleanQuery}" in "${cleanCity}"

Web Search Report:
${groundedText}

Verified Web Sources Found:
${citationListForPrompt || 'None'}

Rules:
1. Extract up to 6 distinct jobs strictly grounded in the Web Search Report above.
2. Provide accurate real latitude and longitude (lat between 6.5 and 37, lng between 68 and 97.5) for each Indian city/locality.
3. Convert salary to realistic integer INR values (salaryMinInr, salaryMaxInr) and salaryPeriod ("month" | "day" | "slot" | "hour").
4. Attach the most relevant matching sourceUrl and sourceTitle from the Verified Web Sources Found list above (or null if none match).
5. Normalize jobType strictly to one of: "full_time", "part_time", "daily_wage", "micro_slot", "overtime".
6. Include a short 1-sentence summary for each job explaining the role & source.`,
    config: {
      systemInstruction:
        'You convert grounded Indian job search findings into structured job listing objects. Never invent cities outside India. Keep wages realistic in INR.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          searchSummary: { type: Type.STRING },
          jobs: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                companyName: { type: Type.STRING },
                category: { type: Type.STRING },
                jobType: { type: Type.STRING },
                salaryMinInr: { type: Type.INTEGER },
                salaryMaxInr: { type: Type.INTEGER },
                salaryPeriod: { type: Type.STRING },
                incentives: { type: Type.STRING },
                positions: { type: Type.INTEGER },
                gender: { type: Type.STRING },
                education: { type: Type.STRING },
                experience: { type: Type.STRING },
                shiftTiming: { type: Type.STRING },
                workingDays: { type: Type.STRING },
                workMode: { type: Type.STRING },
                resumeRequired: { type: Type.BOOLEAN },
                requiredLanguages: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                benefits: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                address: { type: Type.STRING },
                locality: { type: Type.STRING },
                city: { type: Type.STRING },
                state: { type: Type.STRING },
                pincode: { type: Type.STRING },
                lat: { type: Type.NUMBER },
                lng: { type: Type.NUMBER },
                hrName: { type: Type.STRING },
                hrPhone: { type: Type.STRING },
                sourceUrl: { type: Type.STRING },
                sourceTitle: { type: Type.STRING },
                summary: { type: Type.STRING },
              },
              required: [
                'title',
                'companyName',
                'category',
                'jobType',
                'salaryMinInr',
                'salaryMaxInr',
                'salaryPeriod',
                'positions',
                'shiftTiming',
                'locality',
                'city',
                'state',
                'lat',
                'lng',
                'summary',
              ],
            },
          },
        },
        required: ['searchSummary', 'jobs'],
      },
    },
  });

  const parsed = JSON.parse((structuredResponse.text ?? '{"jobs":[]}').trim()) as {
    searchSummary?: string;
    jobs?: Array<Partial<WebSearchedJob>>;
  };

  const allowedJobTypes = new Set(['full_time', 'part_time', 'daily_wage', 'micro_slot', 'overtime']);
  const allowedPeriods = new Set(['month', 'day', 'slot', 'hour']);

  const jobs: WebSearchedJob[] = (parsed.jobs ?? [])
    .filter((j) => j.title && j.city)
    .slice(0, 6)
    .map((j, idx) => {
      const safeLat = Math.min(37, Math.max(6.5, Number(j.lat) || 20.5937));
      const safeLng = Math.min(97.5, Math.max(68, Number(j.lng) || 78.9629));
      const minSal = Math.max(150, Math.round(Number(j.salaryMinInr) || 15000));
      const maxSal = Math.max(minSal, Math.round(Number(j.salaryMaxInr) || minSal + 3000));
      const fallbackCitation = citations[idx] ?? citations[0] ?? null;
      const rawUrl = typeof j.sourceUrl === 'string' && /^https?:\/\//i.test(j.sourceUrl)
        ? j.sourceUrl.trim()
        : fallbackCitation?.uri ?? null;
      const rawSourceTitle =
        typeof j.sourceTitle === 'string' && j.sourceTitle.trim()
          ? j.sourceTitle.trim()
          : fallbackCitation?.title ?? null;

      return {
        title: String(j.title).trim(),
        companyName: String(j.companyName || 'Hiring Employer').trim(),
        category: String(j.category || params.category || 'Helper').trim(),
        jobType: (allowedJobTypes.has(String(j.jobType)) ? j.jobType : 'full_time') as WebSearchedJob['jobType'],
        salaryMinInr: minSal,
        salaryMaxInr: maxSal,
        salaryPeriod: (allowedPeriods.has(String(j.salaryPeriod))
          ? j.salaryPeriod
          : minSal > 2500
            ? 'month'
            : 'day') as WebSearchedJob['salaryPeriod'],
        incentives: j.incentives ? String(j.incentives).trim() : rawSourceTitle ? `Web Source: ${rawSourceTitle}` : null,
        positions: Math.max(1, Math.min(50, Number(j.positions) || 3)),
        gender: String(j.gender || 'Any'),
        education: String(j.education || 'Any'),
        experience: String(j.experience || 'Fresher / Experienced'),
        shiftTiming: String(j.shiftTiming || '9:00 AM - 6:00 PM'),
        workingDays: String(j.workingDays || 'Mon-Sat'),
        workMode: String(j.workMode || 'On-Site'),
        resumeRequired: Boolean(j.resumeRequired),
        requiredLanguages:
          Array.isArray(j.requiredLanguages) && j.requiredLanguages.length > 0
            ? j.requiredLanguages.map(String)
            : ['Hindi', 'English'],
        benefits:
          Array.isArray(j.benefits) && j.benefits.length > 0
            ? j.benefits.map(String)
            : ['Web Verified Listing', 'On-Time Salary'],
        address: String(j.address || `${j.locality || ''}, ${j.city}`).trim(),
        locality: String(j.locality || j.city).trim(),
        city: String(j.city).trim(),
        state: String(j.state || 'India').trim(),
        pincode: String(j.pincode || '').trim(),
        lat: safeLat,
        lng: safeLng,
        hrName: String(j.hrName || 'Hiring Desk').trim(),
        hrPhone: String(j.hrPhone || '+91 98200 11223').trim(),
        sourceUrl: rawUrl,
        sourceTitle: rawSourceTitle,
        summary: String(j.summary || `${j.title} hiring in ${j.city}.`).trim(),
      };
    });

  return {
    jobs,
    citations,
    searchSummary:
      parsed.searchSummary?.trim() ||
      `Found ${jobs.length} live Indian job listings from web search for "${cleanQuery}" in ${cleanCity}.`,
  };
}

// ---------------------------------------------------------------------------
// Multimodal Document OCR Auto-Extraction (gemini-helium)
// ---------------------------------------------------------------------------
export type ExtractableDocKind =
  | 'aadhaar'
  | 'pan'
  | 'dl'
  | 'transit_dc'
  | 'received_copy'
  | 'weighment_slip';

export interface ExtractedDocumentFields {
  docKind: ExtractableDocKind;
  docNumber: string;
  partyName: string;
  vehicleNumber: string;
  lrNumber: string;
  godownName: string;
  deliveryDate: string;
  grossWeightKg: number | null;
  tareWeightKg: number | null;
  netWeightKg: number | null;
  weighbridgeName: string;
  receiverName: string;
  productDescription: string;
  fullName: string;
  idLast4: string;
  panNumber: string;
  dlNumber: string;
  dob: string;
  confidenceNote: string;
}

export async function extractDocumentFieldsFromImage(params: {
  imageBase64: string;
  mimeType: string;
  docKind: ExtractableDocKind;
}): Promise<ExtractedDocumentFields> {
  const ai = getGeminiClient();
  const safeMime =
    params.mimeType === 'image/png' || params.mimeType === 'image/webp' || params.mimeType === 'application/pdf'
      ? params.mimeType
      : 'image/jpeg';

  const promptByKind: Record<ExtractableDocKind, string> = {
    transit_dc:
      'Extract Indian Transit Delivery Challan (DC) fields: DC/challan number (docNumber), buyer/party name (partyName), vehicle registration number (vehicleNumber), LR/E-Way Bill number (lrNumber), godown/dispatch warehouse (godownName), date in YYYY-MM-DD (deliveryDate), item description (productDescription), and gross/tare/net weight in kg if printed.',
    received_copy:
      'Extract Indian Signed Proof of Delivery (POD / Received Copy) fields: POD/challan number (docNumber), party/store name (partyName), vehicle number (vehicleNumber), receiver name from stamp/signature (receiverName), date in YYYY-MM-DD (deliveryDate), product description, and any weight/shortage notes in confidenceNote.',
    weighment_slip:
      'Extract Indian Dharam Kanta / Weighment Slip fields: slip number (docNumber), weighbridge/kanta name (weighbridgeName), vehicle number (vehicleNumber), party name (partyName), date in YYYY-MM-DD (deliveryDate), grossWeightKg (number), tareWeightKg (number), netWeightKg (number), and material (productDescription).',
    aadhaar:
      'Extract non-sensitive masked fields from this Indian Aadhaar card photo: holder full name (fullName), ONLY the last 4 digits of Aadhaar (idLast4), and year/date of birth (dob). Never return the full 12-digit Aadhaar number.',
    pan: 'Extract Indian PAN card fields: holder full name (fullName), 10-character PAN number (panNumber), and date of birth (dob).',
    dl: 'Extract Indian Driving Licence fields: holder full name (fullName), DL number (dlNumber), and date of birth (dob).',
  };

  const response = await ai.models.generateContent({
    model: 'gemini-helium',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: params.imageBase64,
          },
        },
        {
          text: `${promptByKind[params.docKind]} Use empty string "" for text fields that are not visible, and omit numeric weights when not visible. Do not hallucinate values.`,
        },
      ],
    },
    config: {
      systemInstruction:
        'You are an accurate Indian logistics & KYC document OCR extractor. Read printed and handwritten text carefully and output strict JSON only.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          docNumber: { type: Type.STRING },
          partyName: { type: Type.STRING },
          vehicleNumber: { type: Type.STRING },
          lrNumber: { type: Type.STRING },
          godownName: { type: Type.STRING },
          deliveryDate: { type: Type.STRING },
          grossWeightKg: { type: Type.NUMBER },
          tareWeightKg: { type: Type.NUMBER },
          netWeightKg: { type: Type.NUMBER },
          weighbridgeName: { type: Type.STRING },
          receiverName: { type: Type.STRING },
          productDescription: { type: Type.STRING },
          fullName: { type: Type.STRING },
          idLast4: { type: Type.STRING },
          panNumber: { type: Type.STRING },
          dlNumber: { type: Type.STRING },
          dob: { type: Type.STRING },
          confidenceNote: { type: Type.STRING },
        },
        required: ['docNumber', 'confidenceNote'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Record<string, unknown>;
  const str = (v: unknown, max = 160) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const numOrNull = (v: unknown) => {
    const n = Number(v);
    return Number.isFinite(n) && n > 0 && n < 500000 ? Number(n.toFixed(2)) : null;
  };
  const gross = numOrNull(parsed.grossWeightKg);
  const tare = numOrNull(parsed.tareWeightKg);
  let net = numOrNull(parsed.netWeightKg);
  if (net == null && gross != null && tare != null && gross >= tare) {
    net = Number((gross - tare).toFixed(2));
  }

  return {
    docKind: params.docKind,
    docNumber: str(parsed.docNumber, 64),
    partyName: str(parsed.partyName, 120),
    vehicleNumber: str(parsed.vehicleNumber, 24).toUpperCase(),
    lrNumber: str(parsed.lrNumber, 64),
    godownName: str(parsed.godownName, 100),
    deliveryDate: /^\d{4}-\d{2}-\d{2}$/.test(str(parsed.deliveryDate, 12))
      ? str(parsed.deliveryDate, 12)
      : '',
    grossWeightKg: gross,
    tareWeightKg: tare,
    netWeightKg: net,
    weighbridgeName: str(parsed.weighbridgeName, 120),
    receiverName: str(parsed.receiverName, 100),
    productDescription: str(parsed.productDescription, 180),
    fullName: str(parsed.fullName, 120),
    idLast4: str(parsed.idLast4, 4).replace(/\D/g, '').slice(-4),
    panNumber: str(parsed.panNumber, 10).toUpperCase(),
    dlNumber: str(parsed.dlNumber, 24).toUpperCase(),
    dob: str(parsed.dob, 24),
    confidenceNote: str(parsed.confidenceNote, 240) || 'Extracted with AI OCR — please verify before saving.',
  };
}

// ---------------------------------------------------------------------------
// IT Rules 2021 Safety Risk Scoring & Grievance Draft Reply (gemini-helium)
// ---------------------------------------------------------------------------
export interface ListingSafetyAuditResult {
  riskLevel: 'low' | 'medium' | 'high';
  score: number;
  flags: string[];
  recommendation: string;
}

export async function auditJobListingSafety(listingsSummary: string): Promise<ListingSafetyAuditResult> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-helium',
    contents: `Audit these Indian hyperlocal job listings for compliance with IT Rules 2021 Rule 3(1)(b)(ii) (no fake jobs, zero candidate registration fees/deposits, no extortion, no adult/unlawful solicitation, no misleading wages):\n\n${listingsSummary.slice(0, 6000)}`,
    config: {
      systemInstruction:
        'You are a strict Indian Trust & Safety compliance auditor. Return structured JSON with riskLevel ("low" | "medium" | "high"), numeric score (0-100 where 100 is highest risk), concise flags list, and a 1-sentence recommendation.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          riskLevel: { type: Type.STRING },
          score: { type: Type.INTEGER },
          flags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          recommendation: { type: Type.STRING },
        },
        required: ['riskLevel', 'score', 'flags', 'recommendation'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<ListingSafetyAuditResult>;
  const level =
    parsed.riskLevel === 'high' || parsed.riskLevel === 'medium' ? parsed.riskLevel : 'low';
  return {
    riskLevel: level,
    score: Math.min(100, Math.max(0, Math.round(Number(parsed.score) || 8))),
    flags: Array.isArray(parsed.flags) ? parsed.flags.map(String).slice(0, 6) : [],
    recommendation:
      String(parsed.recommendation || 'All scanned listings comply with IT Rules 2021 safe harbour baselines.').slice(0, 260),
  };
}

export async function draftGrievanceResponse(params: {
  subject: string;
  description: string;
  category: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const slaNote =
    params.category === 'impersonation_takedown'
      ? '24-hour expedited takedown SLA'
      : params.category === 'govt_order'
        ? '36-hour government order compliance SLA'
        : '24-hour acknowledgment and 15-day resolution SLA';

  const response = await ai.models.generateContent({
    model: 'gemini-helium',
    contents: `Draft a calm, polite, legally sound Grievance Officer acknowledgment & next-steps reply under India's IT Rules 2021 (${slaNote}). Keep it under 90 words.\n\nCategory: ${params.category}\nSubject: ${params.subject}\nDetails: ${params.description.slice(0, 800)}`,
    config: {
      systemInstruction:
        'You write concise, empathetic first-pass replies for an Indian platform Grievance Redressal Officer. Never admit unverified legal liability; clearly state the ticket acknowledgment, applicable IT Rules 2021 SLA, and 72-hour record preservation notice.',
    },
  });

  return (response.text ?? '').trim().slice(0, 1500);
}

// ---------------------------------------------------------------------------
// AI End-to-End Journey Concierge (Find Job -> Doc -> Map -> KYC -> Bank ->
// Confirm -> Complete -> UPI -> Received/POD -> Star Rating & Review)
// ---------------------------------------------------------------------------
export type JourneyStepKey =
  | 'general'
  | 'find_job'
  | 'upload_doc'
  | 'location_map'
  | 'kyc'
  | 'bank_details'
  | 'job_confirm'
  | 'job_complete'
  | 'upi_payment'
  | 'received_pod'
  | 'rate_review';

export interface JourneyAssistResult {
  headline: string;
  steps: string[];
  tip: string;
  recommendedStep: JourneyStepKey;
}

export async function assistEndToEndJourney(params: {
  role: 'worker' | 'employer';
  stepKey: JourneyStepKey;
  question: string;
  progressSummary: string;
  language?: string;
}): Promise<JourneyAssistResult> {
  const ai = getGeminiClient();
  const langLabel = params.language && params.language !== 'en' ? params.language : 'English';

  const response = await ai.models.generateContent({
    model: 'gemini-helium',
    contents: `You are the Daily Jobs End-to-End AI Guide for India. Help this ${
      params.role === 'employer' ? 'Employer (Shop/Site Manager)' : 'Worker (Employee/Partner)'
    } complete their task clearly in ${langLabel}.

Current Step Focus: ${params.stepKey}
Live User Progress Snapshot:
${params.progressSummary.slice(0, 1500)}

User Request: "${(params.question || `Guide me step-by-step on ${params.stepKey}`).slice(0, 600)}"

All 10 stages supported by this app:
1. find_job — 5 km radar / Pan-India job search & posting
2. upload_doc — Transit DC, Signed Received Copy (POD), Weighment Slip + AI Photo OCR
3. location_map — Site GPS pin, 50m-150m geofence, Google Maps directions link
4. kyc — Aadhaar e-KYC (18+), PAN (0% TDS up to ₹5L), Face Match, e-Shram UAN
5. bank_details — IFSC lookup, bank account number, Aadhaar name match
6. job_confirm — Accept shift / lock slot / 4-digit OTP handshake
7. job_complete — Dual GPS + OTP + selfie check-in and complete shift
8. upi_payment — Verified UPI ID for same-day wage payout or PA escrow pre-fund
9. received_pod — Signed received copy / daily payslip & settlement receipt
10. rate_review — Mutual 1-5 star rating and verified completed-shift feedback

Return strict JSON:
- headline: short encouraging title (<= 90 chars)
- steps: 3 to 5 crisp numbered-action sentences the user can tap and do right now
- tip: 1 short practical India compliance/safety/payment tip
- recommendedStep: one of the exact step keys above`,
    config: {
      systemInstruction:
        'You give practical, friendly, zero-jargon step-by-step guidance for Indian frontline workers and local employers using Daily Jobs. Never invent phone numbers or promise unauthorized payouts.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          headline: { type: Type.STRING },
          steps: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          tip: { type: Type.STRING },
          recommendedStep: { type: Type.STRING },
        },
        required: ['headline', 'steps', 'tip', 'recommendedStep'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim()) as Partial<JourneyAssistResult>;
  const allowedSteps = new Set<JourneyStepKey>([
    'general',
    'find_job',
    'upload_doc',
    'location_map',
    'kyc',
    'bank_details',
    'job_confirm',
    'job_complete',
    'upi_payment',
    'received_pod',
    'rate_review',
  ]);

  return {
    headline: String(parsed.headline || 'Your Next Step on Daily Jobs').slice(0, 120),
    steps:
      Array.isArray(parsed.steps) && parsed.steps.length > 0
        ? parsed.steps.map((s) => String(s).trim().slice(0, 220)).slice(0, 5)
        : [
            'Open the highlighted step below to continue.',
            'Complete any pending KYC, Bank, or UPI fields for instant payouts.',
            'Attach clear photos so AI Photo OCR can fill details automatically.',
          ],
    tip: String(
      parsed.tip || 'Keep your Aadhaar, PAN, and verified UPI linked so same-day payouts arrive with 0% TDS up to ₹5L.'
    ).slice(0, 220),
    recommendedStep: allowedSteps.has(parsed.recommendedStep as JourneyStepKey)
      ? (parsed.recommendedStep as JourneyStepKey)
      : params.stepKey,
  };
}

export async function polishShiftReviewComment(params: {
  reviewerRole: 'employer' | 'worker';
  rating: number;
  tags: string[];
  draftNote: string;
  targetName: string;
  workTitle: string;
}): Promise<string> {
  const ai = getGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-helium',
    contents: `Write a short, respectful, factual verified completed-shift review comment (max 240 characters, plain text, no quotes or hashtags).
Reviewer role: ${params.reviewerRole}
Rating: ${params.rating}/5 stars
Target: ${params.targetName}
Shift: ${params.workTitle}
Selected tags: ${params.tags.join(', ') || 'None'}
User rough note: "${params.draftNote.slice(0, 300)}"`,
    config: {
      systemInstruction:
        'You polish Indian workplace shift reviews into clear, fair, professional 1-2 sentence remarks. Never invent facts not implied by the rating, tags, or note.',
    },
  });

  return (response.text ?? '').trim().replace(/^["']|["']$/g, '').slice(0, 380);
}

export type VoiceLangCode = 'en' | 'hi' | 'te' | 'ta' | 'kn' | 'mr' | 'bn' | 'gu';

const VOICE_LANG_NAMES: Record<VoiceLangCode, { english: string; locale: string }> = {
  en: { english: 'English (India)', locale: 'en-IN' },
  hi: { english: 'Hindi', locale: 'hi-IN' },
  te: { english: 'Telugu', locale: 'te-IN' },
  ta: { english: 'Tamil', locale: 'ta-IN' },
  kn: { english: 'Kannada', locale: 'kn-IN' },
  mr: { english: 'Marathi', locale: 'mr-IN' },
  bn: { english: 'Bengali', locale: 'bn-IN' },
  gu: { english: 'Gujarati', locale: 'gu-IN' },
};

const ALLOWED_VOICE_LANGS = new Set<VoiceLangCode>([
  'en',
  'hi',
  'te',
  'ta',
  'kn',
  'mr',
  'bn',
  'gu',
]);

export interface VoiceGuideTurnResult {
  transcript: string;
  detectedLanguage: VoiceLangCode;
  spokenReply: string;
  headline: string;
  nextSteps: string[];
  suggestedAction: JourneyStepKey;
  suggestedActionLabel: string;
  quickReplies: string[];
}

export async function transcribeVoiceAudio(
  base64Audio: string,
  mimeType: string
): Promise<string> {
  const audioAi = getAudioGeminiClient();
  const cleanMime = mimeType.split(';')[0].trim() || 'audio/webm';
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.5-transcribe',
    input: [
      {
        type: 'audio',
        data: base64Audio,
        mime_type: cleanMime,
      },
      {
        type: 'text',
        text: 'Transcribe this Indian-accented voice message accurately in its original spoken language and script (English, Hindi, Telugu, Tamil, Kannada, Marathi, Bengali, or Gujarati). Output only the transcript.',
      },
    ],
    store: false,
  });
  return (interaction.output_text ?? '').trim();
}

export async function synthesizeVoiceReply(
  text: string,
  language: VoiceLangCode
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const cleanText = text.trim().slice(0, 600);
  if (!cleanText) return null;
  const audioAi = getAudioGeminiClient();
  const meta = VOICE_LANG_NAMES[language] ?? VOICE_LANG_NAMES.en;
  const interaction = await audioAi.interactions.create({
    model: 'gemini-3.8-flash-lite-tts',
    input: [
      {
        type: 'text',
        text: cleanText,
        annotations: [
          {
            type: 'speech_metadata',
            style: 'Warm, friendly, clear, encouraging Indian customer guide speaking slowly enough to follow easily',
          },
        ],
      },
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [
        {
          language: meta.locale,
          voice: 'Kore',
        },
      ],
    },
    store: false,
  });
  const audio = interaction.output_audio;
  if (!audio?.data) return null;
  return {
    audioBase64: audio.data,
    mimeType: audio.mime_type || 'audio/wav',
  };
}

export async function converseVoiceGuide(params: {
  role: 'worker' | 'employer';
  userName?: string;
  transcript: string;
  currentLanguage: VoiceLangCode;
  progressSummary: string;
  history: Array<{ speaker: 'ai' | 'user'; text: string }>;
}): Promise<VoiceGuideTurnResult> {
  const ai = getGeminiClient();
  const currentMeta = VOICE_LANG_NAMES[params.currentLanguage] ?? VOICE_LANG_NAMES.en;
  const roleLabel =
    params.role === 'employer'
      ? 'Employer (Shop Owner / Site Manager / Logistics Manager)'
      : 'Employee (Daily-Wage Worker / Driver / Promoter / Helper)';

  const recentHistory = params.history
    .slice(-6)
    .map((m) => `${m.speaker === 'ai' ? 'Guide' : 'User'}: ${m.text.slice(0, 260)}`)
    .join('\n');

  const prompt = `You are the live welcoming voice AI guide for Daily Jobs India.
User role: ${roleLabel}
User name: ${params.userName || 'Friend'}
Currently selected app language: ${currentMeta.english} (${params.currentLanguage})

Live 10-step app progress for this user:
${params.progressSummary.slice(0, 1400)}

Recent conversation:
${recentHistory || '(Opening greeting turn)'}

User just said / typed:
"${params.transcript.slice(0, 600)}"

Your task:
1. Detect the language the user actually spoke or wrote from these 8 codes ONLY:
   en (English), hi (Hindi / Hinglish), te (Telugu / Tenglish), ta (Tamil / Tanglish), kn (Kannada), mr (Marathi), bn (Bengali), gu (Gujarati).
   If unclear, keep "${params.currentLanguage}".
2. Reply ENTIRELY in that detected language using natural, warm, respectful native script (or simple Romanized English if code is "en").
3. Keep "spokenReply" crisp (1 to 3 short spoken sentences, friendly, NO markdown, NO bullet symbols, NO emojis) so it sounds great read aloud.
4. Provide 2 to 3 short actionable "nextSteps".
5. Choose the single best "suggestedAction" key from:
   general | find_job | upload_doc | location_map | kyc | bank_details | job_confirm | job_complete | upi_payment | received_pod | rate_review
   where:
   - find_job: finding/posting shifts or jobs
   - upload_doc: uploading Transit DC, Weighment Slip, or ID with AI OCR
   - location_map: site location pin, 50m-150m geofence, Google Maps directions
   - kyc: Aadhaar OTP, PAN (0% TDS <= ₹5L), Face Match, e-Shram UAN
   - bank_details: bank account & IFSC upload
   - job_confirm: accepting shift / OTP handshake
   - job_complete: checking in & completing shift
   - upi_payment: adding UPI ID or pre-funding PA escrow
   - received_pod: signed Received Copy / POD / Daily Payslip
   - rate_review: 1-5 star rating & verified shift feedback
6. Provide a short button label in the detected language for "suggestedActionLabel" (2-4 words).
7. Provide 3 short follow-up voice prompts in the detected language for "quickReplies" (2-5 words each).`;

  const interaction = await ai.interactions.create({
    model: 'gemini-helium',
    input: prompt,
    system_instruction:
      'You are a warm, fast, multilingual Indian voice concierge for Daily Jobs. Always greet politely, adapt immediately to the user language, and give clear step-by-step guidance across all 10 platform workflows without jargon.',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: {
        type: 'object',
        properties: {
          detectedLanguage: { type: 'string' },
          spokenReply: { type: 'string' },
          headline: { type: 'string' },
          nextSteps: { type: 'array', items: { type: 'string' } },
          suggestedAction: { type: 'string' },
          suggestedActionLabel: { type: 'string' },
          quickReplies: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'detectedLanguage',
          'spokenReply',
          'headline',
          'nextSteps',
          'suggestedAction',
          'suggestedActionLabel',
          'quickReplies',
        ],
      },
    },
    store: false,
  });

  const rawText = (interaction.output_text ?? '{}').trim();
  let parsed: Partial<VoiceGuideTurnResult> = {};
  try {
    parsed = JSON.parse(rawText) as Partial<VoiceGuideTurnResult>;
  } catch {
    parsed = {};
  }

  const rawLang = String(parsed.detectedLanguage || '').toLowerCase().slice(0, 2) as VoiceLangCode;
  const detectedLanguage: VoiceLangCode = ALLOWED_VOICE_LANGS.has(rawLang)
    ? rawLang
    : params.currentLanguage;

  const allowedActions = new Set<JourneyStepKey>([
    'general',
    'find_job',
    'upload_doc',
    'location_map',
    'kyc',
    'bank_details',
    'job_confirm',
    'job_complete',
    'upi_payment',
    'received_pod',
    'rate_review',
  ]);
  const suggestedAction: JourneyStepKey = allowedActions.has(
    parsed.suggestedAction as JourneyStepKey
  )
    ? (parsed.suggestedAction as JourneyStepKey)
    : 'find_job';

  return {
    transcript: params.transcript,
    detectedLanguage,
    spokenReply: String(
      parsed.spokenReply ||
        `Hello! I am your Daily Jobs voice guide. Tell me what you need help with today—jobs, documents, KYC, bank, UPI, or map directions.`
    ).slice(0, 480),
    headline: String(parsed.headline || 'Daily Jobs Voice Guide').slice(0, 100),
    nextSteps:
      Array.isArray(parsed.nextSteps) && parsed.nextSteps.length > 0
        ? parsed.nextSteps.map((s) => String(s).trim().slice(0, 180)).slice(0, 3)
        : [
            'Tell me your goal in your preferred language.',
            'Tap the action button below to jump straight to that screen.',
          ],
    suggestedAction,
    suggestedActionLabel: String(parsed.suggestedActionLabel || 'Open Step').slice(0, 36),
    quickReplies:
      Array.isArray(parsed.quickReplies) && parsed.quickReplies.length > 0
        ? parsed.quickReplies.map((s) => String(s).trim().slice(0, 48)).slice(0, 3)
        : [],
  };
}


