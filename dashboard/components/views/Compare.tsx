
import React, { useState, useMemo } from 'react';
import { Car, LifestyleAttributes } from '../../types';
import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Legend, Tooltip } from 'recharts';
import { Layers } from 'lucide-react';

interface CompareProps {
  selectedCars: Car[];
  maxCount: number;
  setMaxCount: (n: number) => void;
}

export const Compare = ({ selectedCars, maxCount, setMaxCount }: CompareProps) => {
  const [showAdvanced, setShowAdvanced] = useState(false);

  const basicDims = [
    { subject: 'Urban', key: 'urbanPracticality', fullMark: 100 },
    { subject: 'Comfort', key: 'longTripComfort', fullMark: 100 },
    { subject: 'Family', key: 'familyFriendliness', fullMark: 100 },
    { subject: 'Eco', key: 'ecoImage', fullMark: 100 },
    { subject: 'Maint. Risk', key: 'maintenanceRisk', fullMark: 100 },
  ];

  const advancedDims = [
    { subject: 'NHTSA', key: 'familyFriendlinessNhtsa', fullMark: 100 },
    { subject: 'CO2', key: 'ecoImageCo2', fullMark: 100 },
    { subject: 'Mileage', key: 'ecoImageMileage', fullMark: 100 },
    { subject: 'Maint. Cost', key: 'maintenanceRiskCosts', fullMark: 100 },
    { subject: 'Life Exp.', key: 'maintenanceRiskLifeExpectancy', fullMark: 100 },
  ];

  const dimensions = useMemo(() => {
    if (!showAdvanced) return basicDims;
    
    // Interleave to preserve angular position of basic dimensions
    // 5 axes -> 0, 72, 144...
    // 10 axes -> 0, 36, 72, 108...
    // By placing Basic at 0, 2, 4... they land on 0, 72, 144...
    const interleaved: Array<{ subject: string; key: string; fullMark: number }> = [];
    const len = Math.max(basicDims.length, advancedDims.length);
    for (let i = 0; i < len; i++) {
        if (i < basicDims.length) interleaved.push(basicDims[i]);
        if (i < advancedDims.length) interleaved.push(advancedDims[i]);
    }
    return interleaved;
  }, [showAdvanced]);

  const chartData = dimensions.map((dim) => {
    const point: any = { subject: dim.subject, fullMark: 100 };
    selectedCars.forEach((car) => {
      point[car.id] = car.lifestyle[dim.key as keyof LifestyleAttributes];
    });
    return point;
  });

  const colors = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#6366f1'];

  return (
    <div className="h-full flex pt-8 overflow-hidden relative">
      
      {/* Controls: Max Items & Advanced Toggle */}
      <div className="absolute top-2 right-2 z-10 flex items-center gap-2">
         <button
            onClick={() => setShowAdvanced(!showAdvanced)}
            className={`flex items-center gap-1 px-2 py-1 rounded border text-[9px] font-bold uppercase transition-colors ${showAdvanced ? 'bg-pink-50 border-pink-200 text-pink-600' : 'bg-white border-slate-200 text-slate-500 hover:text-slate-700'}`}
         >
            <Layers size={10} />
            {showAdvanced ? 'Advanced' : 'Basic'}
         </button>

        <div className="flex items-center gap-2 bg-white/80 p-1 rounded border border-slate-100">
            <label className="text-[9px] uppercase font-bold text-slate-500">Limit:</label>
            <input 
                type="number" 
                min="2" 
                max="10" 
                value={maxCount} 
                onChange={(e) => setMaxCount(Math.max(2, Math.min(10, Number(e.target.value))))}
                className="w-10 text-xs border border-slate-300 rounded px-1 text-center bg-white focus:ring-1 focus:ring-pink-500 outline-none"
            />
        </div>
      </div>

      {selectedCars.length === 0 ? (
          <div className="h-full w-full flex items-center justify-center text-slate-400">
            <div className="text-center">
              <p className="text-sm font-medium">No cars selected for comparison</p>
              <p className="text-xs mt-2">Select cars from "Discover" and click "Add to Compare".</p>
            </div>
          </div>
      ) : (
        <>
          {/* Chart Section */}
          <div className="flex-1 min-w-[50%] p-2">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius={showAdvanced ? "65%" : "70%"} data={chartData}>
                <PolarGrid stroke="#e2e8f0" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: '#64748b', fontSize: 10 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                {selectedCars.map((car, index) => (
                  <Radar
                    key={car.id}
                    name={`${car.year} ${car.model.substring(0, 10)}...`}
                    dataKey={car.id}
                    stroke={colors[index % colors.length]}
                    fill={colors[index % colors.length]}
                    fillOpacity={0.3}
                  />
                ))}
                <Legend wrapperStyle={{fontSize: '10px'}} />
                <Tooltip contentStyle={{ fontSize: '11px' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>

          {/* Details Section */}
          <div className="w-48 lg:w-64 overflow-y-auto bg-slate-50 border-l border-slate-200 text-xs">
            <div className="p-2 space-y-3">
              {selectedCars.map((car, index) => (
                <div key={car.id} className="bg-white p-2 rounded shadow-sm border border-slate-200">
                  <div className="flex items-center gap-1 mb-2 pb-1 border-b border-slate-100" style={{ color: colors[index % colors.length] }}>
                    <div className="w-2 h-2 rounded-full" style={{ backgroundColor: colors[index % colors.length] }} />
                    <h4 className="font-bold truncate uppercase" title={car.model}>{car.year} {car.manufacturer}</h4>
                  </div>
                  
                  <div className="space-y-2">
                     <div className="flex justify-between font-medium">
                        <span className="text-slate-500">Price</span>
                        <span className="text-slate-900">${car.price.toLocaleString()}</span>
                     </div>
                     
                     <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 bg-slate-50 p-2 rounded">
                        <div>
                            <span className="block text-slate-400 text-[9px] uppercase">Odometer</span>
                            <span className="font-medium">{car.odometer.toLocaleString()}</span>
                        </div>
                        <div>
                            <span className="block text-slate-400 text-[9px] uppercase">Fuel</span>
                            <span className="font-medium capitalize">{car.fuel}</span>
                        </div>
                        <div>
                            <span className="block text-slate-400 text-[9px] uppercase">Trans</span>
                            <span className="font-medium capitalize">{car.transmission}</span>
                        </div>
                        <div>
                            <span className="block text-slate-400 text-[9px] uppercase">Type</span>
                            <span className="font-medium capitalize">{car.type}</span>
                        </div>
                        <div className="col-span-2">
                            <span className="block text-slate-400 text-[9px] uppercase">Color</span>
                            <div className="flex items-center gap-1">
                                <div className="w-2 h-2 rounded-full border border-slate-300" style={{backgroundColor: car.paint_color}}></div>
                                <span className="font-medium capitalize">{car.paint_color}</span>
                            </div>
                        </div>
                     </div>

                     <div className="bg-blue-50/50 p-2 rounded">
                        <span className="block text-blue-400 text-[9px] uppercase font-bold mb-1">Description Preview</span>
                        <p className="text-[10px] text-slate-600 line-clamp-3 leading-relaxed">
                           {car.description ? car.description.substring(0, 150) : "No description available."}
                        </p>
                     </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
