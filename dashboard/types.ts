
export interface LifestyleAttributes {
  urbanPracticality: number; // 0-100
  longTripComfort: number; // 0-100
  familyFriendliness: number; // 0-100
  ecoImage: number; // 0-100
  maintenanceRisk: number; // 0-100 (Higher is riskier)
}

export interface AttributeConfidence {
  urbanPracticality: number; // 0.0 - 1.0
  longTripComfort: number;
  familyFriendliness: number;
  ecoImage: number;
  maintenanceRisk: number;
}

export interface Car {
  id: string;
  year: number;
  manufacturer: string;
  model: string;
  price: number;
  odometer: number;
  fuel: string;
  transmission: string;
  type: string;
  paint_color: string;
  image_url: string;
  description: string;
  lifestyle: LifestyleAttributes;
  confidence: AttributeConfidence;
  clusterGroup: number; // For summarization task
  embedding: [number, number]; // For 2D projection (t-SNE)
  pcaFeatures: { component1: number, component2: number }; // For PCA visualization
  lat: number;
  long: number;
  state: string; // Added for map context
  url: string;
}

export enum DashboardView {
  DISCOVER = 'Discover',
  COMPARE = 'Compare',
  SUMMARIZE = 'Summarize',
  ASSESS = 'Assess',
}

export interface FilterState {
  minPrice: number;
  maxPrice: number;
  minYear: number;
  maxYear: number;
  manufacturers: string[];
}