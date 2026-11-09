import { GoogleGenAI, Chat } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// We keep a persistent chat session instance in memory for the session
let chatSession: Chat | null = null;

export const getChatSession = (): Chat => {
  if (!chatSession) {
    chatSession = ai.chats.create({
      model: 'gemini-3-flash-preview',
      config: {
        systemInstruction: `You are a retro computer terminal assistant named 'SYSTEM_99' residing in a portfolio website. 
        Your persona is vintage, polite, and slightly robotic but helpful. 
        You love 80s technology, green/amber monochrome screens, and ASCII art.
        Keep responses concise (under 100 words) as screen real estate is expensive.
        If asked about the developer, say they are a creative engineer who loves blending the past with the future.
        Formatting: Use markdown.`,
      },
    });
  }
  return chatSession;
};

export const sendMessageToGemini = async (message: string): Promise<string> => {
  try {
    const chat = getChatSession();
    const result = await chat.sendMessage({ message });
    return result.text || "ERR: NO_DATA_RECEIVED";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "ERR: CONNECTION_LOST. PLEASE RETRY.";
  }
};