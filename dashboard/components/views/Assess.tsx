
import React, { useState } from 'react';
import { Car } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, Cell, Label } from 'recharts';

interface AssessProps {
  cars: Car[];
  globalSelection: string[];
  compareCars: Car[];
}

export const Assess = ({ cars, globalSelection, compareCars }: AssessProps) => {
  const [attribute, setAttribute] = useState('urbanPracticality' as keyof Car['lifestyle']);
  const colors = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#6366f1'];

  const data = cars.map(car => {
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
      selected: globalSelection.includes(car.id),
      assignedColor
    };
  });

  const getAttributeLabel = (key: string) => key.replace(/([A-Z])/g, ' $1').trim();

  return (
    <div className="h-full p-2 flex flex-col pt-8 relative">
       <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Attribute:</span>
          <select
            value={attribute}
            onChange={(e) => setAttribute(e.target.value as any)}
            className="text-xs border border-slate-300 rounded px-2 py-1 bg-white text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            <option value="urbanPracticality">Urban Practicality</option>
            <option value="longTripComfort">Long Trip Comfort</option>
            <option value="familyFriendliness">Family Friendliness</option>
            <option value="ecoImage">Eco Image</option>
            <option value="maintenanceRisk">Maintenance Risk</option>
          </select>
       </div>

       <div className="flex-1 w-full min-h-0">
         <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis type="number" dataKey="score" domain={[0, 100]} name="Score" tick={{fontSize: 10}}>
                 <Label value={`${getAttributeLabel(attribute)} Score (0-100)`} offset={-15} position="insideBottom" style={{fontSize: 10, fill: '#94a3b8'}} />
              </XAxis>
              <YAxis type="number" dataKey="confidence" domain={[0.5, 1]} name="Confidence" tick={{fontSize: 10}}>
                 <Label value="LLM Confidence" angle={-90} position="insideLeft" style={{fontSize: 10, fill: '#94a3b8'}} />
              </YAxis>
              <Tooltip 
                 cursor={{ strokeDasharray: '3 3' }}
                 content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                            <div className="bg-white p-2 border border-slate-200 shadow-lg rounded text-xs">
                                <p className="font-bold">{d.name}</p>
                                <p>Score: {d.score.toFixed(0)}</p>
                                <p>Confidence: {(d.confidence * 100).toFixed(1)}%</p>
                                {d.assignedColor && <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-wider font-bold">Compared</p>}
                            </div>
                        );
                    }
                    return null;
                 }}
              />
              <ReferenceLine y={0.9} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'High Confidence', position: 'insideTopRight', fontSize: 9, fill: '#10b981' }} />
              <ReferenceLine x={50} stroke="#cbd5e1" strokeDasharray="3 3" />
              <Scatter name="Cars" data={data}>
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
                        />
                    );
                 })}
              </Scatter>
            </ScatterChart>
         </ResponsiveContainer>
       </div>
       <div className="text-[9px] text-slate-400 text-center mt-1">
          Visualizing relationship between Attribute Value and Model Confidence. Outliers (Low Confidence) may need review.
       </div>
    </div>
  );
};
