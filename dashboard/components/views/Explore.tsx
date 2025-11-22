
import React, { useState } from 'react';
import { Car } from '../../types';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Label, Cell, ReferenceArea } from 'recharts';
import { MousePointer2 } from 'lucide-react';

interface ExploreProps {
  cars: Car[];
  globalSelection: string[];
  setGlobalSelection: (ids: string[]) => void;
}

export const Explore = ({ cars, globalSelection, setGlobalSelection }: ExploreProps) => {
  const [refAreaLeft, setRefAreaLeft] = useState(null as string | number | null);
  const [refAreaRight, setRefAreaRight] = useState(null as string | number | null);
  const [refAreaTop, setRefAreaTop] = useState(null as string | number | null);
  const [refAreaBottom, setRefAreaBottom] = useState(null as string | number | null);
  const [isDragging, setIsDragging] = useState(false);

  const data = cars.map(car => ({
    x: car.price,
    y: car.odometer,
    z: car.lifestyle.urbanPracticality,
    name: `${car.year} ${car.manufacturer} ${car.model}`,
    type: car.type,
    id: car.id,
    car: car
  }));

  const handleMouseDown = (e: any) => {
    if (e && e.xValue !== undefined && e.yValue !== undefined) {
      setIsDragging(true);
      setRefAreaLeft(e.xValue);
      setRefAreaBottom(e.yValue);
      setRefAreaRight(e.xValue);
      setRefAreaTop(e.yValue);
    }
  };

  const handleMouseMove = (e: any) => {
    if (isDragging && e && e.xValue !== undefined && e.yValue !== undefined) {
      setRefAreaRight(e.xValue);
      setRefAreaTop(e.yValue);
    }
  };

  const handleMouseUp = () => {
    if (isDragging && refAreaLeft !== null && refAreaRight !== null && refAreaTop !== null && refAreaBottom !== null) {
      const minX = Math.min(refAreaLeft as number, refAreaRight as number);
      const maxX = Math.max(refAreaLeft as number, refAreaRight as number);
      const minY = Math.min(refAreaBottom as number, refAreaTop as number);
      const maxY = Math.max(refAreaBottom as number, refAreaTop as number);

      if (minX !== maxX || minY !== maxY) {
        const selected = data.filter(item => 
          item.x >= minX && item.x <= maxX && item.y >= minY && item.y <= maxY
        );
        setGlobalSelection(selected.map(s => s.id));
      }
    }
    setIsDragging(false);
    setRefAreaLeft(null);
    setRefAreaRight(null);
    setRefAreaTop(null);
    setRefAreaBottom(null);
  };

  const handlePointClick = (entry: any) => {
     if (globalSelection.includes(entry.id)) {
         setGlobalSelection(globalSelection.filter(id => id !== entry.id));
     } else {
         setGlobalSelection([...globalSelection, entry.id]);
     }
  };

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const dataPoint = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-slate-200 shadow-lg rounded-lg text-xs">
          <p className="font-bold text-slate-800">{dataPoint.name}</p>
          <p className="text-slate-600">Price: ${dataPoint.x.toLocaleString()}</p>
          <p className="text-slate-600">Odometer: {dataPoint.y.toLocaleString()} mi</p>
          <p className="text-indigo-600 font-medium mt-1">Urban Score: {dataPoint.z.toFixed(1)}/10</p>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="h-full p-6 flex flex-col select-none">
      <div className="mb-4 flex justify-between items-end">
         <div>
           <h2 className="text-xl font-bold text-slate-800">Explore Relationships</h2>
           <p className="text-sm text-slate-500">Correlating Price vs. Odometer vs. Lifestyle Fit</p>
         </div>
         <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-100 px-2 py-1 rounded">
                <MousePointer2 size={12} />
                <span>Drag to select</span>
            </div>
            <div className="text-xs text-slate-400 flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-indigo-500 opacity-80"></span> High Urban Score
                <span className="w-3 h-3 rounded-full bg-slate-300 opacity-50"></span> Low Urban Score
            </div>
         </div>
      </div>

      <div className="flex-1 bg-white rounded-xl shadow-sm border border-slate-200 p-4">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart 
            margin={{ top: 20, right: 20, bottom: 20, left: 20 }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis type="number" dataKey="x" name="Price" unit="$" tick={{fontSize: 12, fill: '#94a3b8'}}>
               <Label value="Price ($)" offset={-10} position="insideBottom" style={{fill: '#64748b', fontSize: 12}} />
            </XAxis>
            <YAxis type="number" dataKey="y" name="Odometer" unit="mi" tick={{fontSize: 12, fill: '#94a3b8'}}>
               <Label value="Odometer (miles)" angle={-90} position="insideLeft" style={{fill: '#64748b', fontSize: 12}} />
            </YAxis>
            <Tooltip content={<CustomTooltip />} cursor={{ strokeDasharray: '3 3' }} />
            <Scatter name="Cars" data={data} onClick={handlePointClick}>
              {data.map((entry, index) => {
                const isSelected = globalSelection.includes(entry.id);
                // If selection exists, dim others.
                const isDimmed = globalSelection.length > 0 && !isSelected;
                
                // Base color logic
                const baseColor = entry.z > 7 ? '#4f46e5' : (entry.z > 4 ? '#6366f1' : '#cbd5e1');
                
                return (
                    <Cell 
                        key={`cell-${index}`} 
                        fill={baseColor} 
                        fillOpacity={isDimmed ? 0.1 : (0.3 + (entry.z / 10) * 0.7)} 
                        stroke={isSelected ? '#1e40af' : 'none'}
                        strokeWidth={isSelected ? 2 : 0}
                    />
                );
              })}
            </Scatter>
            {refAreaLeft && refAreaRight ? (
                <ReferenceArea 
                    x1={refAreaLeft} 
                    x2={refAreaRight} 
                    y1={refAreaBottom} 
                    y2={refAreaTop} 
                    strokeOpacity={0.3} 
                    fill="#8884d8" 
                    fillOpacity={0.3} 
                />
            ) : null}
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};
