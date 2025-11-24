
import { Car, LifestyleAttributes, AttributeConfidence, AttributeReasoning, AttributeStats } from '../types';

const MANUFACTURERS = ['ford', 'chevrolet', 'toyota', 'honda', 'nissan', 'jeep', 'ram', 'bmw', 'mercedes-benz', 'subaru'];
const TYPES = ['sedan', 'SUV', 'pickup', 'truck', 'coupe', 'hatchback', 'wagon', 'van'];
const COLORS = ['white', 'black', 'silver', 'red', 'blue', 'grey'];

// Major US Cities for realistic map clusters (fallback if lat/long missing)
const US_CITIES = [
  { state: 'NY', lat: 40.7128, long: -74.0060 }, // New York
  { state: 'CA', lat: 34.0522, long: -118.2437 }, // Los Angeles
  { state: 'IL', lat: 41.8781, long: -87.6298 }, // Chicago
  { state: 'TX', lat: 29.7604, long: -95.3698 }, // Houston
  { state: 'AZ', lat: 33.4484, long: -112.0740 }, // Phoenix
  { state: 'PA', lat: 39.9526, long: -75.1652 }, // Philadelphia
  { state: 'TX', lat: 29.4241, long: -98.4936 }, // San Antonio
  { state: 'CA', lat: 32.7157, long: -117.1611 }, // San Diego
  { state: 'TX', lat: 32.7767, long: -96.7970 }, // Dallas
  { state: 'CA', lat: 37.3382, long: -121.8863 }, // San Jose
  { state: 'TX', lat: 30.2672, long: -97.7431 }, // Austin
  { state: 'FL', lat: 30.3322, long: -81.6557 }, // Jacksonville
  { state: 'CA', lat: 37.7749, long: -122.4194 }, // San Francisco
  { state: 'OH', lat: 39.9612, long: -82.9988 }, // Columbus
  { state: 'WA', lat: 47.6062, long: -122.3321 }, // Seattle
  { state: 'CO', lat: 39.7392, long: -104.9903 }, // Denver
  { state: 'DC', lat: 38.9072, long: -77.0369 }, // Washington
  { state: 'MA', lat: 42.3601, long: -71.0589 }, // Boston
  { state: 'TN', lat: 36.1627, long: -86.7816 }, // Nashville
  { state: 'MI', lat: 42.3314, long: -83.0458 }, // Detroit
  { state: 'OR', lat: 45.5152, long: -122.6784 }, // Portland
  { state: 'FL', lat: 25.7617, long: -80.1918 }, // Miami
  { state: 'GA', lat: 33.7490, long: -84.3880 }, // Atlanta
];

// Simple CSV Parser
const parseCSV = (csv: string): any[] => {
  const lines = csv.split('\n').filter(l => l.trim());
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const data = [];

  for (let i = 1; i < lines.length; i++) {
    const row: string[] = [];
    let inQuote = false;
    let currentVal = '';
    for (let char of lines[i]) {
      if (char === '"') {
        inQuote = !inQuote;
      } else if (char === ',' && !inQuote) {
        row.push(currentVal);
        currentVal = '';
      } else {
        currentVal += char;
      }
    }
    row.push(currentVal);

    if (row.length === headers.length) {
      const obj: any = {};
      headers.forEach((h, idx) => {
        obj[h] = row[idx]?.trim().replace(/^"|"$/g, '');
      });
      data.push(obj);
    }
  }
  return data;
};

const generateRandom = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

// Helper to bias lifestyle scores based on car type (Fallback Logic)
const getBiasedLifestyle = (type: string, manufacturer: string): { lifestyle: LifestyleAttributes, confidence: AttributeConfidence } => {
  const base = {
    urbanPracticality: 50,
    longTripComfort: 50,
    familyFriendliness: 50,
    ecoImage: 50,
    maintenanceRisk: 50
  };

  // Type bias (Scale 0-100)
  if (['sedan', 'hatchback'].includes(type)) {
    base.urbanPracticality += 30;
    base.ecoImage += 20;
    base.longTripComfort += 10;
  }
  if (['pickup', 'truck'].includes(type)) {
    base.urbanPracticality -= 30;
    base.ecoImage -= 30;
    base.maintenanceRisk += 10;
    base.longTripComfort += 20;
  }
  if (['SUV', 'van', 'mini-van', 'offroad'].includes(type)) {
    base.familyFriendliness += 40;
    base.longTripComfort += 30;
    base.urbanPracticality -= 10;
  }
  if (manufacturer === 'jeep') {
    base.urbanPracticality -= 10;
    base.maintenanceRisk += 20;
  }
  if (manufacturer === 'toyota' || manufacturer === 'honda') {
    base.maintenanceRisk -= 30;
  }
  if (manufacturer === 'bmw' || manufacturer === 'mercedes-benz') {
    base.maintenanceRisk += 30;
    base.longTripComfort += 20;
    base.ecoImage -= 10;
  }

  // Add noise
  const noise = () => Math.random() * 20 - 10;
  
  const finalLifestyle = {
    urbanPracticality: Math.min(100, Math.max(0, base.urbanPracticality + noise())),
    longTripComfort: Math.min(100, Math.max(0, base.longTripComfort + noise())),
    familyFriendliness: Math.min(100, Math.max(0, base.familyFriendliness + noise())),
    ecoImage: Math.min(100, Math.max(0, base.ecoImage + noise())),
    maintenanceRisk: Math.min(100, Math.max(0, base.maintenanceRisk + noise())),
  };

  // Simulate LLM confidence (usually high for common cars, lower for unique ones)
  const confidenceBase = 0.85 + (Math.random() * 0.14);
  
  return {
    lifestyle: finalLifestyle,
    confidence: {
      urbanPracticality: Math.min(0.99, confidenceBase + (Math.random() * 0.05 - 0.025)),
      longTripComfort: Math.min(0.99, confidenceBase + (Math.random() * 0.05 - 0.025)),
      familyFriendliness: Math.min(0.99, confidenceBase + (Math.random() * 0.05 - 0.025)),
      ecoImage: Math.min(0.99, confidenceBase + (Math.random() * 0.05 - 0.025)),
      maintenanceRisk: Math.min(0.99, confidenceBase - 0.1),
    }
  };
};

// Generate embedding coordinates (mock t-SNE/UMAP)
const getEmbedding = (type: string): [number, number] => {
  const centers: Record<string, [number, number]> = {
    'sedan': [10, 10],
    'SUV': [-10, 10],
    'pickup': [-10, -10],
    'truck': [-12, -12],
    'hatchback': [12, 8],
    'coupe': [8, -5],
    'van': [-5, 15],
    'mini-van': [-5, 15],
    'wagon': [5, 12],
    'offroad': [-8, 5]
  };
  
  const center = centers[type] || [0, 0];
  return [
    center[0] + (Math.random() * 6 - 3),
    center[1] + (Math.random() * 6 - 3)
  ];
}

// Helper to generate mock reasoning text that mimics the provided structure
const generateReasoning = (car: any, attr: string, score: number, conf: number): string => {
   const models = ['gpt-4o-mini', 'gpt-5-mini', 'baseline'];
   const s1 = Math.round(Math.max(0, Math.min(100, score + (Math.random() * 10 - 5))));
   const s2 = Math.round(Math.max(0, Math.min(100, score + (Math.random() * 10 - 5))));
   const s3 = Math.round(Math.max(0, Math.min(100, (s1 + s2)/2)));
   
   const attrName = attr.replace(/([A-Z])/g, ' $1').toLowerCase();
   
   return `The listing is for a ${car.year} ${car.manufacturer} ${car.model} with ${car.odometer} miles. For ${attrName}, we analyzed condition, type, and specs. Thus: 1. ${models[0]} (score ${s1}) - emphasizes specific features found in description. 2. ${models[1]} (score ${s2}) - considers age and mileage impact. 3. ${models[2]} (score ${s3}) - average consensus. Own final score: ${Math.round(score)}/100. Confidence: ${Math.round(conf * 100)}/100 (driven by model agreement and clear data availability).`;
};

// Helper to generate extended stats (Judge Model, Scores, etc.)
const generateStats = (score: number, conf: number): AttributeStats => {
   const models = ['gpt-4o-mini', 'gpt-5-mini', 'gpt-4o'];
   const judgeModel = models[Math.floor(Math.random() * models.length)];
   
   // Judge score is usually the final score
   const judgeScore = Math.round(score); 
   // Judge confidence is the final confidence
   const judgeConfidence = Math.round(conf * 100); 

   // Average score slightly varies from the judge score
   const noise = (Math.random() * 12) - 6;
   const averageScore = Math.max(0, Math.min(100, score + noise));
   
   // Average confidence slightly varies
   const confNoise = (Math.random() * 10) - 5;
   const averageConfidence = Math.max(0, Math.min(100, judgeConfidence + confNoise));

   return {
       judgeModel,
       judgeScore,
       judgeConfidence,
       averageScore,
       averageConfidence
   };
};

const enrichCar = (rawCar: any, index: number, isRealCsvData: boolean): Car => {
  // Ensure numbers are numbers
  const price = Number(rawCar.price);
  const year = Number(rawCar.year);
  const odometer = Number(rawCar.odometer);
  const manuf = rawCar.manufacturer || 'unknown';
  const type = rawCar.type || 'unknown';
  
  let lifestyleData: { lifestyle: LifestyleAttributes, confidence: AttributeConfidence };
  let isEnriched = false;

  // MAPPING LOGIC: We check for the specific schema names provided
  // urban_practicality_dist, long_trip_comfort_dist, etc.
  
  const getVal = (keys: string[]) => {
    for (const k of keys) {
      if (rawCar[k] !== undefined && rawCar[k] !== '' && !isNaN(Number(rawCar[k]))) {
        return Number(rawCar[k]);
      }
    }
    return null;
  };

  // Check specifically for the CSV columns defined in the prompt
  const up = getVal(['urban_practicality_dist', 'urbanPracticality']);
  const ltc = getVal(['long_trip_comfort_dist', 'longTripComfort']);
  const ff = getVal(['family_friendliness_dist', 'familyFriendliness']);
  const ei = getVal(['eco_image_dist', 'ecoImage']);
  const mr = getVal(['maintenance_risk_dist', 'maintenanceRisk']);
  
  // Sub attributes (Optional)
  const ff_nhtsa = getVal(['family_friendliness_nhtsa']);
  const ei_co2 = getVal(['eco_image_co2']);
  const ei_mil = getVal(['eco_image_mileage']);
  const mr_costs = getVal(['maintenance_risk_costs']);
  const mr_life = getVal(['maintenance_risk_life_expectancy']);

  if (up !== null && ltc !== null && ff !== null && ei !== null && mr !== null) {
    // DATA IS PRESENT IN CSV (LLM DATA)
    isEnriched = true;
    lifestyleData = {
      lifestyle: {
        urbanPracticality: up,
        longTripComfort: ltc,
        familyFriendliness: ff,
        ecoImage: ei,
        maintenanceRisk: mr,
        familyFriendlinessNhtsa: ff_nhtsa !== null ? ff_nhtsa : undefined,
        ecoImageCo2: ei_co2 !== null ? ei_co2 : undefined,
        ecoImageMileage: ei_mil !== null ? ei_mil : undefined,
        maintenanceRiskCosts: mr_costs !== null ? mr_costs : undefined,
        maintenanceRiskLifeExpectancy: mr_life !== null ? mr_life : undefined
      },
      confidence: {
        // If CSV doesn't have explicit confidence columns, assume high confidence for enriched data
        urbanPracticality: 0.95,
        longTripComfort: 0.95,
        familyFriendliness: 0.95,
        ecoImage: 0.95,
        maintenanceRisk: 0.95
      }
    };
  } else {
    // DATA MISSING IN CSV -> GENERATE RANDOMLY AT RUNTIME
    isEnriched = false;
    lifestyleData = getBiasedLifestyle(type, manuf);
  }

  const { lifestyle, confidence } = lifestyleData;

  // Generate Reasoning Mock Data
  const reasoning: AttributeReasoning = {
      urbanPracticality: generateReasoning(rawCar, 'urbanPracticality', lifestyle.urbanPracticality, confidence.urbanPracticality),
      longTripComfort: generateReasoning(rawCar, 'longTripComfort', lifestyle.longTripComfort, confidence.longTripComfort),
      familyFriendliness: generateReasoning(rawCar, 'familyFriendliness', lifestyle.familyFriendliness, confidence.familyFriendliness),
      ecoImage: generateReasoning(rawCar, 'ecoImage', lifestyle.ecoImage, confidence.ecoImage),
      maintenanceRisk: generateReasoning(rawCar, 'maintenanceRisk', lifestyle.maintenanceRisk, confidence.maintenanceRisk),
  };
  
  // Generate Detailed Stats Mock Data
  const extendedStats = {
      urbanPracticality: generateStats(lifestyle.urbanPracticality, confidence.urbanPracticality),
      longTripComfort: generateStats(lifestyle.longTripComfort, confidence.longTripComfort),
      familyFriendliness: generateStats(lifestyle.familyFriendliness, confidence.familyFriendliness),
      ecoImage: generateStats(lifestyle.ecoImage, confidence.ecoImage),
      maintenanceRisk: generateStats(lifestyle.maintenanceRisk, confidence.maintenanceRisk),
  };

  const embedding = getEmbedding(type);
  const clusterGroup = TYPES.indexOf(type);

  // PCA Calculations
  const normPrice = (price - 5000) / 50000;
  const normYear = (year - 2005) / 18;
  const normOdo = (odometer - 5000) / 195000;
  const pca1 = (normPrice * 0.5) + (normYear * 0.4) - (normOdo * 0.3);
  
  const normUrban = (lifestyle.urbanPracticality) / 100;
  const normEco = (lifestyle.ecoImage) / 100;
  const pca2 = (normUrban * 0.6) + (normEco * 0.4);

  return {
    id: rawCar.id || `generated-${index}`,
    year: year,
    manufacturer: manuf,
    model: rawCar.model || `${manuf} ${type}`,
    price: price,
    odometer: odometer,
    fuel: rawCar.fuel || 'gas',
    transmission: rawCar.transmission || 'automatic',
    type: type,
    paint_color: rawCar.paint_color || COLORS[Math.floor(Math.random() * COLORS.length)],
    image_url: rawCar.image_url || `https://picsum.photos/300/200?random=${index}`,
    description: rawCar.description || '',
    lifestyle,
    confidence,
    reasoning,
    extendedStats,
    clusterGroup,
    embedding,
    pcaFeatures: {
        component1: pca1 * 10,
        component2: pca2 * 10
    },
    lat: Number(rawCar.lat) || 39.8283,
    long: Number(rawCar.long) || -98.5795,
    state: rawCar.state || 'us',
    url: rawCar.url || '#',
    dataSource: isRealCsvData ? 'ground_truth' : 'synthetic',
    isEnriched: isEnriched
  };
}

export const fetchCars = async (totalCount: number = 1000): Promise<Car[]> => {
  try {
    const response = await fetch('/data.csv');
    const csvText = await response.text();
    const parsedData = parseCSV(csvText);
    
    // Process the "Real" cars from CSV
    const realCars: Car[] = parsedData.map((raw, i) => enrichCar(raw, i, true));
    
    // Generate remaining cars to hit totalCount if CSV is small
    const remainingCount = totalCount - realCars.length;
    
    if (remainingCount <= 0) {
        return realCars.slice(0, totalCount);
    }

    const generatedCars: Car[] = Array.from({ length: remainingCount }).map((_, index) => {
        const manuf = MANUFACTURERS[Math.floor(Math.random() * MANUFACTURERS.length)];
        const type = TYPES[Math.floor(Math.random() * TYPES.length)];
        const city = US_CITIES[Math.floor(Math.random() * US_CITIES.length)];
        
        const syntheticRaw = {
            id: `gen-${index}`,
            price: generateRandom(5000, 55000),
            year: generateRandom(2005, 2023),
            manufacturer: manuf,
            model: `${manuf} ${type} ${generateRandom(100, 900)}`,
            odometer: generateRandom(5000, 200000),
            type: type,
            lat: city.lat + (Math.random() * 1.5 - 0.75),
            long: city.long + (Math.random() * 1.5 - 0.75),
            state: city.state,
            description: `A reliable ${type} generated for the dataset.`
        };
        // Synthetic cars are strictly NOT 'ground_truth' source
        return enrichCar(syntheticRaw, index + realCars.length, false);
    });

    return [...realCars, ...generatedCars];

  } catch (error) {
    console.error("Failed to load cars data", error);
    return [];
  }
};
