import { saveBinaryImageToStorage } from './mediaStorageService';

export type AiDressView = 'front' | 'back';
export type AiDressStyle = 'GHOST_3D' | 'HANGER_3D';

export interface GeneratedCatalogAsset {
  fileId: string;
  url: string;
  angle: AiDressView;
  isPrimary: boolean;
  size: number;
  mimeType: string;
  storageType: string;
  checksum: string;
}

const IMAGE_MODELS = [
  process.env.GEMINI_IMAGE_MODEL || 'gemini-3.1-flash-image',
  'gemini-2.5-flash-image',
];

function buildDressEditPrompt(
  view: AiDressView,
  style: AiDressStyle,
  garmentType: string,
  customPrompt: string
): string {
  const garmentLabel = garmentType.trim() || 'Indian ethnic dress / garment';
  const viewInstruction =
    view === 'front'
      ? 'Generate the FRONT VIEW of this exact garment.'
      : 'Generate the matching BACK VIEW of this exact garment (showing realistic matching back neckline, back fabric pattern, border, sleeves, and tailoring finish consistent with the front of this garment).';

  const presentationInstruction =
    style === 'HANGER_3D'
      ? 'Display the garment hanging naturally on a sleek dark wooden boutique hanger with a brushed champagne-gold hook, centered straight-on in 3D volumetric form against a clean, seamless soft warm ivory studio background (#FAF6F0) with soft diffused fashion studio lighting and gentle natural shadow.'
      : 'Display the garment as a high-end 3D invisible ghost-mannequin e-commerce studio photograph — completely remove the person, face, head, skin, arms, hands, legs, jewelry, and original background, keeping the garment in natural lifelike 3D worn shape with crisp volumetric folds, hollow neckline interior depth, centered straight-on against a clean seamless soft warm ivory studio background (#FAF6F0) with soft diffused fashion studio lighting.';

  const extra = customPrompt.trim() ? ` Additional styling detail: ${customPrompt.trim()}.` : '';

  return [
    `You are a luxury fashion e-commerce photo retouching studio for Giriraj City Garments.`,
    `Task: Extract the ${garmentLabel} from the uploaded photo and completely remove the person wearing it and the original background.`,
    viewInstruction,
    presentationInstruction,
    `STRICT FIDELITY RULES: Preserve the exact fabric color, embroidery, zari work, print motif, border, sleeve length, and silhouette of the original garment. Do NOT add watermarks, text, logos, mannequins, or human body parts. Output a crisp, vertical 4:5 luxury catalogue studio photograph.`,
    extra,
  ]
    .filter(Boolean)
    .join(' ');
}

async function callGeminiImageEdit(
  imageBase64: string,
  inputMimeType: string,
  prompt: string
): Promise<{ buffer: Buffer; mimeType: string; modelUsed: string }> {
  const apiKey = String(process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) {
    throw new Error('GOOGLE_API_KEY / GEMINI_API_KEY is not configured on the server.');
  }

  let lastError = 'Gemini image generation failed.';

  for (const model of IMAGE_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        generationConfig: {
          responseModalities: ['IMAGE', 'TEXT'],
        },
        contents: [
          {
            parts: [
              { text: prompt },
              {
                inline_data: {
                  mime_type: inputMimeType || 'image/jpeg',
                  data: imageBase64,
                },
              },
            ],
          },
        ],
      }),
    });

    const json: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      lastError = json?.error?.message || `Gemini HTTP ${res.status}`;
      if (res.status === 404 || res.status === 429 || res.status >= 500) {
        continue;
      }
      throw new Error(lastError);
    }

    const parts: any[] = json?.candidates?.[0]?.content?.parts || [];
    const imgPart = parts.find((p) => p?.inlineData?.data || p?.inline_data?.data);
    const inline = imgPart?.inlineData || imgPart?.inline_data;
    if (inline?.data) {
      const mimeType = String(inline.mimeType || inline.mime_type || 'image/png');
      return {
        buffer: Buffer.from(inline.data, 'base64'),
        mimeType,
        modelUsed: model,
      };
    }

    const textFeedback = parts.map((p) => p?.text).filter(Boolean).join(' ').trim();
    lastError = textFeedback || `Model ${model} did not return an image.`;
  }

  throw new Error(lastError);
}

export async function generate3DCatalogDressViews(params: {
  inputBuffer: Buffer;
  inputMimeType: string;
  originalFilename: string;
  mode: 'BOTH' | 'FRONT' | 'BACK';
  style: AiDressStyle;
  garmentType: string;
  customPrompt: string;
  uploadedBy: string;
  branchId: string;
}): Promise<{ files: GeneratedCatalogAsset[]; modelUsed: string }> {
  const imageBase64 = params.inputBuffer.toString('base64');
  const views: AiDressView[] =
    params.mode === 'FRONT' ? ['front'] : params.mode === 'BACK' ? ['back'] : ['front', 'back'];

  const results = await Promise.all(
    views.map(async (view) => {
      const prompt = buildDressEditPrompt(view, params.style, params.garmentType, params.customPrompt);
      const generated = await callGeminiImageEdit(imageBase64, params.inputMimeType, prompt);
      const ext = generated.mimeType.includes('webp')
        ? 'webp'
        : generated.mimeType.includes('jpeg') || generated.mimeType.includes('jpg')
          ? 'jpg'
          : 'png';
      const baseSlug = (params.garmentType || 'dress')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 24) || 'dress';

      const saved = await saveBinaryImageToStorage({
        buffer: generated.buffer,
        originalFilename: `ai-3d-${baseSlug}-${view}-${Date.now()}.${ext}`,
        declaredMimeType: generated.mimeType,
        uploadedBy: params.uploadedBy,
        branchId: params.branchId,
        category: 'CATALOG_PRODUCT',
        title: `AI 3D ${view.toUpperCase()} — ${params.garmentType || 'Catalogue Dress'}`,
        notes: `Gemini AI 3D ${params.style} (${view})`,
      });

      return {
        asset: {
          fileId: saved.fileId,
          url: saved.url,
          angle: view,
          isPrimary: view === 'front',
          size: saved.fileSize,
          mimeType: saved.mimeType,
          storageType: saved.storageType,
          checksum: saved.checksum,
        } satisfies GeneratedCatalogAsset,
        modelUsed: generated.modelUsed,
      };
    })
  );

  return {
    files: results.map((r) => r.asset),
    modelUsed: results[0]?.modelUsed || IMAGE_MODELS[0],
  };
}
