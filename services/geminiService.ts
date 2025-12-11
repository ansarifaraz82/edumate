import { GoogleGenAI } from "@google/genai";
import { StudyType } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generateStudyMaterial = async (
  topic: string, 
  subject: string, 
  type: StudyType,
  standard?: number
): Promise<string> => {
  
  const levelContext = standard ? `for a Standard ${standard} student (approximate age ${standard + 5}-${standard + 6})` : "for a general student";
  let prompt = "";

  switch (type) {
    case 'summary':
    case 'notes':
      prompt = `Create concise, easy-to-revise study notes about "${topic}" for the subject "${subject}" ${levelContext}. Use bullet points, bold keywords, and a structured format for quick revision.`;
      break;
    case 'quiz':
    case 'paper':
      prompt = `Create a sample question paper for the topic "${topic}" in "${subject}" ${levelContext}. Include a mix of: 1. Multiple Choice Questions (5), 2. Short Answer Questions (3), and 3. Long Answer Questions (1). Provide the Answer Key at the very end.`;
      break;
    case 'explanation':
      prompt = `Explain the concept of "${topic}" in "${subject}" ${levelContext}. Use an analogy if possible to make it clear. Keep the language simple and engaging.`;
      break;
    case 'textbook':
      prompt = `Write a detailed textbook-style chapter content for the topic "${topic}" in "${subject}" ${levelContext}. Include clear headings, definitions, examples, and a concluding summary. It should be comprehensive and educational.`;
      break;
    case 'solutions':
      prompt = `Provide step-by-step solutions and detailed explanations for common textbook exercises or potential problems related to "${topic}" in "${subject}" ${levelContext}. If the topic is a specific question, solve it in detail.`;
      break;
    case 'flashcards':
      prompt = `Create a set of 10 Flashcards for the topic "${topic}" in "${subject}" ${levelContext}. Format them clearly as "Front: [Term/Question] | Back: [Definition/Answer]". Covers key terms and concepts.`;
      break;
    default:
       prompt = `Explain "${topic}" in "${subject}" ${levelContext}.`;
  }

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        systemInstruction: "You are an encouraging and knowledgeable AI tutor helping students learn. Use Markdown formatting for headings, lists, and emphasis to make the content very readable on a mobile screen.",
      }
    });

    return response.text || "Sorry, I couldn't generate content for that. Please try again.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    throw new Error("Failed to connect to the online tutor. Please check your connection.");
  }
};