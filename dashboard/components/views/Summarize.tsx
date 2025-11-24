
import React, { useState, useMemo } from 'react';
import { Car } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts';
import { Settings2, RefreshCw, Activity, DollarSign, Calendar, Zap, Sliders, Check, Sparkles, Loader2 } from 'lucide-react';

interface SummarizeProps {
  cars: Car[];
  globalSelection: string[];
  setGlobalSelection: (ids: string[]) => void;
}

interface ClusterProfile {
    id: number;
    color: string;
    label: string;
    count: number;
    avgPrice: number;
    avgYear: number;
    topMake: string;
    topType: string;
    dominantLifestyle: { label: string, score: number };
    carIds: string[];
    isNoise?: boolean; // For DBSCAN noise
}

// --- ALGORITHMS ---

const calculateDistance = (a: number[], b: number[]) => {
    let sum = 0;
    for(let i=0; i<a.length; i++) {
        sum += (a[i] - b[i]) ** 2;
    }
    return Math.sqrt(sum);
};

// Simplified Silhouette Score (Optimization Metric)
// Returns -1 to 1 (Higher is better)
const calculateSilhouetteScore = (vectors: number[][], labels: number[]) => {
    const clusters = new Set(labels);
    // Remove noise (-1) from cluster count check
    const validClusters = new Set(Array.from(clusters).filter(l => l !== -1));
    
    if (validClusters.size < 2) return -1; 

    const validIndices = labels.map((l, i) => l !== -1 ? i : -1).filter(i => i !== -1);
    const noiseCount = labels.length - validIndices.length;
    const noiseRatio = noiseCount / labels.length;

    // If too much noise, penalize heavily
    if (noiseRatio > 0.4) return -0.5;

    // Group indices by cluster
    const clusterMap: Record<number, number[]> = {};
    validIndices.forEach(idx => {
        const l = labels[idx];
        if (!clusterMap[l]) clusterMap[l] = [];
        clusterMap[l].push(idx);
    });
    
    const clusterIds = Object.keys(clusterMap).map(Number);
    
    // Sampling for performance (max 300 points total)
    const sampleSize = 300;
    const step = Math.max(1, Math.floor(validIndices.length / sampleSize));
    let scoreSum = 0;
    let count = 0;

    for (let i = 0; i < validIndices.length; i += step) {
        const idx = validIndices[i];
        const label = labels[idx];
        const ownCluster = clusterMap[label];
        
        // a(i): Mean distance to own cluster
        let a = 0;
        if (ownCluster.length > 1) {
            for (const otherIdx of ownCluster) {
                 if (idx === otherIdx) continue;
                 a += calculateDistance(vectors[idx], vectors[otherIdx]);
            }
            a /= (ownCluster.length - 1);
        }

        // b(i): Mean distance to nearest neighbor cluster
        let b = Infinity;
        for (const cId of clusterIds) {
            if (cId === label) continue;
            const otherCluster = clusterMap[cId];
            let meanDist = 0;
            // Sample other cluster if large
            const otherStep = Math.max(1, Math.floor(otherCluster.length / 50));
            let otherCount = 0;
            for (let k = 0; k < otherCluster.length; k += otherStep) {
                meanDist += calculateDistance(vectors[idx], vectors[otherCluster[k]]);
                otherCount++;
            }
            meanDist /= otherCount;
            if (meanDist < b) b = meanDist;
        }

        const s = Math.max(a, b) === 0 ? 0 : (b - a) / Math.max(a, b);
        scoreSum += s;
        count++;
    }

    const rawSilhouette = count > 0 ? scoreSum / count : -1;
    
    // Penalize noise ratio linearly
    return rawSilhouette * (1 - noiseRatio);
};

// K-Means Implementation with Best-of-N Restarts
const runKMeans = (vectors: number[][], k: number, iterations: number): number[] => {
    if (vectors.length === 0) return [];
    
    // We run the algorithm multiple times and pick the result with lowest inertia
    // This prevents "bad clusters" due to unlucky random initialization.
    const attempts = 5;
    let bestAssignments: number[] = [];
    let bestInertia = Infinity;

    for (let attempt = 0; attempt < attempts; attempt++) {
        // Init centroids randomly
        let centroids = Array.from({ length: k }).map(() => {
            const randomIdx = Math.floor(Math.random() * vectors.length);
            return [...vectors[randomIdx]];
        });

        let assignments: number[] = new Array(vectors.length).fill(0);
        let currentInertia = 0;

        for (let i = 0; i < iterations; i++) {
            // Assign
            currentInertia = 0;
            vectors.forEach((vec, idx) => {
                let minDist = Infinity;
                let clusterIdx = 0;
                centroids.forEach((c, cIdx) => {
                    const distSq = c.reduce((sum, val, dim) => sum + (val - vec[dim]) ** 2, 0); // Squared distance
                    if (distSq < minDist) {
                        minDist = distSq;
                        clusterIdx = cIdx;
                    }
                });
                assignments[idx] = clusterIdx;
                currentInertia += minDist;
            });

            // Update
            const newCentroids = Array.from({ length: k }).map(() => ({ vec: new Array(vectors[0].length).fill(0), count: 0 }));
            let changed = false;

            vectors.forEach((vec, idx) => {
                const c = newCentroids[assignments[idx]];
                for(let j=0; j<vec.length; j++) c.vec[j] += vec[j];
                c.count++;
            });
            
            centroids = newCentroids.map((c) => {
                if (c.count === 0) return vectors[Math.floor(Math.random() * vectors.length)]; // Reset empty
                return c.vec.map(v => v / c.count);
            });
        }
        
        if (currentInertia < bestInertia) {
            bestInertia = currentInertia;
            bestAssignments = [...assignments];
        }
    }

    return bestAssignments;
};

// DBSCAN Implementation
const runDBSCAN = (vectors: number[][], epsilon: number, minPts: number): number[] => {
    const n = vectors.length;
    const labels: number[] = new Array(n).fill(-1); // -1 = undefined/unvisited
    let clusterIdx = 0; // Start clusters at 0

    const getNeighbors = (idx: number) => {
        const neighbors: number[] = [];
        for(let i=0; i<n; i++) {
            if (i === idx) continue;
            if (calculateDistance(vectors[idx], vectors[i]) <= epsilon) {
                neighbors.push(i);
            }
        }
        return neighbors;
    };

    for(let i=0; i<n; i++) {
        if (labels[i] !== -1) continue;
        
        const neighbors = getNeighbors(i);
        if (neighbors.length < minPts) {
            labels[i] = -2; // Noise
            continue;
        }

        labels[i] = clusterIdx;
        const seedSet = [...neighbors];
        
        // Expand cluster
        for(let j=0; j<seedSet.length; j++) {
            const currentIdx = seedSet[j];
            if (labels[currentIdx] === -2) labels[currentIdx] = clusterIdx; // Change noise to border
            if (labels[currentIdx] !== -1) continue; // Previously processed
            
            labels[currentIdx] = clusterIdx;
            const currentNeighbors = getNeighbors(currentIdx);
            if (currentNeighbors.length >= minPts) {
                for(let k=0; k<currentNeighbors.length; k++) {
                    seedSet.push(currentNeighbors[k]);
                }
            }
        }
        clusterIdx++;
    }

    // Map noise (-2) to a special cluster ID (e.g., 999 or just separate logic)
    // For visualization consistency, we map noise to -1
    return labels.map(l => l === -2 ? -1 : l);
};

// --- HELPERS ---

const normalize = (val: number, min: number, max: number) => (val - min) / (max - min);

const getMode = (arr: string[]) => {
    if (arr.length === 0) return 'Unknown';
    const counts: Record<string, number> = {};
    let max = 0;
    let mode = arr[0];
    arr.forEach(a => {
        counts[a] = (counts[a] || 0) + 1;
        if (counts[a] > max) {
            max = counts[a];
            mode = a;
        }
    });
    return mode;
};

// Feature Definitions
const FEATURE_OPTIONS = [
    { id: 'price', label: 'Price' },
    { id: 'year', label: 'Year' },
    { id: 'odometer', label: 'Mileage' },
    { id: 'urbanPracticality', label: 'Urban' },
    { id: 'longTripComfort', label: 'Comfort' },
    { id: 'familyFriendliness', label: 'Family' },
    { id: 'ecoImage', label: 'Eco' },
    { id: 'maintenanceRisk', label: 'Risk' },
];

export const Summarize = ({ cars, globalSelection, setGlobalSelection }: SummarizeProps) => {
  // --- CONFIG STATE ---
  const [showSettings, setShowSettings] = useState(false);
  const [isTuning, setIsTuning] = useState(false);
  
  // 1. Clustering Basis (Features)
  const [selectedFeatures, setSelectedFeatures] = useState([
      'urbanPracticality', 'longTripComfort', 'familyFriendliness', 'ecoImage', 'price'
  ] as string[]);

  // 2. Visualization Method
  const [visMethod, setVisMethod] = useState('pca' as 'pca' | 'tsne' | 'lifestyle_map' | 'specs_map');

  // 3. Clustering Algorithm
  const [algo, setAlgo] = useState('kmeans' as 'kmeans' | 'hdbscan' | 'gmm' | 'dbscan' | 'none');
  
  // Algorithm Parameters
  const [algoParams, setAlgoParams] = useState({
      k: 4,         // For KMeans / GMM
      epsilon: 0.15, // For DBSCAN / HDBSCAN (Normalized distance 0-1)
      minPts: 4     // For DBSCAN
  });

  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#d946ef', '#6366f1'];
  const noiseColor = '#94a3b8'; // Grey for noise

  // --- PROCESSING ---

  const getPreparedVectors = () => {
      if (cars.length === 0) return [];
      const bounds: Record<string, {min: number, max: number}> = {};
      FEATURE_OPTIONS.forEach(f => {
          if (['price', 'year', 'odometer'].includes(f.id)) {
              const vals = cars.map(c => (c as any)[f.id]);
              bounds[f.id] = { min: Math.min(...vals), max: Math.max(...vals) };
          } else {
              bounds[f.id] = { min: 0, max: 100 };
          }
      });

      return cars.map(car => {
          return selectedFeatures.map(fid => {
              let val: number;
              if (['urbanPracticality', 'longTripComfort', 'familyFriendliness', 'ecoImage', 'maintenanceRisk'].includes(fid)) {
                 val = car.lifestyle[fid as keyof typeof car.lifestyle];
              } else {
                 val = (car as any)[fid];
              }
              const { min, max } = bounds[fid];
              return max === min ? 0 : (val - min) / (max - min);
          });
      });
  };

  const { points, profiles } = useMemo(() => {
      if (cars.length === 0) return { points: [], profiles: [] };

      const vectors = getPreparedVectors();

      // 2. Run Clustering Algorithm
      let assignments: number[] = [];
      
      if (algo === 'none') {
          assignments = new Array(cars.length).fill(0) as number[];
      } else if (algo === 'kmeans' || algo === 'gmm') {
          // Note: Simulating GMM via K-Means for frontend perf
          assignments = runKMeans(vectors, algoParams.k, 15);
      } else if (algo === 'dbscan' || algo === 'hdbscan') {
          // Note: Simulating HDBSCAN via DBSCAN for frontend perf
          assignments = runDBSCAN(vectors, algoParams.epsilon, algoParams.minPts);
      }

      // 3. Calculate Projection (Visualization Coordinates)
      const bounds: Record<string, {min: number, max: number}> = {};
      FEATURE_OPTIONS.forEach(f => {
          if (['price', 'year', 'odometer'].includes(f.id)) {
              const vals = cars.map(c => (c as any)[f.id]);
              bounds[f.id] = { min: Math.min(...vals), max: Math.max(...vals) };
          }
      });

      const projectedPoints = cars.map((car, i) => {
          let x = 0, y = 0;
          
          if (visMethod === 'pca') {
              x = car.pcaFeatures.component1;
              y = car.pcaFeatures.component2;
          } else if (visMethod === 'tsne') {
              x = car.embedding[0];
              y = car.embedding[1];
          } else if (visMethod === 'lifestyle_map') {
              x = car.lifestyle.urbanPracticality - car.lifestyle.longTripComfort;
              y = car.lifestyle.familyFriendliness - car.lifestyle.maintenanceRisk;
          } else if (visMethod === 'specs_map') {
              const normPrice = normalize(car.price, bounds.price.min, bounds.price.max);
              const normYear = normalize(car.year, bounds.year.min, bounds.year.max);
              const normOdo = normalize(car.odometer, bounds.odometer.min, bounds.odometer.max);
              x = normPrice * 10;
              y = (normYear - normOdo) * 10;
          }

          return { 
              id: car.id, 
              x, 
              y, 
              cluster: assignments[i], 
              car 
          };
      });

      // 4. Generate Profiles
      const distinctClusters = Array.from(new Set(assignments)).sort((a,b) => a-b);
      const clusterProfiles: ClusterProfile[] = [];

      distinctClusters.forEach((cId, idx) => {
          const clusterPoints = projectedPoints.filter(p => p.cluster === cId);
          if (clusterPoints.length === 0) return;
          
          const isNoise = cId === -1;
          const count = clusterPoints.length;
          
          // Averages
          const avgPrice = clusterPoints.reduce((s, p) => s + p.car.price, 0) / count;
          const avgYear = clusterPoints.reduce((s, p) => s + p.car.year, 0) / count;
          
          // Modes
          const topType = getMode(clusterPoints.map(p => p.car.type));
          const topMake = getMode(clusterPoints.map(p => p.car.manufacturer));

          // Lifestyle
          const lsScores = {
              'Urban': clusterPoints.reduce((s, p) => s + p.car.lifestyle.urbanPracticality, 0) / count,
              'Comfort': clusterPoints.reduce((s, p) => s + p.car.lifestyle.longTripComfort, 0) / count,
              'Family': clusterPoints.reduce((s, p) => s + p.car.lifestyle.familyFriendliness, 0) / count,
              'Eco': clusterPoints.reduce((s, p) => s + p.car.lifestyle.ecoImage, 0) / count,
          };
          const dominantEntry = Object.entries(lsScores).reduce((a, b) => a[1] > b[1] ? a : b);

          // Label Generation
          let label = `Cluster ${cId + 1}`;
          if (isNoise) label = "Noise / Outliers";
          else {
             const priceLabel = avgPrice > 40000 ? 'Luxury' : avgPrice > 20000 ? 'Premium' : 'Budget';
             const ageLabel = avgYear > 2018 ? 'Modern' : avgYear > 2012 ? 'Mid-Age' : 'Vintage';
             label = `${priceLabel} ${ageLabel} ${topType}s`;
          }

          clusterProfiles.push({
              id: cId,
              color: isNoise ? noiseColor : colors[cId % colors.length],
              label,
              count,
              avgPrice,
              avgYear,
              topMake,
              topType,
              dominantLifestyle: { label: dominantEntry[0], score: dominantEntry[1] },
              carIds: clusterPoints.map(p => p.id),
              isNoise
          });
      });

      return { points: projectedPoints, profiles: clusterProfiles };

  }, [cars, selectedFeatures, visMethod, algo, algoParams]);

  const handleAutoTune = async () => {
      setIsTuning(true);
      
      // Use setTimeout to allow UI to render "Loading" state
      setTimeout(() => {
          const vectors = getPreparedVectors();
          let bestScore = -Infinity;
          let bestParam = 0;

          if (algo === 'kmeans' || algo === 'gmm') {
              // Tune K (Range 2 to 6)
              for (let k = 2; k <= 6; k++) {
                  const labels = runKMeans(vectors, k, 10);
                  const score = calculateSilhouetteScore(vectors, labels);
                  if (score > bestScore) {
                      bestScore = score;
                      bestParam = k;
                  }
              }
              setAlgoParams(prev => ({ ...prev, k: bestParam || 3 }));
          } else if (algo === 'dbscan' || algo === 'hdbscan') {
              // Tune Epsilon
              for (let eps = 0.08; eps <= 0.35; eps += 0.03) {
                  const labels = runDBSCAN(vectors, eps, algoParams.minPts);
                  const score = calculateSilhouetteScore(vectors, labels);
                  if (score > bestScore) {
                      bestScore = score;
                      bestParam = eps;
                  }
              }
              setAlgoParams(prev => ({ ...prev, epsilon: Number(bestParam.toFixed(3)) }));
          }
          
          setIsTuning(false);
      }, 50);
  };
  
  const handleClusterSelect = (clusterIds: string[]) => {
     const allSelected = clusterIds.every(id => globalSelection.includes(id));
     if (allSelected) {
         setGlobalSelection(globalSelection.filter(id => !clusterIds.includes(id)));
     } else {
         const newSet = new Set([...globalSelection, ...clusterIds]);
         setGlobalSelection(Array.from(newSet));
     }
  };

  const toggleFeature = (fid: string) => {
      if (selectedFeatures.includes(fid)) {
          setSelectedFeatures(selectedFeatures.filter(f => f !== fid));
      } else {
          setSelectedFeatures([...selectedFeatures, fid]);
      }
  };

  return (
    <div className="h-full flex flex-col md:flex-row p-4 gap-4 bg-slate-50 relative overflow-hidden">
      
      {/* LEFT: Chart Area */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col min-h-[300px] relative">
        <div className="flex justify-between items-start mb-2 z-10">
            <div>
                <h3 className="font-bold text-slate-800">Cluster Analysis</h3>
                <div className="flex items-center gap-2 text-xs text-slate-500 mt-1">
                    <span className="uppercase font-semibold tracking-wider">{visMethod.replace('_', ' ')}</span>
                    <span>•</span>
                    <span className="capitalize">{algo.replace('_', ' ')}</span>
                </div>
            </div>
            
            <div className="relative">
                <button 
                  onClick={() => setShowSettings(!showSettings)}
                  className={`p-2 rounded-lg border transition-all flex items-center gap-2 text-xs font-medium ${showSettings ? 'bg-blue-50 border-blue-200 text-blue-700 shadow-sm' : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'}`}
                >
                    <Sliders size={14} />
                    <span>Configuration</span>
                </button>
            </div>
        </div>

        {/* SETTINGS PANEL OVERLAY */}
        {showSettings && (
            <div className="absolute top-14 right-4 z-40 w-72 bg-white/95 backdrop-blur-sm rounded-xl border border-slate-200 shadow-2xl flex flex-col max-h-[85%] overflow-y-auto animate-in fade-in slide-in-from-top-2">
                <div className="p-4 space-y-5">
                    
                    {/* 1. Clustering Basis */}
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <Activity size={12} className="text-blue-600" />
                            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Clustering Basis (Features)</h4>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                            {FEATURE_OPTIONS.map(opt => {
                                const active = selectedFeatures.includes(opt.id);
                                return (
                                    <button
                                        key={opt.id}
                                        onClick={() => toggleFeature(opt.id)}
                                        className={`flex items-center gap-2 px-2 py-1.5 rounded text-[10px] font-medium border transition-all ${active ? 'bg-blue-50 border-blue-200 text-blue-700' : 'bg-slate-50 border-slate-100 text-slate-500 hover:bg-slate-100'}`}
                                    >
                                        <div className={`w-3 h-3 rounded-full flex items-center justify-center border ${active ? 'bg-blue-500 border-blue-500' : 'bg-white border-slate-300'}`}>
                                            {active && <Check size={8} className="text-white" />}
                                        </div>
                                        {opt.label}
                                    </button>
                                )
                            })}
                        </div>
                    </div>

                    <div className="h-px bg-slate-100"></div>

                    {/* 2. Visualization */}
                    <div>
                        <div className="flex items-center gap-2 mb-2">
                            <Settings2 size={12} className="text-purple-600" />
                            <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Visualization Method</h4>
                        </div>
                        <select 
                            value={visMethod} 
                            onChange={(e) => setVisMethod(e.target.value as any)}
                            className="w-full text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-purple-500"
                        >
                            <option value="pca">PCA (Principal Component Analysis)</option>
                            <option value="tsne">t-SNE (Manifold Learning)</option>
                            <option value="lifestyle_map">Lifestyle Map (Urban vs Family)</option>
                            <option value="specs_map">Specs Map (Price vs Age)</option>
                        </select>
                    </div>

                    <div className="h-px bg-slate-100"></div>

                    {/* 3. Algorithm */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                                <RefreshCw size={12} className="text-emerald-600" />
                                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Clustering Algorithm</h4>
                            </div>
                            {algo !== 'none' && (
                                <button 
                                    onClick={handleAutoTune}
                                    disabled={isTuning}
                                    className="flex items-center gap-1 text-[9px] bg-emerald-50 text-emerald-600 px-2 py-1 rounded border border-emerald-200 hover:bg-emerald-100 transition-colors disabled:opacity-50"
                                    title="Automatically find best parameters"
                                >
                                    {isTuning ? <Loader2 size={10} className="animate-spin" /> : <Sparkles size={10} />}
                                    {isTuning ? 'Tuning...' : 'Auto-Tune'}
                                </button>
                            )}
                        </div>
                        
                        <select 
                            value={algo} 
                            onChange={(e) => setAlgo(e.target.value as any)}
                            className="w-full text-xs bg-slate-50 border border-slate-200 rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-emerald-500 mb-3"
                        >
                            <option value="kmeans">K-Means</option>
                            <option value="gmm">Gaussian Mixture (GMM)</option>
                            <option value="dbscan">DBSCAN (Density-Based)</option>
                            <option value="hdbscan">HDBSCAN (Hierarchical)</option>
                            <option value="none">None (No Clustering)</option>
                        </select>

                        {/* Dynamic Params */}
                        {(algo === 'kmeans' || algo === 'gmm') && (
                            <div>
                                <div className="flex justify-between mb-1">
                                    <span className="text-[10px] text-slate-500">Cluster Count (k)</span>
                                    <span className="text-[10px] font-mono font-bold">{algoParams.k}</span>
                                </div>
                                <input 
                                    type="range" min="2" max="8" step="1" 
                                    value={algoParams.k} 
                                    onChange={(e) => setAlgoParams({...algoParams, k: Number(e.target.value)})}
                                    className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                />
                            </div>
                        )}

                        {(algo === 'dbscan' || algo === 'hdbscan') && (
                            <div className="space-y-3">
                                <div>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-[10px] text-slate-500">Epsilon (Radius)</span>
                                        <span className="text-[10px] font-mono font-bold">{algoParams.epsilon}</span>
                                    </div>
                                    <input 
                                        type="range" min="0.05" max="0.5" step="0.01" 
                                        value={algoParams.epsilon} 
                                        onChange={(e) => setAlgoParams({...algoParams, epsilon: Number(e.target.value)})}
                                        className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                    />
                                </div>
                                <div>
                                    <div className="flex justify-between mb-1">
                                        <span className="text-[10px] text-slate-500">Min Points</span>
                                        <span className="text-[10px] font-mono font-bold">{algoParams.minPts}</span>
                                    </div>
                                    <input 
                                        type="range" min="2" max="10" step="1" 
                                        value={algoParams.minPts} 
                                        onChange={(e) => setAlgoParams({...algoParams, minPts: Number(e.target.value)})}
                                        className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                                    />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
                <div className="bg-slate-50 p-2 border-t border-slate-200 text-center">
                    <button onClick={() => setShowSettings(false)} className="text-[10px] text-slate-400 hover:text-slate-600 font-medium">
                        Close Settings
                    </button>
                </div>
            </div>
        )}

        {/* CHART */}
        <div className="flex-1 min-h-0 relative z-0">
            <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 10, right: 10, bottom: 10, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" dataKey="x" hide />
                <YAxis type="number" dataKey="y" hide />
                <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            const profile = profiles.find(p => p.id === d.cluster);
                            return (
                                <div className="bg-white p-2 border border-slate-200 shadow-lg rounded text-xs z-50">
                                    <div className="flex items-center gap-2 mb-1 pb-1 border-b border-slate-100">
                                        <div className="w-2 h-2 rounded-full" style={{backgroundColor: profile?.color}}></div>
                                        <span className="font-bold text-slate-700">{profile?.label || 'Unassigned'}</span>
                                    </div>
                                    <p className="font-medium text-slate-800">{d.car.year} {d.car.manufacturer}</p>
                                    <p className="text-slate-500 capitalize">{d.car.type} • ${d.car.price.toLocaleString()}</p>
                                </div>
                            );
                        }
                        return null;
                    }}
                />
                {profiles.map((profile) => (
                   <Scatter 
                    key={profile.id}
                    name={profile.label}
                    data={points.filter(p => p.cluster === profile.id)}
                    fill={profile.color}
                    onClick={(p) => handleClusterSelect([p.id])}
                    shape={profile.isNoise ? "cross" : "circle"}
                   >
                    {points.filter(p => p.cluster === profile.id).map((entry, i) => {
                        const isSelected = globalSelection.includes(entry.id);
                        const isDimmed = globalSelection.length > 0 && !isSelected;
                        return (
                            <Cell 
                                key={`cell-${i}`} 
                                fillOpacity={isDimmed ? 0.1 : (profile.isNoise ? 0.5 : 0.7)} 
                                stroke={isSelected ? '#000' : 'none'}
                                strokeWidth={isSelected ? 1.5 : 0}
                                r={isSelected ? 5 : (profile.isNoise ? 2 : 3)}
                            />
                        )
                    })}
                   </Scatter>
                ))}
            </ScatterChart>
            </ResponsiveContainer>
        </div>
      </div>

      {/* RIGHT: Insight Cards */}
      <div className="w-full md:w-80 flex flex-col gap-3 h-full overflow-hidden flex-shrink-0">
         <div className="flex items-center gap-2 pb-2 border-b border-slate-200 shrink-0">
             <Activity size={16} className="text-blue-600" />
             <h3 className="font-bold text-slate-700">Cluster Insights</h3>
             <span className="text-xs text-slate-400 ml-auto">{cars.length} items</span>
         </div>

         <div className="overflow-y-auto flex-1 pr-1 space-y-3">
             {profiles.length === 0 && (
                 <div className="text-center p-8 text-slate-400 text-xs">
                     No clusters found. Try adjusting parameters.
                 </div>
             )}
             {profiles.map(profile => {
                 const isSelected = profile.carIds.every(id => globalSelection.includes(id));
                 const partiallySelected = !isSelected && profile.carIds.some(id => globalSelection.includes(id));

                 return (
                     <div 
                        key={profile.id}
                        onClick={() => handleClusterSelect(profile.carIds)}
                        className={`group p-3 rounded-xl border transition-all cursor-pointer relative overflow-hidden ${
                            isSelected 
                            ? 'bg-blue-50 border-blue-200 shadow-sm' 
                            : 'bg-white border-slate-200 hover:border-slate-300 hover:shadow-md'
                        }`}
                     >
                         <div className={`absolute top-0 left-0 w-1 h-full`} style={{backgroundColor: profile.color}}></div>
                         
                         {/* Header */}
                         <div className="flex justify-between items-start mb-2 pl-2">
                             <div>
                                 <h4 className="font-bold text-sm text-slate-800 leading-tight">{profile.label}</h4>
                                 <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1.5">
                                     <span className="bg-slate-100 px-1.5 rounded-full">{profile.count} cars</span>
                                     <span>•</span>
                                     <span className="capitalize">{profile.topMake} dominant</span>
                                 </div>
                             </div>
                             <div className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${isSelected ? 'bg-blue-500 border-blue-500' : 'border-slate-300'}`}>
                                 {isSelected && <RefreshCw size={10} className="text-white" />}
                                 {partiallySelected && <div className="w-2 h-2 bg-blue-400 rounded-sm" />}
                             </div>
                         </div>

                         {!profile.isNoise && (
                             <>
                                {/* Stats Grid */}
                                <div className="grid grid-cols-2 gap-2 pl-2 mb-3">
                                    <div className="bg-slate-50 p-1.5 rounded">
                                        <div className="flex items-center gap-1 text-[9px] text-slate-400 uppercase font-bold">
                                            <DollarSign size={10} /> Avg Price
                                        </div>
                                        <div className="text-xs font-semibold text-slate-700">${(profile.avgPrice / 1000).toFixed(1)}k</div>
                                    </div>
                                    <div className="bg-slate-50 p-1.5 rounded">
                                        <div className="flex items-center gap-1 text-[9px] text-slate-400 uppercase font-bold">
                                            <Calendar size={10} /> Avg Year
                                        </div>
                                        <div className="text-xs font-semibold text-slate-700">{Math.round(profile.avgYear)}</div>
                                    </div>
                                </div>

                                {/* Lifestyle Highlight */}
                                <div className="pl-2">
                                    <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                                        <div className="flex items-center gap-1">
                                            <Zap size={10} className="text-amber-500" />
                                            <span>Top Trait: <b>{profile.dominantLifestyle.label}</b></span>
                                        </div>
                                        <span className="font-mono">{profile.dominantLifestyle.score.toFixed(0)}/100</span>
                                    </div>
                                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                                        <div 
                                            className="h-full rounded-full transition-all duration-500" 
                                            style={{ 
                                                width: `${profile.dominantLifestyle.score}%`,
                                                backgroundColor: profile.color
                                            }} 
                                        />
                                    </div>
                                </div>
                             </>
                         )}
                         {profile.isNoise && (
                             <div className="pl-2 text-[10px] text-slate-400 italic">
                                 Points that did not fit well into other density-based clusters.
                             </div>
                         )}
                     </div>
                 );
             })}
         </div>
      </div>
    </div>
  );
};
