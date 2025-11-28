
import React, { useState, useMemo } from 'react';
import { Car } from '../../types';
import { Map as MapIcon, List, BarChart2, Search, CheckSquare, Square, EyeOff, ArrowUp, ArrowDown, ChevronsUpDown, Maximize2, Minimize2 } from 'lucide-react';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Cell, Legend } from 'recharts';
import { US_STATES_PATHS, US_BOUNDS } from './geoData';

interface DiscoverProps {
  cars: Car[];
  globalSelection: string[];
  setGlobalSelection: (ids: string[]) => void;
  compareList: string[];
  compareColors: string[];
  onToggleCompare: (id: string) => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

type ViewMode = 'list' | 'map' | 'scatter';
type SortDirection = 'asc' | 'desc' | null;

interface SortConfig {
  key: string | null;
  direction: SortDirection;
}

const fuzzyMatch = (text: string, query: string): boolean => {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  let qIdx = 0;
  let tIdx = 0;
  while (qIdx < q.length && tIdx < t.length) {
    if (q[qIdx] === t[tIdx]) qIdx++;
    tIdx++;
  }
  return qIdx === q.length;
};

export const Discover = ({ 
  cars, 
  globalSelection, 
  setGlobalSelection, 
  compareList, 
  compareColors,
  onToggleCompare,
  isExpanded = false,
  onToggleExpand
}: DiscoverProps) => {
  const [mode, setMode] = useState('list' as ViewMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [hideSelected, setHideSelected] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null } as SortConfig);
  
  const [xAxis, setXAxis] = useState('price');
  const [yAxis, setYAxis] = useState('odometer');
  const [colorBy, setColorBy] = useState('type');

  const palette = [
    '#2563eb', '#dc2626', '#16a34a', '#d97706', '#9333ea', 
    '#0891b2', '#db2777', '#4f46e5', '#65a30d', '#57534e',
  ];

  const paintColorMap: Record<string, string> = {
    'white': '#f8fafc', 'black': '#0f172a', 'silver': '#cbd5e1', 'grey': '#64748b', 'gray': '#64748b',
    'blue': '#2563eb', 'red': '#dc2626', 'green': '#16a34a', 'brown': '#78350f', 'yellow': '#eab308',
    'orange': '#f97316', 'purple': '#9333ea', 'custom': '#94a3b8'
  };

  const axisOptions = [
    { label: 'Metadata', options: [
      { value: 'price', label: 'Price' },
      { value: 'year', label: 'Year' },
      { value: 'odometer', label: 'Odometer' },
    ]},
    { label: 'Lifestyle Scores', options: [
      { value: 'lifestyle.urbanPracticality', label: 'Urban Practicality' },
      { value: 'lifestyle.longTripComfort', label: 'Long Trip Comfort' },
      { value: 'lifestyle.familyFriendliness', label: 'Family Friendliness' },
      { value: 'lifestyle.ecoImage', label: 'Eco Image' },
      { value: 'lifestyle.maintenanceRisk', label: 'Maintenance Risk' },
    ]},
    { label: 'Advanced Metrics', options: [
      { value: 'lifestyle.familyFriendlinessNhtsa', label: 'NHTSA Safety' },
      { value: 'lifestyle.ecoImageCo2', label: 'CO2 Footprint' },
      { value: 'lifestyle.ecoImageMileage', label: 'Fuel Efficiency' },
      { value: 'lifestyle.maintenanceRiskCosts', label: 'Maint. Costs' },
      { value: 'lifestyle.maintenanceRiskLifeExpectancy', label: 'Life Expectancy' },
    ]}
  ];

  const getValue = (car: Car, key: string) => {
    if (key.includes('.')) {
        const parts = key.split('.');
        let val: any = car;
        for (const part of parts) {
            val = val ? val[part] : undefined;
        }
        return val;
    }
    // @ts-ignore
    return car[key];
  };

  const getCategoryColor = (category: string, index: number) => {
    if (colorBy === 'paint_color') {
        const lower = category.toLowerCase();
        if (paintColorMap[lower]) return paintColorMap[lower];
        const key = Object.keys(paintColorMap).find(k => lower.includes(k));
        if (key) return paintColorMap[key];
        return '#94a3b8'; 
    }
    return palette[index % palette.length];
  };

  const handlePointClick = (carOrPayload: any) => {
    const car = carOrPayload.payload || carOrPayload;
    if (!car || !car.id) return;
    
    if (globalSelection.includes(car.id)) {
        setGlobalSelection(globalSelection.filter(id => id !== car.id));
    } else {
        setGlobalSelection([...globalSelection, car.id]);
    }
  };

  const handleSort = (key: string) => {
    setSortConfig(current => {
      if (current.key === key) {
        if (current.direction === 'asc') return { key, direction: 'desc' };
        if (current.direction === 'desc') return { key: null, direction: null };
        return { key, direction: 'asc' };
      }
      return { key, direction: 'asc' };
    });
  };

  const filteredCars = useMemo(() => {
    return cars.filter(car => {
      if (hideSelected && globalSelection.includes(car.id)) return false;
      if (searchQuery) {
        const searchableText = `${car.manufacturer} ${car.model} ${car.year} ${car.type}`.toLowerCase();
        if (!fuzzyMatch(searchableText, searchQuery)) return false;
      }
      return true;
    });
  }, [cars, searchQuery, hideSelected, globalSelection]);

  const renderAxisSelect = (value: string, onChange: (val: string) => void) => (
    <select 
        value={value} 
        onChange={(e) => onChange(e.target.value)} 
        className="text-[10px] border border-slate-300 rounded px-1 py-0.5 bg-white max-w-[120px]"
    >
        {axisOptions.map((group) => (
            <optgroup key={group.label} label={group.label}>
                {group.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
            </optgroup>
        ))}
    </select>
  );

  const renderControls = () => (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white p-2 border-b border-slate-200 shrink-0 gap-2 pl-24 pr-2">
      <div className="flex items-center gap-3">
        <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg scale-90 origin-left">
          {[
            { id: 'list', icon: List, label: 'List' },
            { id: 'map', icon: MapIcon, label: 'Map' },
            { id: 'scatter', icon: BarChart2, label: 'Plot' },
          ].map((item) => (
            <button
              key={item.id}
              onClick={() => setMode(item.id as ViewMode)}
              className={`flex items-center gap-1 px-2 py-1 rounded text-xs font-medium transition-all ${
                mode === item.id 
                  ? 'bg-white text-blue-600 shadow-sm' 
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              <item.icon size={12} />
              <span className="hidden xl:inline">{item.label}</span>
            </button>
          ))}
        </div>
        
        {mode === 'list' && (
          <>
            <div className="relative group">
              <div className="absolute inset-y-0 left-0 flex items-center pl-2 pointer-events-none">
                <Search size={12} className="text-slate-400" />
              </div>
              <input 
                type="text" 
                placeholder="Search..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-7 pr-2 py-1 bg-slate-50 border border-slate-200 rounded-full text-xs focus:outline-none focus:ring-1 focus:ring-blue-500 w-32 transition-all focus:w-48"
              />
            </div>
            
            <button
              onClick={() => setHideSelected(!hideSelected)}
              className={`flex items-center gap-1 px-2 py-1 rounded-full text-[10px] font-medium transition-all border ${
                hideSelected
                  ? 'bg-slate-800 text-white border-slate-800'
                  : 'bg-white text-slate-500 border-slate-200 hover:text-slate-700'
              }`}
            >
              <EyeOff size={12} />
              <span>Hide Selected</span>
            </button>
          </>
        )}
      </div>

      <div className="flex items-center gap-4">
        {(mode === 'scatter' || mode === 'map') && (
            <div className="flex flex-wrap gap-2 items-center">
            {mode === 'scatter' && (
                <>
                <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">X</span>
                    {renderAxisSelect(xAxis, setXAxis)}
                </div>
                <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Y</span>
                    {renderAxisSelect(yAxis, setYAxis)}
                </div>
                </>
            )}
            <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Color</span>
                <select value={colorBy} onChange={(e) => setColorBy(e.target.value)} className="text-[10px] border border-slate-300 rounded px-1 py-0.5 bg-white max-w-[100px]">
                <option value="type">Type</option>
                <option value="manufacturer">Make</option>
                <option value="paint_color">Color</option>
                </select>
            </div>
            </div>
        )}
        
        {onToggleExpand && (
            <button 
                onClick={onToggleExpand}
                className="p-1 hover:bg-slate-100 rounded text-slate-500"
                title={isExpanded ? "Minimize" : "Maximize"}
            >
                {isExpanded ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
        )}
      </div>
    </div>
  );

  const renderSortIcon = (key: string) => {
    if (sortConfig.key !== key) return <ChevronsUpDown size={10} className="text-slate-300" />;
    return sortConfig.direction === 'asc' 
      ? <ArrowUp size={10} className="text-blue-600" />
      : <ArrowDown size={10} className="text-blue-600" />;
  };

  const renderHeader = (label: string, sortKey: string, align: 'left' | 'center' | 'right' = 'left') => (
    <th 
      className={`px-3 py-2 border-b border-slate-200 cursor-pointer hover:bg-slate-100 transition-colors text-${align}`}
      onClick={() => handleSort(sortKey)}
    >
      <div className={`flex items-center gap-1 ${align === 'right' ? 'justify-end' : align === 'center' ? 'justify-center' : 'justify-start'}`}>
        <span>{label}</span>
        {renderSortIcon(sortKey)}
      </div>
    </th>
  );

  const renderListView = () => {
    const listCars = [...filteredCars].sort((a, b) => {
      // Primary Sort: Selected status (Selected first)
      const aSelected = globalSelection.includes(a.id);
      const bSelected = globalSelection.includes(b.id);
      
      if (aSelected && !bSelected) return -1;
      if (!aSelected && bSelected) return 1;

      // Secondary Sort: Column sort
      if (sortConfig.key && sortConfig.direction) {
        const dir = sortConfig.direction === 'asc' ? 1 : -1;
        let valA: any = getValue(a, sortConfig.key);
        let valB: any = getValue(b, sortConfig.key);
        if (sortConfig.key === 'vehicle') {
            valA = `${a.manufacturer} ${a.model}`;
            valB = `${b.manufacturer} ${b.model}`;
        }
        if (valA < valB) return -1 * dir;
        if (valA > valB) return 1 * dir;
        return 0;
      }
      return 0;
    });

    return (
      <div className="h-full overflow-y-auto w-full">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-50 sticky top-0 z-10 text-[10px] uppercase font-semibold text-slate-500 tracking-wider select-none">
            <tr>
              {renderHeader('Vehicle', 'vehicle')}
              {renderHeader('Type', 'type')}
              {renderHeader('Price', 'price')}
              {renderHeader('Miles', 'odometer', 'right')}
              {!isExpanded ? (
                  renderHeader('Avg Lifestyle Fit', 'lifestyle.average', 'center')
              ) : (
                  <>
                    {renderHeader('Urban', 'lifestyle.urbanPracticality', 'center')}
                    {renderHeader('Comfort', 'lifestyle.longTripComfort', 'center')}
                    {renderHeader('Family', 'lifestyle.familyFriendliness', 'center')}
                    {renderHeader('Eco', 'lifestyle.ecoImage', 'center')}
                    {renderHeader('Risk', 'lifestyle.maintenanceRisk', 'center')}
                  </>
              )}
              <th className="px-3 py-2 border-b border-slate-200 text-center">Select</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listCars.map((car) => {
              const isGloballySelected = globalSelection.includes(car.id);
              const avgLifestyle = (car.lifestyle.urbanPracticality + car.lifestyle.longTripComfort + car.lifestyle.ecoImage + car.lifestyle.familyFriendliness) / 4;

              const renderBar = (val: number, label?: string) => (
                  <div className="flex flex-col items-center gap-1 w-full max-w-[60px] mx-auto">
                      {label && <span className="text-[8px] text-slate-400">{label}</span>}
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full"
                          style={{ 
                            width: `${val}%`,
                            backgroundColor: val > 70 ? '#10b981' : val > 40 ? '#f59e0b' : '#ef4444'
                          }}
                        />
                      </div>
                      <span className="text-[8px] font-mono text-slate-500">{val.toFixed(0)}</span>
                  </div>
              );

              return (
                <tr 
                  key={car.id} 
                  onClick={() => handlePointClick(car)}
                  className={`cursor-pointer hover:bg-slate-50 transition-colors text-xs ${isGloballySelected ? 'bg-indigo-50 hover:bg-indigo-100' : ''}`}
                >
                  <td className="px-3 py-2">
                    <div>
                        <div className="font-medium text-slate-800">{car.year} {car.manufacturer}</div>
                        <div className="text-slate-500 truncate max-w-[140px]">{car.model}</div>
                    </div>
                  </td>
                  <td className="px-3 py-2 capitalize text-slate-600">{car.type}</td>
                  <td className="px-3 py-2 font-medium text-slate-800">${car.price.toLocaleString()}</td>
                  <td className="px-3 py-2 text-right text-slate-600">{car.odometer.toLocaleString()}</td>
                  {!isExpanded ? (
                      <td className="px-3 py-2">
                        <div className="flex flex-col items-center gap-1">
                          <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div 
                              className="h-full rounded-full"
                              style={{ 
                                width: `${avgLifestyle}%`,
                                backgroundColor: avgLifestyle > 70 ? '#10b981' : avgLifestyle > 40 ? '#f59e0b' : '#ef4444'
                              }}
                            />
                          </div>
                          <span className="text-[9px] text-slate-400">{Math.round(avgLifestyle)}</span>
                        </div>
                      </td>
                  ) : (
                      <>
                        <td className="px-1 py-2">{renderBar(car.lifestyle.urbanPracticality)}</td>
                        <td className="px-1 py-2">{renderBar(car.lifestyle.longTripComfort)}</td>
                        <td className="px-1 py-2">{renderBar(car.lifestyle.familyFriendliness)}</td>
                        <td className="px-1 py-2">{renderBar(car.lifestyle.ecoImage)}</td>
                        <td className="px-1 py-2">{renderBar(car.lifestyle.maintenanceRisk)}</td>
                      </>
                  )}
                  <td className="px-3 py-2 text-center">
                    <button
                      onClick={(e) => { e.stopPropagation(); handlePointClick(car); }}
                      className={`p-1 rounded transition-colors ${
                        isGloballySelected 
                          ? 'text-indigo-600 hover:text-indigo-700' 
                          : 'text-slate-300 hover:text-slate-500'
                      }`}
                    >
                      {isGloballySelected ? <CheckSquare size={16} /> : <Square size={16} />}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderMapView = () => {
    // Fixed aspect ratio closer to real US dimensions (roughly 1.6:1 for CONUS)
    const width = 800;
    const height = 500;
    
    // Better projection logic (Simple Equirectangular adjusted for Latitude)
    // Scale longitude by cos(avgLat) to fix "fat US" distortion. 
    // Avg lat for US is ~38 deg. Cos(38) approx 0.78.
    // So X distance should be scaled down relative to Y.
    const avgLat = (US_BOUNDS.maxLat + US_BOUNDS.minLat) / 2;
    const latRad = avgLat * (Math.PI / 180);
    const lonScale = Math.cos(latRad);

    const project = (lat: number, lon: number) => {
       // Normalize to 0-1 range
       const normX = (lon - US_BOUNDS.minLon) / (US_BOUNDS.maxLon - US_BOUNDS.minLon);
       const normY = (lat - US_BOUNDS.minLat) / (US_BOUNDS.maxLat - US_BOUNDS.minLat);
       
       // Map to width/height with aspect correction
       // We center it
       const x = normX * width; 
       const y = height - (normY * height); // Invert Y for screen coords
       
       // Apply aspect correction: Shrink width towards center to simulate Albers
       // Simple version: just linear scaling is often 'good enough' if we scale X 
       // But 'US_STATES_PATHS' are already pre-projected in a way? 
       // No, the d strings are raw logic from geoData.ts which assumes linear.
       // So we just render them and the points in the same space.
       return { x, y };
    };

    const uniqueCategories = Array.from(new Set(filteredCars.map(d => {
        const val = getValue(d, colorBy);
        return val !== undefined && val !== null ? String(val) : 'Unknown';
    }))).sort() as string[];

    const colorMap = new Map();
    uniqueCategories.forEach((cat, i) => colorMap.set(cat, getCategoryColor(cat, i)));
    
    const getPointColor = (car: Car) => {
         const compareIdx = compareList.indexOf(car.id);
         if (compareIdx !== -1) return compareColors[compareIdx % compareColors.length];

         const val = getValue(car, colorBy);
         const valStr = val !== undefined && val !== null ? String(val) : 'Unknown';
         return colorMap.get(valStr) || '#cbd5e1';
    };

    return (
       <div className="h-full w-full bg-blue-50 relative overflow-hidden flex items-center justify-center p-4">
          <div className="relative w-full h-full max-w-[800px] max-h-[500px] bg-blue-100 rounded-xl shadow-inner border border-blue-200 p-4 overflow-hidden">
             {/* Ocean Background */}
             <div className="absolute inset-0 bg-blue-50 opacity-50"></div>
             
             <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full drop-shadow-md relative z-10">
                 {/* States Layer */}
                 <g className="stroke-white stroke-[1] fill-slate-200">
                    {US_STATES_PATHS.map(state => (
                        <path 
                            key={state.id} 
                            d={state.d} 
                            id={state.id} 
                            className="hover:fill-slate-300 transition-colors" 
                            vectorEffect="non-scaling-stroke"
                        />
                    ))}
                 </g>
                 
                 {/* Points Layer */}
                 <g>
                    {filteredCars.map(car => {
                       const { x, y } = project(car.lat, car.long);
                       // Basic bounds check
                       if (x < 0 || x > width || y < 0 || y > height) return null;
                       
                       const isSelected = globalSelection.includes(car.id);
                       const isCompared = compareList.includes(car.id);
                       const isDimmed = (globalSelection.length > 0 && !isSelected) || (compareList.length > 0 && !isCompared);
                       
                       return (
                          <circle 
                             key={car.id} cx={x} cy={y}
                             r={isSelected || isCompared ? 5 : 2.5} 
                             fill={getPointColor(car)}
                             fillOpacity={isDimmed ? 0.3 : 0.9} 
                             stroke={isSelected || isCompared ? '#000' : 'white'} 
                             strokeWidth={isSelected || isCompared ? 1.5 : 0.5} 
                             className="cursor-pointer hover:r-6 transition-all"
                             onClick={(e) => { e.stopPropagation(); handlePointClick(car); }}
                          >
                             <title>{`${car.year} ${car.manufacturer}`}</title>
                          </circle>
                       );
                    })}
                 </g>
             </svg>
             <div className="absolute bottom-2 right-2 text-[10px] text-slate-400">
                 Geographic distribution
             </div>
          </div>
       </div>
    );
  };

  const renderChart = (chartData: any[], xKey: string, yKey: string, xLabel: string, yLabel: string, hideAxes: boolean = false) => {
    const uniqueCategories = Array.from(new Set(chartData.map(d => {
        const val = getValue(d, colorBy);
        return val !== undefined && val !== null ? String(val) : 'Unknown';
    }))).sort() as string[];

    const legendPayload = uniqueCategories.map((cat, i) => {
        const color = getCategoryColor(cat, i);
        return { value: cat, type: 'circle', id: cat, color: color, stroke: 'none' };
    });
    
    const getPointColor = (entry: any) => {
         const compareIdx = compareList.indexOf(entry.id);
         if (compareIdx !== -1) return compareColors[compareIdx % compareColors.length];

         const val = getValue(entry, colorBy);
         const valStr = val !== undefined && val !== null ? String(val) : 'Unknown';
         const payloadItem = legendPayload.find(p => p.value === valStr);
         return payloadItem ? payloadItem.color : '#cbd5e1';
    };

    return (
      <div className="h-full w-full p-2 select-none relative">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart 
            margin={{ top: 20, right: 20, bottom: 20, left: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis type="number" dataKey={xKey} name={xLabel} hide={hideAxes} domain={['auto', 'auto']} tick={{fontSize: 9}} />
            <YAxis type="number" dataKey={yKey} name={yLabel} hide={hideAxes} domain={['auto', 'auto']} tick={{fontSize: 9}} />
            <Tooltip 
                cursor={{ strokeDasharray: '3 3' }} 
                content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                            <div className="bg-white p-2 border border-slate-200 shadow-lg rounded text-xs z-50">
                                <p className="font-bold text-slate-800">{d.year} {d.manufacturer} {d.model}</p>
                                <div className="flex items-center gap-1 mt-1">
                                    <div className="w-2 h-2 rounded-full" style={{backgroundColor: getPointColor(d)}} />
                                    <span className="capitalize">{String(getValue(d, colorBy))}</span>
                                </div>
                            </div>
                        );
                    }
                    return null;
                }}
            />
            <Legend verticalAlign="top" height={36} payload={legendPayload} wrapperStyle={{ fontSize: '10px' }} />
            <Scatter name="Cars" data={chartData} onClick={(p) => handlePointClick(p.payload || p)}>
              {chartData.map((entry, index) => {
                 const isSelected = globalSelection.includes(entry.id);
                 const isCompared = compareList.includes(entry.id);
                 const isHighlighted = isSelected || isCompared;
                 const opacity = (globalSelection.length > 0 || compareList.length > 0) && !isHighlighted ? 0.2 : 0.8;
                 
                 return (
                   <Cell 
                      key={`cell-${index}`} 
                      fill={getPointColor(entry)} 
                      fillOpacity={opacity} 
                      stroke={isHighlighted ? '#000' : 'none'}
                      strokeWidth={isHighlighted ? 1.5 : 0}
                      cursor="pointer"
                   />
                 );
              })}
            </Scatter>
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col bg-slate-50">
      {renderControls()}
      <div className="flex-1 overflow-hidden relative">
        {mode === 'list' && renderListView()}
        {mode === 'map' && renderMapView()}
        {mode === 'scatter' && (
          <div className="h-full w-full">
            {renderChart(filteredCars.map(c => ({ ...c, [xAxis]: getValue(c, xAxis), [yAxis]: getValue(c, yAxis) })), xAxis, yAxis, xAxis, yAxis)}
          </div>
        )}
      </div>
    </div>
  );
};
