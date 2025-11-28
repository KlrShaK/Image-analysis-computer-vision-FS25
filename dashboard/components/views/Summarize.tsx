
import React, { useState, useMemo } from 'react';
import { Car } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Cell, BarChart, Bar, Label } from 'recharts';
import { Sliders, Sparkles, Loader2, ChevronDown, ChevronUp } from 'lucide-react';

interface SummarizeProps {
  cars: Car[];
  globalSelection: string[];
  setGlobalSelection: (ids: string[]) => void;
  compareList: string[];
  compareColors: string[];
}

// REAL ALGORITHMS (No Mock)
// Euclidean Distance
const dist = (a: number[], b: number[]) => Math.sqrt(a.reduce((sum, val, i) => sum + (val - b[i]) ** 2, 0));

// Simple Client-Side PCA for Visualization (Power Iteration Method)
const performPCA = (data: number[][]) => {
    const n = data.length;
    const m = data[0].length;
    if (n === 0 || m === 0) return { projected: [], transform: null };

    // 1. Center Data
    const means = Array(m).fill(0);
    data.forEach(row => row.forEach((v, i) => means[i] += v));
    means.forEach((_, i) => means[i] /= n);
    const centered = data.map(row => row.map((v, i) => v - means[i]));

    // 2. Compute Covariance Matrix (m x m) - symmetric
    const cov = Array.from({length: m}, () => Array(m).fill(0));
    for(let i=0; i<m; i++) {
        for(let j=i; j<m; j++) { // symmetric optimization
            let sum = 0;
            for(let k=0; k<n; k++) sum += centered[k][i] * centered[k][j];
            const val = sum / (n-1);
            cov[i][j] = val;
            cov[j][i] = val;
        }
    }

    // 3. Power Iteration to find 1st Eigenvector (PC1)
    const getEigenvector = (matrix: number[][]) => {
        let v = Array(m).fill(1).map(() => Math.random());
        let norm = Math.sqrt(v.reduce((s,x)=>s+x*x,0));
        v = v.map(x => x/norm);

        for(let iter=0; iter<20; iter++) { // 20 iters usually sufficient for viz
            const nextV = Array(m).fill(0);
            for(let i=0; i<m; i++) {
                for(let j=0; j<m; j++) nextV[i] += matrix[i][j] * v[j];
            }
            norm = Math.sqrt(nextV.reduce((s,x)=>s+x*x,0));
            if (norm < 1e-9) break; 
            v = nextV.map(x => x/norm);
        }
        return v;
    };

    const v1 = getEigenvector(cov);

    // 4. Deflate Matrix to find 2nd Eigenvector (PC2)
    // Calculate Lambda1 (Eigenvalue) = v1 . (C * v1)
    const Cv1 = Array(m).fill(0);
    for(let i=0; i<m; i++) for(let j=0; j<m; j++) Cv1[i] += cov[i][j] * v1[j];
    const lambda1 = v1.reduce((s, x, i) => s + x * Cv1[i], 0);

    // C' = C - lambda1 * v1 * v1^T
    const cov2 = cov.map((row, i) => row.map((val, j) => val - lambda1 * v1[i] * v1[j]));
    const v2 = getEigenvector(cov2);

    // 5. Project Data
    const projected = centered.map(row => ({
        x: row.reduce((s, v, i) => s + v * v1[i], 0),
        y: row.reduce((s, v, i) => s + v * v2[i], 0)
    }));

    return { projected, transform: { means, v1, v2 } };
};


// Robust K-Means with Multiple Restarts (Best-of-N)
const kMeans = (data: number[][], k: number) => {
    if (data.length === 0) return [];

    const runKMeans = () => {
        // Init: K-Means++ style (naive) or just random spread
        let centroids: number[][] = [];
        const usedIndices = new Set<number>();
        while(centroids.length < k && centroids.length < data.length) {
            const idx = Math.floor(Math.random() * data.length);
            if(!usedIndices.has(idx)) {
                centroids.push([...data[idx]]); // Deep copy
                usedIndices.add(idx);
            }
        }

        let assignments = new Array(data.length).fill(0);
        let iterations = 0;
        let changed = true;

        while (changed && iterations < 50) {
            changed = false;
            // Assign
            assignments = data.map(pt => {
                let minDist = Infinity;
                let idx = 0;
                centroids.forEach((c, i) => {
                    const d = dist(pt, c);
                    if (d < minDist) { minDist = d; idx = i; }
                });
                return idx;
            });
            
            // Update Centroids
            const newCentroids = Array.from({length: k}, () => new Array(data[0].length).fill(0));
            const counts = new Array(k).fill(0);
            
            data.forEach((pt, i) => {
                const cluster = assignments[i];
                counts[cluster]++;
                pt.forEach((dim, j) => newCentroids[cluster][j] += dim);
            });
            
            const nextCentroids = newCentroids.map((c, i) => {
                // If cluster is empty, re-initialize this centroid randomly
                if (counts[i] === 0) return data[Math.floor(Math.random() * data.length)]; 
                return c.map(v => v / counts[i]);
            });

            centroids = nextCentroids;
            iterations++;
        }
        
        let totalError = 0;
        data.forEach((pt, i) => {
            totalError += dist(pt, centroids[assignments[i]]);
        });

        return { assignments, error: totalError };
    };

    let bestResult = { assignments: [] as number[], error: Infinity };
    for(let i=0; i<5; i++) {
        const result = runKMeans();
        if(result.error < bestResult.error) {
            bestResult = result;
        }
    }

    return bestResult.assignments;
};

// Actual DBSCAN Implementation
const dbScan = (data: number[][], eps: number, minPts: number) => {
    const n = data.length;
    const labels: number[] = new Array(n).fill(-1); 
    let c = 0;

    for (let i = 0; i < n; i++) {
        if (labels[i] !== -1) continue;

        const neighbors: number[] = [];
        for (let j = 0; j < n; j++) {
            if (dist(data[i], data[j]) <= eps) neighbors.push(j);
        }

        if (neighbors.length < minPts) {
            labels[i] = -2; // Noise
            continue;
        }

        c++;
        labels[i] = c;

        let seed: number[] = [...neighbors];
        for (let k = 0; k < seed.length; k++) {
            const q = seed[k];
            if (labels[q] === -2) labels[q] = c;
            if (labels[q] !== -1) continue;

            labels[q] = c;

            const qNeighbors: number[] = [];
            for (let m = 0; m < n; m++) {
                if (dist(data[q], data[m]) <= eps) qNeighbors.push(m);
            }

            if (qNeighbors.length >= minPts) {
                seed.push(...qNeighbors);
            }
        }
    }

    return labels.map(l => (l === -2 ? -1 : l - 1));
};

export const Summarize = ({ cars, globalSelection, setGlobalSelection, compareList, compareColors }: SummarizeProps) => {
  const [showSettings, setShowSettings] = useState(false);
  const [isTuning, setIsTuning] = useState(false);
  const [expandedCluster, setExpandedCluster] = useState(null as number | null);
  
  const [selectedFeatures, setSelectedFeatures] = useState(['price', 'year', 'urbanPracticality', 'longTripComfort']);
  const [algo, setAlgo] = useState('kmeans' as 'kmeans' | 'dbscan');
  const [algoParams, setAlgoParams] = useState({ k: 4, epsilon: 0.15, minPts: 4 });

  const colors = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#06b6d4'];

  const getPreparedVectors = () => {
      const bounds: Record<string, {min: number, max: number}> = {};
      selectedFeatures.forEach(f => {
          if (['price', 'year', 'odometer'].includes(f)) {
              const vals = cars.map(c => (c as any)[f]);
              bounds[f] = { min: Math.min(...vals), max: Math.max(...vals) };
          } else {
              bounds[f] = { min: 0, max: 100 };
          }
      });

      return cars.map(car => selectedFeatures.map(f => {
          let val = (['price', 'year', 'odometer'].includes(f)) ? (car as any)[f] : car.lifestyle[f as keyof typeof car.lifestyle];
          const range = bounds[f].max - bounds[f].min || 1;
          return (val - bounds[f].min) / range;
      }));
  };

  const calculateSilhouette = (data: number[][], assignments: number[]) => {
      if (data.length === 0) return -1;
      const clusterIndices = new Map<number, number[]>();
      assignments.forEach((c, i) => {
          if (!clusterIndices.has(c)) clusterIndices.set(c, []);
          clusterIndices.get(c)?.push(i);
      });
      
      const validPoints = data.filter((_, i) => assignments[i] !== -1);
      if (validPoints.length === 0 || clusterIndices.size < 2) return -1;

      let sSum = 0;
      let count = 0;
      const sampleStep = data.length > 500 ? 5 : 1;

      for (let i = 0; i < data.length; i+=sampleStep) {
          const cluster = assignments[i];
          if (cluster === -1) continue;
          const ownCluster = clusterIndices.get(cluster) || [];
          if (ownCluster.length < 2) continue;

          let aSum = 0;
          for (const idx of ownCluster) {
              if (i === idx) continue;
              aSum += dist(data[i], data[idx]);
          }
          const a = aSum / (ownCluster.length - 1);

          let minB = Infinity;
          for (const [cId, indices] of clusterIndices.entries()) {
              if (cId === cluster || cId === -1) continue;
              let bSum = 0;
              for (const idx of indices) {
                  bSum += dist(data[i], data[idx]);
              }
              const bMean = bSum / indices.length;
              if (bMean < minB) minB = bMean;
          }
          const b = minB;
          const s = (b - a) / Math.max(a, b);
          sSum += s;
          count++;
      }
      return count > 0 ? sSum / count : -1;
  };

  const handleAutoTune = async () => {
      setIsTuning(true);
      await new Promise(r => setTimeout(r, 100)); 

      const vectors = getPreparedVectors();
      let bestScore = -Infinity;
      let bestParams: any = { ...algoParams };

      if (algo === 'kmeans') {
          for (let k = 2; k <= 6; k++) {
              const assigns = kMeans(vectors, k);
              const score = calculateSilhouette(vectors, assigns);
              if (score > bestScore) {
                  bestScore = score;
                  bestParams = { k };
              }
          }
      } else {
          // Expanded search for DBSCAN
          const epsSteps: number[] = [];
          for(let e = 0.05; e <= 0.6; e += 0.05) epsSteps.push(e);
          
          for (const eps of epsSteps) {
              for(const minPts of [3, 4, 5]) {
                  const assigns = dbScan(vectors, eps, minPts);
                  
                  // We only care if we found at least 2 valid clusters
                  const uniqueClusters = new Set(assigns.filter(a => a !== -1));
                  
                  if (uniqueClusters.size >= 2) {
                      const score = calculateSilhouette(vectors, assigns);
                      if (score > bestScore) {
                          bestScore = score;
                          bestParams = { epsilon: eps, minPts };
                      }
                  }
              }
          }
      }

      setAlgoParams(prev => ({ ...prev, ...bestParams }));
      setIsTuning(false);
  };

  const carIdsHash = useMemo(() => cars.map(c => c.id).sort().join(','), [cars]);

  const { points, profiles, centroids } = useMemo(() => {
      if (cars.length === 0) return { points: [], profiles: [], centroids: [] };
      const vectors = getPreparedVectors();
      let assignments: number[] = [];
      
      if (algo === 'kmeans') {
          assignments = kMeans(vectors, algoParams.k);
      } else {
          assignments = dbScan(vectors, algoParams.epsilon, algoParams.minPts);
      }

      // Projection Logic
      let finalPoints: { x: number; y: number }[];
      const useProjection = selectedFeatures.length > 2;

      if (useProjection) {
          const pca = performPCA(vectors);
          finalPoints = pca.projected;
      } else {
          // Direct mapping
          finalPoints = vectors.map(v => ({ x: v[0], y: v.length > 1 ? v[1] : 0 }));
      }

      const projected = cars.map((car, i) => {
          return {
            id: car.id,
            x: finalPoints[i].x,
            y: finalPoints[i].y,
            cluster: assignments[i],
            car
          };
      });

      const generateClusterLabel = (members: typeof projected) => {
          if (members.length === 0) return "Empty";
          const avgPrice = members.reduce((s, m) => s + m.car.price, 0) / members.length;
          const avgYear = members.reduce((s, m) => s + m.car.year, 0) / members.length;
          
          const counts: Record<string, number> = {};
          members.forEach(m => { counts[m.car.type] = (counts[m.car.type] || 0) + 1 });
          let maxType = 'Mixed';
          let maxCount = 0;
          Object.entries(counts).forEach(([t, c]) => { if(c > maxCount) { maxCount = c; maxType = t; } });
          const typeLabel = maxCount > (members.length * 0.5) ? (maxType === 'unknown' ? 'Cars' : `${maxType.charAt(0).toUpperCase() + maxType.slice(1)}s`) : 'Mixed Types';

          let priceLabel = 'Mid-Range';
          if (avgPrice < 15000) priceLabel = 'Budget';
          else if (avgPrice < 35000) priceLabel = 'Economy';
          else if (avgPrice > 60000) priceLabel = 'Luxury';
          else if (avgPrice > 45000) priceLabel = 'Premium';

          let yearLabel = '';
          if (avgYear < 2010) yearLabel = 'Older';
          else if (avgYear > 2018) yearLabel = 'Modern';

          return `${yearLabel} ${priceLabel} ${typeLabel}`.trim();
      };

      const clusters = Array.from(new Set(assignments)).sort((a,b) => a-b);
      const profs = clusters.map(cId => {
          const members = projected.filter(p => p.cluster === cId);
          const count = members.length;
          const avgPrice = members.reduce((s, p) => s + p.car.price, 0) / count;
          const avgYear = members.reduce((s, p) => s + p.car.year, 0) / count;
          const autoLabel = cId === -1 ? 'Outliers' : generateClusterLabel(members);

          return {
              id: cId,
              label: autoLabel,
              color: cId === -1 ? '#94a3b8' : colors[cId % colors.length],
              count,
              avgPrice,
              avgYear,
              carIds: members.map(m => m.id),
              members
          };
      });

      const centers = profs.filter(p => p.id !== -1).map(p => {
          const meanX = p.members.reduce((s, m) => s + m.x, 0) / p.count;
          const meanY = p.members.reduce((s, m) => s + m.y, 0) / p.count;
          return { x: meanX, y: meanY, color: p.color, id: `center-${p.id}`, label: p.label };
      });

      return { points: projected, profiles: profs, centroids: centers };
  }, [carIdsHash, algo, algoParams, selectedFeatures]);

  const toggleFeature = (f: string) => setSelectedFeatures(prev => prev.includes(f) ? prev.filter(x => x !== f) : [...prev, f]);

  const handlePointClick = (payload: any) => {
      if (!payload || !payload.id || payload.id.startsWith('center-')) return;
      const id = payload.id;
      if (globalSelection.includes(id)) {
          setGlobalSelection(globalSelection.filter(sid => sid !== id));
      } else {
          setGlobalSelection([...globalSelection, id]);
      }
  };

  const xLabel = selectedFeatures[0] || 'Dimension 1';
  const yLabel = selectedFeatures[1] || selectedFeatures[0] || 'Dimension 2';

  return (
    <div className="h-full flex flex-col md:flex-row p-4 gap-4 bg-slate-50 overflow-hidden">
      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col relative min-h-0">
        <div className="flex justify-between items-start mb-2 z-10">
            <div>
                <h3 className="font-bold text-slate-800">Cluster Analysis</h3>
                <p className="text-[10px] text-slate-500">
                    Projection: <span className="font-semibold">{xLabel}</span> vs <span className="font-semibold">{yLabel}</span> • {algo === 'kmeans' ? `K-Means (k=${algoParams.k})` : `DBSCAN (ε=${algoParams.epsilon})`}
                </p>
            </div>
            <button onClick={() => setShowSettings(!showSettings)} className="p-2 border rounded hover:bg-slate-50"><Sliders size={14}/></button>
        </div>

        {showSettings && (
            <div className="absolute top-14 right-4 z-40 w-64 bg-white/95 backdrop-blur-sm rounded-xl border border-slate-200 shadow-2xl p-4 text-xs animate-in fade-in slide-in-from-top-2">
                <h4 className="font-bold mb-2">Features (Select for Clustering)</h4>
                <div className="grid grid-cols-2 gap-1 mb-4">
                    {['price','year','urbanPracticality','longTripComfort','ecoImage'].map(f => (
                        <button key={f} onClick={() => toggleFeature(f)} className={`px-2 py-1 rounded border ${selectedFeatures.includes(f) ? 'bg-blue-50 border-blue-300 text-blue-700' : 'bg-white'}`}>{f.slice(0,5)}</button>
                    ))}
                </div>
                <h4 className="font-bold mb-2">Algorithm</h4>
                <select value={algo} onChange={(e) => setAlgo(e.target.value as any)} className="w-full border rounded p-1 mb-2">
                    <option value="kmeans">K-Means</option>
                    <option value="dbscan">DBSCAN</option>
                </select>
                {algo === 'kmeans' ? (
                    <div className="space-y-1">
                        <label className="flex justify-between"><span>Clusters (k)</span> <span>{algoParams.k}</span></label>
                        <input type="range" min="2" max="8" value={algoParams.k} onChange={(e) => setAlgoParams({...algoParams, k: +e.target.value})} className="w-full" />
                    </div>
                ) : (
                    <div className="space-y-1">
                        <label className="flex justify-between"><span>Epsilon</span> <span>{algoParams.epsilon}</span></label>
                        <input type="range" min="0.05" max="0.6" step="0.01" value={algoParams.epsilon} onChange={(e) => setAlgoParams({...algoParams, epsilon: +e.target.value})} className="w-full" />
                    </div>
                )}
                
                <button 
                    onClick={handleAutoTune} 
                    disabled={isTuning}
                    className="w-full mt-3 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-1.5 rounded transition-colors disabled:opacity-50"
                >
                    {isTuning ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                    {isTuning ? "Optimizing..." : "Auto-Tune"}
                </button>
            </div>
        )}

        <div className="flex-1 min-h-0">
            <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" dataKey="x" name={xLabel} domain={['auto', 'auto']} tick={{fontSize: 9}} hide />
                <YAxis type="number" dataKey="y" name={yLabel} domain={['auto', 'auto']} tick={{fontSize: 9}} hide />
                <Label value={xLabel} position="bottom" offset={0} />
                <Label value={yLabel} position="left" angle={-90} offset={0} />
                
                <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({active, payload}) => {
                    if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        if (d.id && d.id.startsWith('center-')) {
                             return <div className="bg-white p-2 border shadow text-xs rounded font-bold text-slate-800">{d.label} Center</div>
                        }
                        return <div className="bg-white p-2 border shadow text-xs rounded font-medium">{d.car.year} {d.car.manufacturer} {d.car.model}</div>
                    }
                    return null;
                }} />
                
                {/* Data Points */}
                {profiles.map((p) => (
                   <Scatter 
                        key={p.id} 
                        name={p.label} 
                        data={points.filter(pt => pt.cluster === p.id)} 
                        fill={p.color} 
                        shape="circle"
                        onClick={(e) => handlePointClick(e.payload)}
                   >
                    {points.filter(pt => pt.cluster === p.id).map((entry, i) => {
                        const isSelected = globalSelection.includes(entry.id);
                        const isCompared = compareList.includes(entry.id);
                        const compareIdx = compareList.indexOf(entry.id);
                        const fill = compareIdx !== -1 ? compareColors[compareIdx % compareColors.length] : p.color;
                        const stroke = isSelected || isCompared ? '#000' : 'none';
                        const opacity = (globalSelection.length > 0 && !isSelected) ? 0.2 : 0.7;
                        
                        return <Cell key={i} fill={fill} fillOpacity={opacity} stroke={stroke} strokeWidth={isSelected ? 1.5 : 0} r={isSelected ? 5 : 3} cursor="pointer" />
                    })}
                   </Scatter>
                ))}

                {/* Cluster Centers - Increased Visibility */}
                <Scatter data={centroids} shape="star" legendType="none">
                    {centroids.map((entry, index) => (
                        <Cell key={`center-${index}`} fill={entry.color} stroke="#000" strokeWidth={2} />
                    ))}
                </Scatter>

            </ScatterChart>
            </ResponsiveContainer>
        </div>
      </div>

      {/* Insights Panel */}
      <div className="w-full md:w-80 flex flex-col gap-3 h-full overflow-hidden flex-shrink-0">
         <h3 className="font-bold text-slate-700 pb-2 border-b">Insights</h3>
         <div className="overflow-y-auto space-y-3 pr-1 pb-2">
             {profiles.map(p => (
                 <div key={p.id} className="bg-white border rounded-xl p-3 shadow-sm hover:shadow-md transition-shadow">
                     <div className="flex justify-between items-center mb-2">
                         <div className="flex items-center gap-2">
                             <div className="w-3 h-3 rounded-full" style={{backgroundColor: p.color}}></div>
                             <span className="font-bold text-sm text-slate-800">{p.label}</span>
                         </div>
                         <button onClick={() => setExpandedCluster(expandedCluster === p.id ? null : p.id)} className="text-slate-400 hover:text-slate-600">
                             {expandedCluster === p.id ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}
                         </button>
                     </div>
                     <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 mb-2">
                         <div className="bg-slate-50 p-1 rounded">Avg Price: ${Math.round(p.avgPrice/100)/10}k</div>
                         <div className="bg-slate-50 p-1 rounded">Avg Year: {Math.round(p.avgYear)}</div>
                     </div>
                     <button 
                        onClick={() => setGlobalSelection(p.carIds)} 
                        className="w-full py-1 text-[10px] uppercase font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 rounded"
                     >
                        Select {p.count} Cars
                     </button>
                     
                     {/* Expanded Distribution Chart */}
                     {expandedCluster === p.id && (
                         <div className="mt-3 pt-3 border-t">
                             <div className="text-[10px] uppercase font-bold text-slate-400 mb-1">Price Distribution</div>
                             <div className="h-28 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={(() => {
                                        const prices = p.members.map(m => m.car.price);
                                        const min = Math.min(...prices);
                                        const max = Math.max(...prices);
                                        const step = (max - min) / 10 || 1000;
                                        const bins = Array.from({length: 10}, (_, i) => ({ 
                                            bin: Math.round(min + i*step), 
                                            count: prices.filter(pr => pr >= (min + i*step) && pr < (min + (i+1)*step)).length,
                                            label: `$${(Math.round(min + i*step)/1000).toFixed(0)}k`
                                        }));
                                        return bins;
                                    })()} margin={{top: 5, right: 5, left: -20, bottom: 0}}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="label" tick={{fontSize: 8}} interval={2} />
                                        <YAxis tick={{fontSize: 8}} />
                                        <Tooltip 
                                            cursor={{fill: 'transparent'}}
                                            content={({active, payload}) => {
                                                if (active && payload && payload.length) {
                                                    const d = payload[0].payload;
                                                    return <div className="bg-slate-800 text-white text-[10px] p-1 rounded">
                                                        {d.label}: {d.count} cars
                                                    </div>
                                                }
                                                return null;
                                            }}
                                        />
                                        <Bar dataKey="count" fill={p.color} radius={[2,2,0,0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                             </div>
                         </div>
                     )}
                 </div>
             ))}
         </div>
      </div>
    </div>
  );
};
