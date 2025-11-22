import React, { useState, useMemo, useEffect } from 'react';
import { Car } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Legend, Cell } from 'recharts';
import { Settings2, RefreshCw } from 'lucide-react';

interface SummarizeProps {
  cars: Car[];
  globalSelection: string[];
  setGlobalSelection: (ids: string[]) => void;
}

// Simple K-Means implementation for the browser
const kMeans = (data: {x: number, y: number, id: string}[], k: number, iterations: number) => {
    if (data.length === 0) return [];
    
    // Initialize centroids randomly
    let centroids = Array.from({ length: k }).map(() => ({
        x: Math.random() * 20 - 10, 
        y: Math.random() * 20 - 10
    }));

    let assignments = new Array(data.length).fill(0);

    for (let i = 0; i < iterations; i++) {
        // Assign points to nearest centroid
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
        
        centroids = newCentroids.map(c => ({
            x: c.count ? c.x / c.count : Math.random() * 20 - 10,
            y: c.count ? c.y / c.count : Math.random() * 20 - 10
        }));
    }
    
    return assignments;
};

export const Summarize: React.FC<SummarizeProps> = ({ cars, globalSelection, setGlobalSelection }) => {
  // Hyperparameters
  const [clusterK, setClusterK] = useState(5);
  const [clusterBasis, setClusterBasis] = useState<'lifestyle' | 'specs' | 'mixed'>('lifestyle');
  const [showSettings, setShowSettings] = useState(false);

  // Data Processing for Clusters
  const processedData = useMemo(() => {
      // 1. Feature Extraction & Projection (Simulated Projection based on selected basis)
      const points = cars.map(car => {
          let x = 0;
          let y = 0;
          
          // Normalize attributes roughly 0-1 for math
          const normPrice = (car.price - 5000) / 50000;
          const normOdo = (car.odometer - 0) / 200000;
          const normYear = (car.year - 2000) / 23;

          if (clusterBasis === 'lifestyle') {
              // Project based on lifestyle attributes
              x = (car.lifestyle.urbanPracticality - car.lifestyle.longTripComfort) * 2 + (Math.random() * 0.5);
              y = (car.lifestyle.familyFriendliness - car.lifestyle.ecoImage) * 2 + (Math.random() * 0.5);
          } else if (clusterBasis === 'specs') {
              // Project based on hard specs
              x = (normPrice - normOdo) * 10;
              y = (normYear - 0.5) * 10 + (Math.random());
          } else {
              // Mixed
              x = car.pcaFeatures.component1;
              y = car.pcaFeatures.component2;
          }

          return { id: car.id, x, y, original: car };
      });

      // 2. Run Clustering
      const clusters = kMeans(points, clusterK, 10);

      // 3. Combine
      return points.map((p, i) => ({
          ...p,
          cluster: clusters[i],
          name: `${p.original.year} ${p.original.manufacturer}`
      }));

  }, [cars, clusterBasis, clusterK]);

  const colors = ['#ef4444', '#f97316', '#f59e0b', '#84cc16', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#d946ef', '#f43f5e'];
  
  const handlePointClick = (id: string) => {
     if (globalSelection.includes(id)) {
         setGlobalSelection(globalSelection.filter(sid => sid !== id));
     } else {
         setGlobalSelection([...globalSelection, id]);
     }
  };

  return (
    <div className="h-full p-2 flex flex-col select-none pt-8 relative">
      {/* Controls Overlay */}
      <div className="absolute top-2 right-2 z-20 flex flex-col items-end gap-2">
        <button 
           onClick={() => setShowSettings(!showSettings)}
           className={`p-1.5 rounded shadow-sm border transition-all ${showSettings ? 'bg-slate-200 text-slate-800' : 'bg-white text-slate-500 hover:text-slate-800'}`}
        >
            <Settings2 size={14} />
        </button>
        
        {showSettings && (
            <div className="bg-white p-3 rounded-lg shadow-lg border border-slate-200 w-48 space-y-3 animate-in slide-in-from-top-2 duration-200">
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Feature Basis</label>
                    <select 
                        value={clusterBasis} 
                        onChange={(e) => setClusterBasis(e.target.value as any)}
                        className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-900"
                    >
                        <option value="lifestyle">Lifestyle (Soft)</option>
                        <option value="specs">Specs (Hard)</option>
                        <option value="mixed">Mixed (PCA)</option>
                    </select>
                </div>
                <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1 flex justify-between">
                        <span>Clusters (k)</span>
                        <span>{clusterK}</span>
                    </label>
                    <input 
                        type="range" 
                        min="2" 
                        max="9" 
                        step="1" 
                        value={clusterK}
                        onChange={(e) => setClusterK(Number(e.target.value))}
                        className="w-full h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer"
                    />
                </div>
                <div className="pt-1 border-t border-slate-100">
                     <div className="flex items-center gap-2 text-[10px] text-slate-400">
                        <RefreshCw size={10} className="animate-spin-slow" />
                        <span>Real-time KMeans</span>
                     </div>
                </div>
            </div>
        )}
      </div>

      <div className="flex-1 relative overflow-hidden">
         <div className="absolute inset-0 pointer-events-none opacity-30" 
              style={{backgroundImage: 'radial-gradient(#cbd5e1 1px, transparent 1px)', backgroundSize: '20px 20px'}}>
         </div>

        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart 
            margin={{ top: 10, right: 10, bottom: 10, left: 10 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
            <XAxis type="number" dataKey="x" hide />
            <YAxis type="number" dataKey="y" hide />
            <Tooltip cursor={{ strokeDasharray: '3 3' }} contentStyle={{fontSize: '10px'}} />
            <Legend wrapperStyle={{ bottom: 0, fontSize: '10px' }} iconType="circle" iconSize={8} />
            
            {/* Render clusters dynamically */}
            {Array.from({ length: clusterK }).map((_, idx) => (
               <Scatter 
                key={`cluster-${idx}`}
                name={`Cluster ${idx + 1}`}
                data={processedData.filter(p => p.cluster === idx)}
                fill={colors[idx % colors.length]}
                onClick={(p: any) => handlePointClick(p.id)}
               >
                {processedData.filter(p => p.cluster === idx).map((entry, i) => {
                    const isSelected = globalSelection.includes(entry.id);
                    const isDimmed = globalSelection.length > 0 && !isSelected;
                    return (
                        <Cell 
                            key={`cell-${idx}-${i}`} 
                            fillOpacity={isDimmed ? 0.1 : 0.8} 
                            stroke={isSelected ? '#000' : 'none'}
                            strokeWidth={isSelected ? 1 : 0}
                        />
                    )
                })}
               </Scatter>
            ))}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};