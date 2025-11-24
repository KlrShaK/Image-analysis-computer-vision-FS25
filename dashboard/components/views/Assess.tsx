
import React, { useState, useMemo } from 'react';
import { Car, LifestyleAttributes } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell, Label } from 'recharts';
import { MessageSquare, PanelRightOpen, PanelRightClose, Info } from 'lucide-react';

interface AssessProps {
  cars: Car[];
  globalSelection: string[];
  compareCars: Car[];
  setGlobalSelection: (ids: string[]) => void;
}

export const Assess = ({ cars, globalSelection, compareCars, setGlobalSelection }: AssessProps) => {
  const [attribute, setAttribute] = useState('urbanPracticality' as keyof LifestyleAttributes);
  const [showReasoning, setShowReasoning] = useState(false);
  const [hoveredItem, setHoveredItem] = useState(null as any);

  const colors = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#6366f1'];

  const data = useMemo(() => {
    return cars.map(car => {
      const compareIndex = compareCars.findIndex(c => c.id === car.id);
      let assignedColor: string | null = null;
      if (compareIndex !== -1) {
          assignedColor = colors[compareIndex % colors.length];
      }
  
      return {
        id: car.id,
        name: `${car.year} ${car.manufacturer} ${car.model}`,
        score: car.lifestyle[attribute],
        confidence: car.confidence[attribute],
        reasoning: car.reasoning[attribute as keyof typeof car.reasoning], 
        extendedStats: car.extendedStats[attribute], 
        selected: globalSelection.includes(car.id),
        assignedColor
      };
    });
  }, [cars, compareCars, globalSelection, attribute]);

  const getAttributeLabel = (key: string) => key.replace(/([A-Z])/g, ' $1').trim();

  const handlePointClick = (payload: any) => {
      if (!payload || !payload.id) return;

      const id = payload.id;
      if (globalSelection.includes(id)) {
          setGlobalSelection(globalSelection.filter(sid => sid !== id));
      } else {
          setGlobalSelection([...globalSelection, id]);
      }
  };

  // Determine dynamic X-axis domain based on data max
  const maxVal = Math.max(...data.map(d => d.score), 0);
  let xDomain: [number, number | string] = [0, 100];
  
  if (maxVal > 0 && maxVal <= 5.5) xDomain = [0, 5]; 
  else if (maxVal > 5.5 && maxVal <= 10.5) xDomain = [0, 10]; 
  else if (maxVal > 100) xDomain = [0, 'auto']; 
  else xDomain = [0, 100]; 

  return (
    <div className="h-full flex flex-col bg-slate-50">
       {/* Header / Toolbar */}
       {/* Adjusted z-index to 10 so parent title (z-20) stays visible. Removed explanation text. */}
       <div className="shrink-0 bg-white border-b border-slate-200 p-2 pl-44 flex justify-end items-center shadow-sm z-10">
          <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Attribute:</span>
                <select
                    value={attribute}
                    onChange={(e) => setAttribute(e.target.value as any)}
                    className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-amber-500 max-w-[150px]"
                >
                    <optgroup label="Standard">
                        <option value="urbanPracticality">Urban Practicality</option>
                        <option value="longTripComfort">Long Trip Comfort</option>
                        <option value="familyFriendliness">Family Friendliness</option>
                        <option value="ecoImage">Eco Image</option>
                        <option value="maintenanceRisk">Maintenance Risk</option>
                    </optgroup>
                    <optgroup label="Advanced">
                        <option value="familyFriendlinessNhtsa">NHTSA Rating</option>
                        <option value="ecoImageCo2">CO2 Footprint</option>
                        <option value="ecoImageMileage">Fuel Mileage</option>
                        <option value="maintenanceRiskCosts">Maintenance Costs</option>
                        <option value="maintenanceRiskLifeExpectancy">Life Expectancy</option>
                    </optgroup>
                </select>
              </div>

              <button
                onClick={() => setShowReasoning(!showReasoning)}
                className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors border ${
                    showReasoning 
                    ? 'bg-amber-50 border-amber-200 text-amber-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:border-amber-300'
                }`}
              >
                {showReasoning ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
                {showReasoning ? "Hide Reasoning" : "Show Reasoning"}
              </button>
          </div>
       </div>

       {/* Content Area */}
       <div className="flex-1 flex min-h-0 overflow-hidden relative">
         
         {/* Chart */}
         <div className="flex-1 min-w-0 p-2">
            <ResponsiveContainer width="100%" height="100%">
                <ScatterChart 
                    margin={{ top: 20, right: 20, bottom: 20, left: 10 }}
                    // Removed onMouseMove from Chart to prevent imprecise "nearest neighbor" updates
                >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" dataKey="score" domain={xDomain} name="Score" tick={{fontSize: 10}}>
                    <Label value={`${getAttributeLabel(attribute)} Score`} offset={-15} position="insideBottom" style={{fontSize: 10, fill: '#94a3b8'}} />
                </XAxis>
                <YAxis type="number" dataKey="confidence" domain={[0, 1]} name="Confidence" tick={{fontSize: 10}}>
                    <Label value="LLM Confidence" angle={-90} position="insideLeft" style={{fontSize: 10, fill: '#94a3b8'}} />
                </YAxis>
                <Tooltip 
                    cursor={{ strokeDasharray: '3 3' }}
                    content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                            const d = payload[0].payload;
                            return (
                                <div className="bg-white p-3 border border-slate-200 shadow-xl rounded text-xs max-w-[250px] z-50">
                                    <p className="font-bold text-slate-800 mb-1">{d.name}</p>
                                    <div className="grid grid-cols-2 gap-2 mb-2">
                                        <p className="text-slate-600">Score: <span className="font-mono font-bold text-slate-800">{Number(d.score).toLocaleString(undefined, { maximumFractionDigits: 1 })}</span></p>
                                        <p className="text-slate-600">Conf: <span className="font-mono font-bold text-slate-800">{(d.confidence * 100).toFixed(0)}%</span></p>
                                    </div>
                                    
                                    {d.extendedStats && (
                                        <div className="bg-slate-50 p-2 rounded border border-slate-100 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
                                            <div className="col-span-2 font-bold text-slate-500 uppercase text-[9px] border-b border-slate-200 pb-0.5 mb-1">Judge Stats</div>
                                            <span className="text-slate-500">Best Model:</span> <span className="font-medium text-slate-800 text-right">{d.extendedStats.judgeModel}</span>
                                            <span className="text-slate-500">Judge Score:</span> <span className="font-medium text-slate-800 text-right">{Number(d.extendedStats.judgeScore).toFixed(1)}</span>
                                            
                                            <div className="col-span-2 font-bold text-slate-500 uppercase text-[9px] border-b border-slate-200 pb-0.5 mb-1 mt-1">Aggregate</div>
                                            <span className="text-slate-500">Avg Score:</span> <span className="font-medium text-slate-800 text-right">{d.extendedStats.averageScore.toFixed(1)}</span>
                                        </div>
                                    )}
                                    
                                    {d.assignedColor && <p className="text-[10px] text-amber-600 mt-2 uppercase tracking-wider font-bold">★ Compared Item</p>}
                                    {!showReasoning && <p className="text-[9px] text-slate-400 mt-2 italic">Toggle "Show Reasoning" for details.</p>}
                                </div>
                            );
                        }
                        return null;
                    }}
                />
                <ReferenceLine y={0.9} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'High Confidence', position: 'insideTopRight', fontSize: 9, fill: '#10b981' }} />
                {xDomain[1] === 100 && <ReferenceLine x={50} stroke="#cbd5e1" strokeDasharray="3 3" />}
                
                <Scatter 
                    name="Cars" 
                    data={data} 
                    onClick={(p) => handlePointClick(p.payload || p)}
                    onMouseEnter={(p) => setHoveredItem(p.payload || p)}
                >
                    {data.map((entry, index) => {
                        const fill = entry.assignedColor || (entry.selected ? '#f59e0b' : '#cbd5e1');
                        const hasActiveContext = compareCars.length > 0 || globalSelection.length > 0;
                        const isHighlighted = entry.assignedColor || entry.selected;
                        const opacity = hasActiveContext && !isHighlighted ? 0.2 : 0.8;

                        return (
                            <Cell 
                                key={`cell-${index}`} 
                                fill={fill} 
                                fillOpacity={opacity}
                                stroke={isHighlighted ? '#000' : 'none'}
                                strokeWidth={isHighlighted ? 1 : 0}
                                className="cursor-pointer transition-all hover:opacity-100"
                            />
                        );
                    })}
                </Scatter>
                </ScatterChart>
            </ResponsiveContainer>
         </div>

         {/* Reasoning Panel */}
         {showReasoning && (
             <div className="w-64 bg-white border-l border-slate-200 shadow-lg flex flex-col animate-in slide-in-from-right-5 duration-300 z-10">
                 <div className="p-3 border-b border-slate-100 bg-slate-50/50">
                     <h3 className="font-bold text-slate-700 text-xs flex items-center gap-2 uppercase tracking-wider">
                         <MessageSquare size={14} className="text-amber-500" />
                         AI Reasoning Analysis
                     </h3>
                 </div>
                 <div className="flex-1 overflow-y-auto p-4">
                     {hoveredItem ? (
                         <div className="animate-in fade-in duration-200">
                             <div className="mb-4">
                                 <h4 className="font-bold text-slate-900 text-sm leading-tight mb-1">{hoveredItem.name}</h4>
                                 <div className="text-[10px] text-slate-400 font-mono">{hoveredItem.id}</div>
                             </div>
                             
                             <div className="grid grid-cols-2 gap-3 mb-4 bg-slate-50 p-3 rounded border border-slate-100">
                                 <div>
                                     <div className="text-[9px] uppercase text-slate-400 font-bold mb-0.5">{getAttributeLabel(attribute)}</div>
                                     <div className="text-2xl font-light text-slate-800">{Number(hoveredItem.score).toFixed(0)}<span className="text-sm text-slate-400">/100</span></div>
                                 </div>
                                 <div>
                                     <div className="text-[9px] uppercase text-slate-400 font-bold mb-0.5">Confidence</div>
                                     <div className={`text-2xl font-light ${hoveredItem.confidence > 0.8 ? 'text-emerald-600' : 'text-amber-600'}`}>
                                         {(hoveredItem.confidence * 100).toFixed(0)}<span className="text-sm text-slate-400">%</span>
                                     </div>
                                 </div>
                             </div>

                             <div className="space-y-3">
                                 <div>
                                     <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Model Reasoning</span>
                                     <div className="text-xs leading-relaxed text-slate-700 bg-amber-50/50 p-3 rounded border border-amber-100">
                                         {hoveredItem.reasoning || "No specific reasoning provided for this item."}
                                     </div>
                                 </div>
                                 
                                 {hoveredItem.extendedStats && (
                                     <div className="pt-2 border-t border-slate-100 mt-2">
                                         <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2">Data Provenance</span>
                                         <div className="text-[10px] text-slate-500 space-y-1">
                                             <div className="flex justify-between">
                                                 <span>Judge Model:</span>
                                                 <span className="font-mono text-slate-700">{hoveredItem.extendedStats.judgeModel}</span>
                                             </div>
                                             <div className="flex justify-between">
                                                 <span>Raw Judge Score:</span>
                                                 <span className="font-mono text-slate-700">{hoveredItem.extendedStats.judgeScore}</span>
                                             </div>
                                         </div>
                                     </div>
                                 )}
                             </div>
                         </div>
                     ) : (
                         <div className="h-full flex flex-col items-center justify-center text-center p-4 text-slate-400 space-y-3">
                             <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center">
                                 <Info size={20} className="opacity-50" />
                             </div>
                             <div>
                                 <p className="text-xs font-medium text-slate-500">No Data Point Selected</p>
                                 <p className="text-[10px] mt-1 max-w-[200px] mx-auto">Hover over any circle in the scatter plot to view the detailed LLM reasoning for that score.</p>
                             </div>
                         </div>
                     )}
                 </div>
             </div>
         )}
       </div>
    </div>
  );
};
