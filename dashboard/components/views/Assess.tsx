
import React, { useState, useMemo } from 'react';
import { Car, LifestyleAttributes } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell, Label } from 'recharts';
import { MessageSquare, PanelRightOpen, PanelRightClose, Info, Database } from 'lucide-react';

interface AssessProps {
  cars: Car[];
  globalSelection: string[];
  compareCars: Car[];
  setGlobalSelection: (ids: string[]) => void;
  compareColors: string[];
}

export const Assess = ({ cars, globalSelection, compareCars, setGlobalSelection, compareColors }: AssessProps) => {
  const [attribute, setAttribute] = useState('urbanPracticality' as any);
  const [showReasoning, setShowReasoning] = useState(false);
  const [hoveredItem, setHoveredItem] = useState(null as any);

  const data = useMemo(() => {
    const mapped = cars.map(car => {
      const compareIndex = compareCars.findIndex(c => c.id === car.id);
      let assignedColor: string | null = null;
      if (compareIndex !== -1) {
          assignedColor = compareColors[compareIndex % compareColors.length];
      }
      
      let scoreVal = 0;
      if (attribute.startsWith('lifestyle.')) {
          scoreVal = car.lifestyle[attribute.split('.')[1] as keyof LifestyleAttributes];
      } else {
          scoreVal = (car as any)[attribute]; 
      }
      
      if (!attribute.includes('.')) {
          scoreVal = car.lifestyle[attribute as keyof LifestyleAttributes];
      }

      const confVal = car.confidence[attribute as keyof typeof car.confidence] || 0;

      return {
        id: car.id,
        name: `${car.year} ${car.manufacturer} ${car.model}`,
        score: scoreVal,
        confidence: confVal,
        reasoning: car.reasoning[attribute as keyof typeof car.reasoning], 
        extendedStats: car.extendedStats[attribute as keyof typeof car.extendedStats], 
        selected: globalSelection.includes(car.id),
        assignedColor
      };
    });

    // Sort to ensure selected/compared items are rendered last (on top)
    return mapped.sort((a, b) => {
        const aHigh = a.selected || a.assignedColor;
        const bHigh = b.selected || b.assignedColor;
        if (aHigh && !bHigh) return 1;
        if (!aHigh && bHigh) return -1;
        return 0;
    });
  }, [cars, compareCars, globalSelection, attribute, compareColors]);

  const getAttributeLabel = (key: string) => key.replace(/([A-Z])/g, ' $1').replace('lifestyle.', '').trim();

  const handlePointClick = (payload: any) => {
      if (!payload || !payload.id) return;
      const id = payload.id;
      if (globalSelection.includes(id)) {
          setGlobalSelection(globalSelection.filter(sid => sid !== id));
      } else {
          setGlobalSelection([...globalSelection, id]);
      }
  };

  return (
    <div className="h-full flex flex-col bg-slate-50">
       <div className="shrink-0 bg-white border-b border-slate-200 p-2 pl-44 flex justify-end items-center shadow-sm z-10">
          <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Attribute:</span>
                <select
                    value={attribute}
                    onChange={(e) => setAttribute(e.target.value)}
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
                className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium transition-colors border ${showReasoning ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-white border-slate-200 text-slate-600 hover:border-amber-300'}`}
              >
                {showReasoning ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
                {showReasoning ? "Hide Reasoning" : "Show Reasoning"}
              </button>
          </div>
       </div>

       <div className="flex-1 flex min-h-0 overflow-hidden relative">
         <div className="flex-1 min-w-0 p-2">
            <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis type="number" dataKey="score" domain={[0, 'auto']} name="Score" tick={{fontSize: 10}}>
                    <Label value={`${getAttributeLabel(attribute)} Score`} offset={-15} position="insideBottom" style={{fontSize: 10, fill: '#94a3b8'}} />
                </XAxis>
                <YAxis type="number" dataKey="confidence" domain={[0, 1]} name="Confidence" tick={{fontSize: 10}}>
                    <Label value="LLM Confidence" angle={-90} position="insideLeft" style={{fontSize: 10, fill: '#94a3b8'}} />
                </YAxis>
                <Tooltip cursor={{ strokeDasharray: '3 3' }} content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                            <div className="bg-white p-3 border border-slate-200 shadow-xl rounded text-xs max-w-[250px] z-50">
                                <p className="font-bold text-slate-800 mb-1">{d.name}</p>
                                <div className="grid grid-cols-2 gap-2 mb-2">
                                    <p className="text-slate-600">Score: <span className="font-mono font-bold text-slate-800">{Number(d.score).toLocaleString(undefined, { maximumFractionDigits: 1 })}</span></p>
                                    <p className="text-slate-600">Conf: <span className="font-mono font-bold text-slate-800">{(d.confidence * 100).toFixed(0)}%</span></p>
                                </div>
                                {d.assignedColor && <p className="text-[10px] text-amber-600 mt-2 uppercase tracking-wider font-bold">★ Compared Item</p>}
                            </div>
                        );
                    }
                    return null;
                }} />
                
                <Scatter name="Cars" data={data} onClick={(p) => handlePointClick(p.payload || p)} onMouseEnter={(p) => setHoveredItem(p.payload || p)} isAnimationActive={false}>
                    {data.map((entry, index) => {
                        const isHighlighted = entry.assignedColor || entry.selected;
                        const fill = entry.assignedColor || (entry.selected ? '#f59e0b' : '#cbd5e1');
                        const hasContext = compareCars.length > 0 || globalSelection.length > 0;
                        const opacity = hasContext && !isHighlighted ? 0.5 : 0.8;
                        const stroke = isHighlighted ? '#000' : '#94a3b8';
                        const strokeWidth = isHighlighted ? 1.5 : 1;

                        return <Cell key={`cell-${index}`} fill={fill} fillOpacity={opacity} stroke={stroke} strokeWidth={strokeWidth} className="cursor-pointer transition-all hover:opacity-100" />;
                    })}
                </Scatter>
                </ScatterChart>
            </ResponsiveContainer>
         </div>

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
                                     <div className="text-2xl font-light text-slate-800">{Number(hoveredItem.score).toFixed(0)}</div>
                                 </div>
                                 <div>
                                     <div className="text-[9px] uppercase text-slate-400 font-bold mb-0.5">Confidence</div>
                                     <div className={`text-2xl font-light ${hoveredItem.confidence > 0.8 ? 'text-emerald-600' : 'text-amber-600'}`}>
                                         {(hoveredItem.confidence * 100).toFixed(0)}<span className="text-sm text-slate-400">%</span>
                                     </div>
                                 </div>
                             </div>

                             {hoveredItem.extendedStats && (
                                <div className="mb-4">
                                    <h5 className="font-bold text-slate-700 text-xs flex items-center gap-1.5 uppercase tracking-wider mb-2">
                                        <Database size={12} className="text-blue-500" />
                                        Metadata
                                    </h5>
                                    <div className="bg-slate-50 p-3 rounded border border-slate-100 space-y-2 text-[10px] text-slate-600">
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Judge Model:</span>
                                            <span className="font-mono font-medium">{hoveredItem.extendedStats.judgeModel}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Raw Judge Score:</span>
                                            <span className="font-mono">{hoveredItem.extendedStats.judgeScore}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Judge Conf:</span>
                                            <span className="font-mono">{hoveredItem.extendedStats.judgeConfidence}%</span>
                                        </div>
                                        <div className="h-px bg-slate-200 my-1"></div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Avg Score:</span>
                                            <span className="font-mono">{hoveredItem.extendedStats.averageScore}</span>
                                        </div>
                                    </div>
                                </div>
                             )}

                             <div className="space-y-3">
                                 <div>
                                     <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-2">Model Reasoning</span>
                                     <div className="text-xs leading-relaxed text-slate-700 bg-amber-50/50 p-3 rounded border border-amber-100">
                                         {hoveredItem.reasoning || "No specific reasoning provided for this item."}
                                     </div>
                                 </div>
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
