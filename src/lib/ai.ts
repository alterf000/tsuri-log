import { WaterType } from '../types';

const GEMINI_KEY_STORAGE = 'tsurilog_gemini_api_key';

export function getStoredGeminiKey(): string {
  return localStorage.getItem(GEMINI_KEY_STORAGE) || '';
}

export function setStoredGeminiKey(key: string): void {
  const trimmed = key.trim();
  if (trimmed) {
    localStorage.setItem(GEMINI_KEY_STORAGE, trimmed);
  } else {
    localStorage.removeItem(GEMINI_KEY_STORAGE);
  }
}

export interface AiFishSuggestion {
  species: string;
  waterType: WaterType;
  estimatedLengthCm: number | null;
  comment: string;
}

export async function analyzeCatchPhotoWithGemini(photoDataUrl: string, apiKey: string): Promise<AiFishSuggestion> {
  const match = photoDataUrl.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!match) {
    throw new Error('画像データの形式が正しくありません');
  }
  const mimeType = match[1];
  const base64Data = match[2];

  const prompt = `あなたは日本の釣りに詳しい魚類判定アシスタントです。
この釣果写真を解析し、以下のJSON形式のみで返答してください（マークダウン記法は不要）。
{
  "species": "日本の一般的な魚種名（例: シーバス, アジ, ブラックバス, ニジマス, アオリイカ等。不明な場合は空文字）",
  "waterType": "salt または fresh（海釣りなら salt、淡水釣りなら fresh）",
  "estimatedLengthCm": 数値またはnull（背景や手・メジャーから推定できるおおよその全長cm。分からなければnull）,
  "comment": "魚の状態や特徴についての短い一言メモ（30文字以内、日本語）"
}`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inlineData: {
                  mimeType,
                  data: base64Data
                }
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.2
        }
      })
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini APIエラー (${res.status}): ${errText.slice(0, 120)}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('AIからの応答が空でした');
  }

  const parsed = JSON.parse(text);
  return {
    species: typeof parsed.species === 'string' ? parsed.species : '',
    waterType: parsed.waterType === 'fresh' ? 'fresh' : 'salt',
    estimatedLengthCm:
      typeof parsed.estimatedLengthCm === 'number' && !isNaN(parsed.estimatedLengthCm)
        ? Math.round(parsed.estimatedLengthCm)
        : null,
    comment: typeof parsed.comment === 'string' ? parsed.comment : ''
  };
}
