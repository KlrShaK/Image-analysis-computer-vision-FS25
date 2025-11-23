
import React, { useState, useMemo } from 'react';
import { Car } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Legend, Cell, ReferenceLine } from 'recharts';
import { Settings2, RefreshCw, Users, DollarSign, Calendar, Zap, Activity } from 'lucide-react';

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
    centroid: { x: number, y: number };
}

// Helper to find mode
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

// Helper to generate descriptive cluster names
const generateClusterLabel = (price: number, year: number, type: string) => {
    let priceLabel = 'Budget';
    if (price > 45000) priceLabel = 'Luxury';
    else if (price > 25000) priceLabel = 'Premium';
    else if (price > 12000) priceLabel = 'Mid-Range';

    let ageLabel = 'Vintage';
    if (year > 2020) ageLabel = 'New';
    else if (year > 2016) ageLabel = 'Modern';
    else if (year > 2010) ageLabel = 'Used';

    return `${priceLabel} ${ageLabel} ${type}s`;
};

// Simple K-Means implementation
const kMeans = (data: {x: number, y: number, id: string}[], k: number, iterations: number) => {
    if (data.length === 0) return [];
    
    // Initialize centroids (Pick random points to start to ensure better spread than random coordinates)
    let centroids = Array.from({ length: k }).map(() => {
        const randomIdx = Math.floor(Math.random() * data.length);
        return { x: data[randomIdx].x, y: data[randomIdx].y };
    });

    let assignments = new Array(data.length).fill(0);

    for (let i = 0; i < iterations; i++) {
        // Assign points
        data.forEach((point, idx) => {
            let minDist = Infinity;
            let clusterIdx = 0;
            centroids.forEach((c, cIdx) => {
                const dist = Math.hypot(point.x - c.x, point.y - c.y);
                if (dist < minDist) {
                    minDist = dist;
                    clusterIdx = cIdx;
                }
            });
            assignments[idx] = clusterIdx;
        });

        // Recompute centroids
        const newCentroids = Array.from({ length: k }).map(() => ({ x: 0, y: 0, count: 0 }));
        data.forEach((point, idx) => {
            const c = newCentroids[assignments[idx]];
            c.x += point.x;
            c.y += point.y;
            c.count++;
        });
        
        // Update centroids
        centroids = newCentroids.map((c, idx) => {
            // If a cluster becomes empty, re-initialize it randomly
            if (c.count === 0) return { x: Math.random() * 20 - 10, y: Math.random() * 20 - 10 };
            return { x: c.x / c.count, y: c.y / c.count };
        });
    }
    
    return assignments;
};

export const Summarize = ({ cars, globalSelection, setGlobalSelection }: SummarizeProps) => {
  // Hyperparameters
  const [clusterK, setClusterK] = useState(4);
  const [clusterBasis, setClusterBasis] = useState('mixed' as 'lifestyle' | 'specs' | 'mixed');
  const [showSettings, setShowSettings] = useState(false);

  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#d946ef'];

  // Data Processing for Clusters
  const { points, profiles } = useMemo(() => {
      if (cars.length === 0) return { points: [], profiles: [] };

      // 1. Feature Extraction & Projection
      const rawPoints = cars.map(car => {
          let x = 0;
          let y = 0;
          
          const normPrice = (car.price - 5000) / 50000;
          const normOdo = (car.odometer - 0) / 200000;
          const normYear = (car.year - 2000) / 23;

          if (clusterBasis === 'lifestyle') {
              // X: Urban vs Long Trip, Y: Eco vs Family
              x = (car.lifestyle.urbanPracticality - car.lifestyle.longTripComfort);
              y = (car.lifestyle.familyFriendliness - car.lifestyle.maintenanceRisk); // Use risk as inverse axis
          } else if (clusterBasis === 'specs') {
              // X: Price/Luxury, Y: Usage/Age
              x = normPrice * 100;
              y = (normYear - normOdo) * 100;
          } else {
              // Mixed: PCA (Pre-calculated in data service)
              x = car.pcaFeatures.component1;
              y = car.pcaFeatures.component2;
          }

          return { id: car.id, x, y, car };
      });

      // 2. Run Clustering
      const assignments = kMeans(rawPoints, clusterK, 15);

      // 3. Combine & Profiling
      const mappedPoints = rawPoints.map((p, i) => ({
          ...p,
          cluster: assignments[i]
      }));

      // 4. Generate Profiles
      const clusterProfiles: ClusterProfile[] = [];
      
      for(let i=0; i<clusterK; i++) {
          const clusterPoints = mappedPoints.filter(p => p.cluster === i);
          const count = clusterPoints.length;
          
          if (count === 0) continue;

          const prices = clusterPoints.map(p => p.car.price);
          const years = clusterPoints.map(p => p.car.year);
          const avgPrice = prices.reduce((a,b) => a+b, 0) / count;
          const avgYear = years.reduce((a,b) => a+b, 0) / count;
          
          const types = clusterPoints.map(p => p.car.type);
          const topType = getMode(types);
          
          const makes = clusterPoints.map(p => p.car.manufacturer);
          const topMake = getMode(makes);

          // Find dominant lifestyle
          const lsScores = {
              'Urban': clusterPoints.reduce((s, p) => s + p.car.lifestyle.urbanPracticality, 0) / count,
              'Comfort': clusterPoints.reduce((s, p) => s + p.car.lifestyle.longTripComfort, 0) / count,
              'Family': clusterPoints.reduce((s, p) => s + p.car.lifestyle.familyFriendliness, 0) / count,
              'Eco': clusterPoints.reduce((s, p) => s + p.car.lifestyle.ecoImage, 0) / count,
          };
          
          const dominantEntry = Object.entries(lsScores).reduce((a, b) => a[1] > b[1] ? a : b);

          clusterProfiles.push({
              id: i,
              color: colors[i % colors.length],
              label: generateClusterLabel(avgPrice, avgYear, topType),
              count,
              avgPrice,
              avgYear,
              topMake,
              topType,
              dominantLifestyle: { label: dominantEntry[0], score: dominantEntry[1] },
              carIds: clusterPoints.map(p => p.id),
              centroid: {
                  x: clusterPoints.reduce((s, p) => s + p.x, 0) / count,
                  y: clusterPoints.reduce((s, p) => s + p.y, 0) / count
              }
          });
      }

      return { points: mappedPoints, profiles: clusterProfiles };

  }, [cars, clusterBasis, clusterK]);

  
  const handleClusterSelect = (clusterIds: string[]) => {
     // If all ids in this cluster are already selected, deselect them.
     // Otherwise, select them (exclusive or additive logic).
     // Here we do additive for flexibility.
     const allSelected = clusterIds.every(id => globalSelection.includes(id));
     
     if (allSelected) {
         setGlobalSelection(globalSelection.filter(id => !clusterIds.includes(id)));
     } else {
         // Add unique
         const newSet = new Set([...globalSelection, ...clusterIds]);
         setGlobalSelection(Array.from(newSet));
     }
  };

  const getBasisLabel = () => {
      switch(clusterBasis) {
          case 'lifestyle': return 'Lifestyle Attributes (Urban vs Comfort)';
          case 'specs': return 'Raw Specs (Price vs Age/Use)';
          default: return 'Mixed Features (PCA)';
      }
  }

  return (
    <div className="h-full flex flex-col md:flex-row p-4 gap-4 bg-slate-50 relative overflow-hidden">
      
      {/* LEFT: Chart Area */}
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col min-h-[300px]">
        <div className="flex justify-between items-start mb-2">
            <div>
                <h3 className="font-bold text-slate-800">Cluster Distribution</h3>
                <p className="text-xs text-slate-500">Projected by: {getBasisLabel()}</p>
            </div>
            
            <div className="relative z-20">
                <button 
                onClick={() => setShowSettings(!showSettings)}
                className={`p-2 rounded-lg border transition-all flex items-center gap-2 text-xs font-medium ${showSettings ? 'bg-slate-100 border-slate-300 text-slate-800' : 'bg-white border-slate-200 text-slate-500 hover:border-slate-300'}`}
                >
                    <Settings2 size={14} />
                    <span>Config</span>
                </button>
                
                {showSettings && (
                    <div className="absolute right-0 mt-2 bg-white p-4 rounded-xl shadow-xl border border-slate-200 w-64 space-y-4 animate-in fade-in slide-in-from-top-2 z-50">
                        <div>
                            <label className="block text-[10px] font-bold text-slate-500 uppercase mb-2">Clustering Basis</label>
                            <div className="grid grid-cols-3 gap-1">
                                {['lifestyle', 'specs', 'mixed'].map(mode => (
                                    <button
                                        key={mode}
                                        onClick={() => setClusterBasis(mode as any)}
                                        className={`px-2 py-1.5 text-xs rounded border capitalize ${clusterBasis === mode ? 'bg-blue-50 border-blue-200 text-blue-700 font-medium' : 'bg-white border-slate-200 text-slate-600'}`}
                                    >
                                        {mode}
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div>
                            <div className="flex justify-between mb-2">
                                <label className="text-[10px] font-bold text-slate-500 uppercase">Cluster Count (k)</label>
                                <span className="text-xs font-mono bg-slate-100 px-1.5 rounded">{clusterK}</span>
                            </div>
                            <input 
                                type="range" 
                                min="2" 
                                max="8" 
                                step="1" 
                                value={clusterK}
                                onChange={(e) => setClusterK(Number(e.target.value))}
                                className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-blue-600"
                            />
                            <p className="text-[10px] text-slate-400 mt-1">More clusters = finer segments</p>
                        </div>
                    </div>
                )}
            </div>
        </div>

        <div className="flex-1 min-h-0">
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
                                        <span className="font-bold text-slate-700">{profile?.label}</span>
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
                   >
                    {points.filter(p => p.cluster === profile.id).map((entry, i) => {
                        const isSelected = globalSelection.includes(entry.id);
                        const isDimmed = globalSelection.length > 0 && !isSelected;
                        return (
                            <Cell 
                                key={`cell-${i}`} 
                                fillOpacity={isDimmed ? 0.1 : 0.6} 
                                stroke={isSelected ? '#000' : 'none'}
                                strokeWidth={isSelected ? 1.5 : 0}
                                r={isSelected ? 5 : 3}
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
             <span className="text-xs text-slate-400 ml-auto">{cars.length} cars</span>
         </div>

         <div className="overflow-y-auto flex-1 pr-1 space-y-3">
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
                     </div>
                 );
             })}
         </div>
      </div>
    </div>
  );
};
