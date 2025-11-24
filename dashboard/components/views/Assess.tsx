
import React, { useState, useMemo } from 'react';
import { Car, LifestyleAttributes } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell, Label } from 'recharts';

interface AssessProps {
  cars: Car[];
  globalSelection: string[];
  compareCars: Car[];
  setGlobalSelection: (ids: string[]) => void;
}

export const Assess = ({ cars, globalSelection, compareCars, setGlobalSelection }: AssessProps) => {
  const [attribute, setAttribute] = useState('urbanPracticality' as keyof LifestyleAttributes);
  const colors = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#6366f1'];

  const data = useMemo(() => {
    return cars.map(car => {
      const compareIndex = compareCars.findIndex(c => c.id === car.id);
      let assignedColor = null;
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
      // Recharts may wrap payload, but usually in Scatter onClick(data) passes the data point directly
      // If triggered from Cell or Scatter, payload might vary slightly.
      // We assume payload has 'id'.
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
  
  if (maxVal > 0 && maxVal <= 5.5) xDomain = [0, 5]; // e.g. 5-star ratings
  else if (maxVal > 5.5 && maxVal <= 10.5) xDomain = [0, 10]; // e.g. 0-10 ratings
  else if (maxVal > 100) xDomain = [0, 'auto']; // e.g. Mileage or Cost
  else xDomain = [0, 100]; // Default percentage

  return (
    <div className="h-full p-2 flex flex-col pt-8 relative">
       <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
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

       <div className="flex-1 w-full min-h-0">
         <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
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
                            <div className="bg-white p-3 border border-slate-200 shadow-xl rounded text-xs max-w-[300px] z-50">
                                <p className="font-bold text-slate-800 mb-1">{d.name}</p>
                                <div className="grid grid-cols-2 gap-2 mb-2">
                                    <p className="text-slate-600">Score: <span className="font-mono font-bold text-slate-800">{Number(d.score).toLocaleString(undefined, { maximumFractionDigits: 1 })}</span></p>
                                    <p className="text-slate-600">Conf: <span className="font-mono font-bold text-slate-800">{(d.confidence * 100).toFixed(0)}%</span></p>
                                </div>
                                
                                {d.extendedStats && (
                                    <div className="bg-slate-50 p-2 mb-2 rounded border border-slate-100 grid grid-cols-2 gap-x-2 gap-y-1 text-[10px]">
                                        <div className="col-span-2 font-bold text-slate-500 uppercase text-[9px] border-b border-slate-200 pb-0.5 mb-1">Judge Stats</div>
                                        <span className="text-slate-500">Best Model:</span> <span className="font-medium text-slate-800 text-right">{d.extendedStats.judgeModel}</span>
                                        <span className="text-slate-500">Judge Score:</span> <span className="font-medium text-slate-800 text-right">{Number(d.extendedStats.judgeScore).toFixed(1)}</span>
                                        <span className="text-slate-500">Judge Conf:</span> <span className="font-medium text-slate-800 text-right">{d.extendedStats.judgeConfidence}%</span>
                                        
                                        <div className="col-span-2 font-bold text-slate-500 uppercase text-[9px] border-b border-slate-200 pb-0.5 mb-1 mt-1">Aggregate</div>
                                        <span className="text-slate-500">Avg Score:</span> <span className="font-medium text-slate-800 text-right">{d.extendedStats.averageScore.toFixed(1)}</span>
                                        <span className="text-slate-500">Avg Conf:</span> <span className="font-medium text-slate-800 text-right">{d.extendedStats.averageConfidence.toFixed(1)}%</span>
                                    </div>
                                )}

                                <div className="p-2 bg-blue-50/30 rounded border border-blue-100 text-[10px] leading-relaxed text-slate-600">
                                    <span className="font-bold text-blue-500 uppercase text-[9px] block mb-1">Reasoning</span>
                                    {d.reasoning || "No reasoning provided."}
                                </div>
                                {d.assignedColor && <p className="text-[10px] text-amber-600 mt-2 uppercase tracking-wider font-bold">★ Compared Item</p>}
                                <p className="text-[9px] text-slate-400 mt-2 text-center italic">Click to toggle selection</p>
                            </div>
                        );
                    }
                    return null;
                 }}
              />
              <ReferenceLine y={0.9} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'High Confidence', position: 'insideTopRight', fontSize: 9, fill: '#10b981' }} />
              {/* Only show 50% line if domain is 0-100 */}
              {xDomain[1] === 100 && <ReferenceLine x={50} stroke="#cbd5e1" strokeDasharray="3 3" />}
              
              <Scatter name="Cars" data={data} onClick={(p) => handlePointClick(p)}>
                 {data.map((entry, index) => {
                    // Priority: Assigned Compare Color > Global Selection > Default Gray
                    const fill = entry.assignedColor || (entry.selected ? '#f59e0b' : '#cbd5e1');
                    
                    // Dimming logic: If there is an active focus (compare or selection), dim the unrelated ones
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
       <div className="text-[9px] text-slate-400 text-center mt-1">
          Visualizing relationship between Attribute Value and Model Confidence. Outliers (Low Confidence) may need review. Hover points for reasoning, click to select.
       </div>
    </div>
  );
};
