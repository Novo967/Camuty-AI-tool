import * as dotenv from 'dotenv';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';

// Load environment variables
dotenv.config();

const apiKey = process.env.OPENAI_API_KEY;
if (!apiKey) {
    console.error('❌ Missing OPENAI_API_KEY in .env');
    process.exit(1);
}

// Initialize OpenAI SDK
const openai = new OpenAI({
    apiKey: apiKey,
});

/**
 * Converts a local image file to a base64 string.
 */
function encodeImage(filePath: string): string {
    const absolutePath = path.resolve(process.cwd(), filePath);
    const imageBuffer = fs.readFileSync(absolutePath);
    return imageBuffer.toString('base64');
}

/**
 * Helper: Delay
 */
const delay = (ms: number) => new Promise(res => setTimeout(res, ms));

// ─────────────────────────────────────────────────────────
// Public API — Multi-Image Vision Mapping
// ─────────────────────────────────────────────────────────

export async function extractExamData(questionsImagePath: string, explanationsImagePath: string, metadata: { subject: string; topic: string; difficulty: string }) {
    console.log(`\n🔄 Starting AI Mapping pipeline for: ${questionsImagePath} and ${explanationsImagePath}`);
    const MAX_RETRIES = 3;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            console.log(`\n▶️ Attempt ${attempt} / ${MAX_RETRIES}`);

            const qBase64Image = encodeImage(questionsImagePath);
            let qExt = path.extname(questionsImagePath).toLowerCase().replace('.', '');
            if (!qExt) qExt = 'jpeg';
            else if (qExt === 'jpg') qExt = 'jpeg';
            const qDataUrl = `data:image/${qExt};base64,${qBase64Image}`;

            const eBase64Image = encodeImage(explanationsImagePath);
            let eExt = path.extname(explanationsImagePath).toLowerCase().replace('.', '');
            if (!eExt) eExt = 'jpeg';
            else if (eExt === 'jpg') eExt = 'jpeg';
            const eDataUrl = `data:image/${eExt};base64,${eBase64Image}`;

            console.log('Sending request to OpenAI...');
            const response = await openai.chat.completions.create({
                model: 'gpt-4o',
                temperature: 0.0, // Changed to 0.0 for absolute strictness
                response_format: { type: 'json_object' },
                messages: [
                    {
                        role: 'system',
                        content: `CRITICAL SYSTEM INSTRUCTION: You are a strict data extraction engine, NOT a conversational AI. Your EXCLUSIVE task is to extract text and math from the provided images and map them to the JSON schema. 
You MUST copy the Hebrew text VERBATIM, character-for-character. DO NOT paraphrase, DO NOT summarize, DO NOT fix grammar or spelling, and DO NOT add any filler words. Any deviation from the exact text in the image is considered a critical system failure.

You are provided with TWO images: 
- Image 1 contains a list of exam questions.
- Image 2 contains the corresponding detailed solutions and explanations for those exact questions.

Parse both images, look at the question numbers, and match each question from Image 1 with its exact mathematical solution and text from Image 2.

CRITICAL FORMATTING RULE: You are outputting into a strict JSON format. You MUST double-escape all LaTeX backslashes so they survive JSON parsing. 
For example, do NOT write \\frac{1}{2} or \\pi. You MUST write \\\\frac{1}{2} and \\\\pi. 
Wrap all inline math expressions in single dollar signs (e.g., $\\\\frac{1}{2}$) and display math in double dollar signs (e.g., $$\\\\frac{1}{2}$$). Do not fail this escaping rule.

Output a valid JSON object matching this schema:
{
  "questions": [
    {
      "id": "",
      "questionText": "EXACT Hebrew text from Image 1",
      "options": ["opt 1", "opt 2", "opt 3", "opt 4"],
      "correctAnswerIndex": "Integer (0-3) Note: MUST NOT BE A STRING. DO NOT enclose in quotes.",
      "explanation": "EXACT matching Hebrew explanation extracted from Image 2",
      "difficulty": "${metadata.difficulty}",
      "subject": "${metadata.subject}",
      "topic": "${metadata.topic}",
      "imageUrl": null,
      "instituteId": "default_institute",
      "groupId": null,
      "groupOrder": null
    }
  ]
}`
                    },
                    {
                        role: 'user',
                        content: [
                            { type: 'text', text: 'Here are the two images. Image 1: Questions. Image 2: Explanations. Extract and match verbatim.' },
                            {
                                type: 'image_url',
                                image_url: { url: qDataUrl },
                            },
                            {
                                type: 'image_url',
                                image_url: { url: eDataUrl },
                            },
                        ],
                    },
                ],
                max_tokens: 4096, // Increased to support large batches of Hebrew text
            });

            console.log('✅ Received response from OpenAI');
            const jsonContent = response.choices[0]?.message?.content;

            if (jsonContent) {
                const parsedData = JSON.parse(jsonContent);
                if (!parsedData.questions || !Array.isArray(parsedData.questions)) {
                    throw new Error("Invalid JSON format: missing 'questions' array.");
                }
                const questions = parsedData.questions;
                console.log(`✅ Pipeline complete. Mapped ${questions.length} question(s).\n`);
                return questions;
            } else {
                throw new Error("Empty response from OpenAI.");
            }

        } catch (error) {
            console.error(`❌ Pipeline error on attempt ${attempt}:`, error);
            if (attempt < MAX_RETRIES) {
                console.log(`⏳ Waiting 2 seconds before retrying...`);
                await delay(2000);
            } else {
                console.error(`❌ All ${MAX_RETRIES} attempts failed.`);
                throw error;
            }
        }
    }

    return [];
}
