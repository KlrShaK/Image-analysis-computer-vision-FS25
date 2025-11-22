
import { GoogleGenAI } from "@google/genai";
import { Car } from "../types";

const apiKey = process.env.API_KEY || ''; 
// In a real app, we would handle the missing key gracefully in UI.
// For this demo, we assume it's present or we mock the response if empty in a try/catch block (UI side).

let ai: GoogleGenAI | null = null;

if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
}

export const analyzeCarLifestyle = async (car: Car): Promise<string> => {
  if (!ai) {
    return "API Key is missing. Unable to generate AI analysis.";
  }

  try {
    const prompt = `
      Analyze the following car listing for a potential buyer focusing on lifestyle fit.
      
      Car Details:
      - Year: ${car.year}
      - Make/Model: ${car.manufacturer} ${car.model}
      - Price: $${car.price}
      - Type: ${car.type}
      - Mileage: ${car.odometer}
      - Description: ${car.description}

      Please provide a concise 3-sentence summary explaining why this car received the following scores:
      - Urban Practicality: ${car.lifestyle.urbanPracticality.toFixed(0)}/100
      - Long-Trip Comfort: ${car.lifestyle.longTripComfort.toFixed(0)}/100
      - Eco Image: ${car.lifestyle.ecoImage.toFixed(0)}/100
      
      Focus on trade-offs.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
    });

    return response.text || "No analysis generated.";
  } catch (error) {
    console.error("Gemini API Error:", error);
    return "Error connecting to Gemini API. Please try again later.";
  }
};
