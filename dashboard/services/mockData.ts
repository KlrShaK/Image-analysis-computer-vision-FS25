
import { Car, LifestyleAttributes, AttributeConfidence, AttributeReasoning, AttributeStats } from '../types';

const TYPES = ['sedan', 'SUV', 'pickup', 'truck', 'coupe', 'hatchback', 'wagon', 'van', 'mini-van', 'offroad', 'bus', 'convertible', 'other'];

// Mapping for CSV Category Names to Internal Keys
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

// Deterministic layout helper based on normalized data
const calculateVisualizationFeatures = (car: Car, bounds: any) => {
    // 1. Embedding (Simulated t-SNE based on Type clusters)
    // We make this deterministic but spread out based on ID hash
    const centers: Record<string, [number, number]> = {
        'sedan': [10, 10], 'SUV': [-10, 10], 'pickup': [-10, -10], 'truck': [-12, -12],
        'hatchback': [12, 8], 'coupe': [8, -5], 'van': [-5, 15], 'mini-van': [-5, 15],
        'wagon': [5, 12], 'offroad': [-8, 5]
    };
    
    let hash = 0;
    for (let i = 0; i < car.id.length; i++) {
        hash = ((hash << 5) - hash) + car.id.charCodeAt(i);
        hash |= 0;
    }
    const pseudoRandom = Math.abs(hash % 1000) / 1000;
    
    const center = centers[car.type] || [0, 0];
    const embedding: [number, number] = [
        center[0] + (pseudoRandom * 6 - 3),
        center[1] + (pseudoRandom * 6 - 3)
    ];

    // 2. PCA Projection (Manual simplified projection)
    // Normalize values to 0-1 based on global bounds
    const normPrice = (car.price - bounds.minPrice) / (bounds.maxPrice - bounds.minPrice || 1);
    const normYear = (car.year - bounds.minYear) / (bounds.maxYear - bounds.minYear || 1);
    const normOdo = (car.odometer - bounds.minOdo) / (bounds.maxOdo - bounds.minOdo || 1);
    const normUrban = car.lifestyle.urbanPracticality / 100;
    const normEco = car.lifestyle.ecoImage / 100;

    // Component 1: Value/Age factor (Higher = Newer/More Expensive)
    const pca1 = (normPrice * 0.5) + (normYear * 0.5) - (normOdo * 0.2);
    
    // Component 2: Practicality/Efficiency factor
    const pca2 = (normUrban * 0.6) + (normEco * 0.4);

    return { embedding, pcaFeatures: { component1: pca1 * 10, component2: pca2 * 10 } };
};

const enrichCar = (rows: any[], index: number): Car => {
  const base = rows[0];
  
  // 1. Metadata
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
  
  // 2. Attributes Defaults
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
  
  ALL_KEYS.forEach(k => {
      extendedStats[k] = { 
          judgeModel: 'Unknown', judgeScore: 0, judgeConfidence: 0, averageScore: 0, averageConfidence: 0 
      };
  });

  // 3. Fill from CSV (Long Format)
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

  // 4. Fill from CSV (Wide Format Columns fallback)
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
              confidence[key] = 1.0; 
              reasoning[key] = "Data from column";
              extendedStats[key].judgeScore = val;
              extendedStats[key].averageScore = val;
          }
      });
  }

  // Initial return without visualization features (calculated later)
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
    clusterGroup: 0,
    embedding: [0, 0], // Placeholder
    pcaFeatures: { component1: 0, component2: 0 }, // Placeholder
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
    
    const groupedData = new Map<string, any[]>();
    
    parsedData.forEach((row, i) => {
        const id = row.id && row.id !== '' ? row.id : `row-${i}`;
        if (!groupedData.has(id)) {
            groupedData.set(id, []);
        }
        groupedData.get(id)?.push(row);
    });

    let realCars: Car[] = [];
    let i = 0;
    for (const [_, rows] of groupedData) {
        realCars.push(enrichCar(rows, i));
        i++;
    }

    // 5. Calculate Visualization Features (PCA) with Dynamic Bounds
    if (realCars.length > 0) {
        const prices = realCars.map(c => c.price);
        const years = realCars.map(c => c.year);
        const odos = realCars.map(c => c.odometer);
        
        const bounds = {
            minPrice: Math.min(...prices), maxPrice: Math.max(...prices),
            minYear: Math.min(...years), maxYear: Math.max(...years),
            minOdo: Math.min(...odos), maxOdo: Math.max(...odos)
        };

        realCars = realCars.map(car => {
            const features = calculateVisualizationFeatures(car, bounds);
            return { ...car, ...features };
        });
    }
    
    return realCars;

  } catch (error) {
    console.error("Failed to load cars data", error);
    return [];
  }
};
