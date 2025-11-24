
import { Car, LifestyleAttributes, AttributeConfidence, AttributeReasoning, AttributeStats } from '../types';

const TYPES = ['sedan', 'SUV', 'pickup', 'truck', 'coupe', 'hatchback', 'wagon', 'van', 'mini-van', 'offroad', 'bus', 'convertible', 'other'];

// Mapping for CSV Category Names to Internal Keys
// Includes variations found in data.csv (case sensitive map, but we lower-case input before check usually, keeping exact map for safety)
const CATEGORY_MAP: Record<string, keyof LifestyleAttributes> = {
  // Standard 5
  'Urban Practicality': 'urbanPracticality',
  'urban practicality': 'urbanPracticality',
  
  'Long Trip Comfort': 'longTripComfort',
  'long-trip comfort': 'longTripComfort',
  
  'Family Friendliness': 'familyFriendliness',
  'family friendlyness': 'familyFriendliness', // CSV typo
  
  'Eco Image': 'ecoImage',
  'eco image': 'ecoImage',
  
  'Maintenance Risk': 'maintenanceRisk',
  'maintenance risk': 'maintenanceRisk',

  // Advanced 5
  'NHTSA': 'familyFriendlinessNhtsa',
  'CO2 footprint (even the unseen stuff)': 'ecoImageCo2',
  'Mileage': 'ecoImageMileage',
  'costs per 1000miles': 'maintenanceRiskCosts',
  'life_expectancy': 'maintenanceRiskLifeExpectancy'
};

const ALL_KEYS: (keyof LifestyleAttributes)[] = [
  'urbanPracticality', 'longTripComfort', 'familyFriendliness', 'ecoImage', 'maintenanceRisk',
  'familyFriendlinessNhtsa', 'ecoImageCo2', 'ecoImageMileage', 'maintenanceRiskCosts', 'maintenanceRiskLifeExpectancy'
];

const parseCSV = (csv: string): any[] => {
  const lines = csv.split('\n').filter(l => l.trim());
  if (lines.length === 0) return [];

  // Robust header splitting, handling optional quotes
  const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
  const data: any[] = [];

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

    const obj: any = {};
    headers.forEach((h, idx) => {
        if (h) {
             let val = row[idx]?.trim();
             if (val && val.startsWith('"') && val.endsWith('"')) {
                 val = val.substring(1, val.length - 1);
             }
             obj[h] = val;
        }
    });
    data.push(obj);
  }
  return data;
};

// Deterministic layout helper (Visualization only, not data generation)
const getEmbedding = (type: string, id: string): [number, number] => {
  const centers: Record<string, [number, number]> = {
    'sedan': [10, 10], 'SUV': [-10, 10], 'pickup': [-10, -10], 'truck': [-12, -12],
    'hatchback': [12, 8], 'coupe': [8, -5], 'van': [-5, 15], 'mini-van': [-5, 15],
    'wagon': [5, 12], 'offroad': [-8, 5]
  };
  
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash |= 0;
  }
  const pseudoRandom = Math.abs(hash % 1000) / 1000;

  const center = centers[type] || [0, 0];
  return [
    center[0] + (pseudoRandom * 6 - 3),
    center[1] + (pseudoRandom * 6 - 3)
  ];
}

const enrichCar = (rows: any[], index: number): Car => {
  const base = rows[0];
  
  // 1. Metadata: Strict Parsing from CSV with 0/empty fallbacks
  const parseNum = (val: any) => {
      const num = Number(val);
      return !isNaN(num) && val !== '' ? num : 0;
  };
  
  const parseStr = (val: any) => val || 'Unknown';

  const id = base.id || `row-${index}`;
  const manufacturer = parseStr(base.manufacturer);
  const type = parseStr(base.type);
  const price = parseNum(base.price);
  const year = parseNum(base.year);
  const odometer = parseNum(base.odometer);
  
  // 2. Attributes: Initialize with defaults (0 / empty)
  const lifestyle: LifestyleAttributes = {
      urbanPracticality: 0, longTripComfort: 0, familyFriendliness: 0, ecoImage: 0, maintenanceRisk: 0,
      familyFriendlinessNhtsa: 0, ecoImageCo2: 0, ecoImageMileage: 0, maintenanceRiskCosts: 0, maintenanceRiskLifeExpectancy: 0
  };
  const confidence: AttributeConfidence = {
      urbanPracticality: 0, longTripComfort: 0, familyFriendliness: 0, ecoImage: 0, maintenanceRisk: 0,
      familyFriendlinessNhtsa: 0, ecoImageCo2: 0, ecoImageMileage: 0, maintenanceRiskCosts: 0, maintenanceRiskLifeExpectancy: 0
  };
  const reasoning: AttributeReasoning = {
      urbanPracticality: "No data", longTripComfort: "No data", familyFriendliness: "No data", ecoImage: "No data", maintenanceRisk: "No data",
      familyFriendlinessNhtsa: "No data", ecoImageCo2: "No data", ecoImageMileage: "No data", maintenanceRiskCosts: "No data", maintenanceRiskLifeExpectancy: "No data"
  };
  const extendedStats: any = {};
  
  // Initialize extendedStats structure for ALL keys
  ALL_KEYS.forEach(k => {
      extendedStats[k] = { 
          judgeModel: 'Unknown', judgeScore: 0, judgeConfidence: 0, averageScore: 0, averageConfidence: 0 
      };
  });

  // 3. Fill from CSV (Long Format via Category Name)
  let foundCategoryData = false;
  rows.forEach(row => {
      const catName = row['Category Name'];
      if (catName) {
          const key = CATEGORY_MAP[catName];
          if (key) {
             foundCategoryData = true;
             const score = parseFloat(row['Judge Score']);
             if (!isNaN(score)) lifestyle[key] = score;

             const conf = parseFloat(row['Judge Confidence']);
             if (!isNaN(conf)) confidence[key] = conf > 1 ? conf / 100 : conf;

             if (row['Judge Reasoning']) reasoning[key] = row['Judge Reasoning'];

             extendedStats[key] = {
                 judgeModel: row['Judge Best Model'] || 'Unknown',
                 judgeScore: score || 0,
                 judgeConfidence: parseFloat(row['Judge Confidence']) || 0,
                 averageScore: parseFloat(row['Average Score']) || score || 0,
                 averageConfidence: parseFloat(row['Average Confidence']) || 0
             };
          }
      }
  });

  // 4. Fill from CSV (Wide Format Columns fallback) if Long Format didn't populate standard keys
  // This usually only covers standard 5 unless columns exist for others
  if (!foundCategoryData) {
      const getVal = (candidates: string[]) => {
        for (const k of candidates) {
          if (base[k] !== undefined && base[k] !== '' && !isNaN(Number(base[k]))) {
            return Number(base[k]);
          }
        }
        return null;
      };

      ALL_KEYS.forEach(key => {
          const snakeKey = key.replace(/([A-Z])/g, "_$1").toLowerCase();
          const val = getVal([`${snakeKey}_dist`, key]);
          if (val !== null) {
              lifestyle[key] = val;
              confidence[key] = 1.0; // Assume 100% confidence if explicit column
              reasoning[key] = "Data from column";
              extendedStats[key].judgeScore = val;
              extendedStats[key].averageScore = val;
          }
      });
  }

  // 5. Derived Visualization Features (PCA / Embedding)
  const embedding = getEmbedding(type, id);
  const clusterGroup = TYPES.indexOf(type) !== -1 ? TYPES.indexOf(type) : 0;
  
  const normPrice = (price - 5000) / 50000;
  const normYear = (year - 2005) / 18;
  const normOdo = (odometer - 5000) / 195000;
  const pca1 = (normPrice * 0.5) + (normYear * 0.4) - (normOdo * 0.3);
  
  const normUrban = (lifestyle.urbanPracticality) / 100;
  const normEco = (lifestyle.ecoImage) / 100;
  const pca2 = (normUrban * 0.6) + (normEco * 0.4);

  return {
    id,
    year,
    manufacturer,
    model: base.model || `${manufacturer} ${type}`,
    price,
    odometer,
    fuel: base.fuel || 'gas',
    transmission: base.transmission || 'automatic',
    type,
    paint_color: base.paint_color || 'unknown',
    image_url: base.image_url || '',
    description: base.description || '',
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
    lat: Number(base.lat) || 0,
    long: Number(base.long) || 0,
    state: base.state || 'us',
    url: base.url || '#',
    dataSource: 'ground_truth',
    isEnriched: foundCategoryData
  };
}

export const fetchCars = async (): Promise<Car[]> => {
  try {
    const response = await fetch('/data.csv');
    const csvText = await response.text();
    const parsedData = parseCSV(csvText);
    
    // Group by ID to handle Long Format
    const groupedData = new Map<string, any[]>();
    
    parsedData.forEach((row, i) => {
        const id = row.id && row.id !== '' ? row.id : `row-${i}`;
        if (!groupedData.has(id)) {
            groupedData.set(id, []);
        }
        groupedData.get(id)?.push(row);
    });

    const realCars: Car[] = [];
    let i = 0;
    for (const [_, rows] of groupedData) {
        realCars.push(enrichCar(rows, i));
        i++;
    }
    
    return realCars;

  } catch (error) {
    console.error("Failed to load cars data", error);
    return [];
  }
};
