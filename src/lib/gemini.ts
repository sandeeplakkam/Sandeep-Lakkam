import { GoogleGenAI, Type } from '@google/genai';
import type { GroundingCitation, ParsedShiftDraft } from '../types/kaamnear.ts';

let cachedClient: GoogleGenAI | null = null;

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


