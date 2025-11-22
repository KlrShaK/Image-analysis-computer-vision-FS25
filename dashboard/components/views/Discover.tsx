
import React, { useState, useMemo } from 'react';
import { Car } from '../../types';
import { Map as MapIcon, List, BarChart2, Search, CheckSquare, Square, EyeOff, ArrowUp, ArrowDown, ChevronsUpDown } from 'lucide-react';
import { ResponsiveContainer, ScatterChart, Scatter, XAxis, YAxis, Tooltip, CartesianGrid, Cell, ReferenceArea, Legend } from 'recharts';
import { US_STATES_PATHS, US_BOUNDS } from './geoData';

interface DiscoverProps {
  cars: Car[];
  globalSelection: string[];
  setGlobalSelection: (ids: string[]) => void;
  compareList: string[];
  onToggleCompare: (id: string) => void;
}

type ViewMode = 'list' | 'map' | 'scatter';
type SortDirection = 'asc' | 'desc' | null;

interface SortConfig {
  key: string | null;
  direction: SortDirection;
}

// Simple fuzzy match implementation (Subsequence matching)
const fuzzyMatch = (text: string, query: string): boolean => {
  const t = text.toLowerCase();
  const q = query.toLowerCase();
  let qIdx = 0;
  let tIdx = 0;
  
  while (qIdx < q.length && tIdx < t.length) {
    if (q[qIdx] === t[tIdx]) {
      qIdx++;
    }
    tIdx++;
  }
  return qIdx === q.length;
};

export const Discover = ({ 
  cars, 
  globalSelection, 
  setGlobalSelection, 
  compareList, 
  onToggleCompare 
}: DiscoverProps) => {
  const [mode, setMode] = useState('list' as ViewMode);
  const [searchQuery, setSearchQuery] = useState('');
  const [hideSelected, setHideSelected] = useState(false);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null } as SortConfig);
  
  // Scatter Configuration
  const [xAxis, setXAxis] = useState('price');
  const [yAxis, setYAxis] = useState('odometer');
  const [colorBy, setColorBy] = useState('type');

  // Drag Selection State
  const [refAreaLeft, setRefAreaLeft] = useState(null as string | number | null);
  const [refAreaRight, setRefAreaRight] = useState(null as string | number | null);
  const [refAreaTop, setRefAreaTop] = useState(null as string | number | null);
  const [refAreaBottom, setRefAreaBottom] = useState(null as string | number | null);
  const [isDragging, setIsDragging] = useState(false);

  // Distinct high-contrast palette for general categories
  const palette = [
    '#2563eb', // Blue
    '#dc2626', // Red
    '#16a34a', // Green
    '#d97706', // Amber
    '#9333ea', // Purple
    '#0891b2', // Cyan
    '#db2777', // Pink
    '#4f46e5', // Indigo
    '#65a30d', // Lime
    '#57534e', // Stone
  ];

  // Specific color mapping for car paint colors
  const paintColorMap: Record<string, string> = {
    'white': '#f8fafc',
    'black': '#0f172a',
    'silver': '#cbd5e1',
    'grey': '#64748b',
    'gray': '#64748b',
    'blue': '#2563eb',
    'red': '#dc2626',
    'green': '#16a34a',
    'brown': '#78350f',
    'yellow': '#eab308',
    'orange': '#f97316',
    'purple': '#9333ea',
    'custom': '#94a3b8'
  };

  // Helper to extract value for charts (supports nested keys)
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

  // Helper to get color for a category (shared between Map and Scatter)
  const getCategoryColor = (category: string, index: number) => {
    if (colorBy === 'paint_color') {
        const lower = category.toLowerCase();
        if (paintColorMap[lower]) return paintColorMap[lower];
        const key = Object.keys(paintColorMap).find(k => lower.includes(k));
        if (key) return paintColorMap[key];
        return '#94a3b8'; 
    }
    if (colorBy === 'dataSource') {
        return category === 'ground_truth' ? '#2563eb' : '#94a3b8';
    }
    return palette[index % palette.length];
  };

  // Selection Logic
  const handleMouseDown = (e: any) => {
    if (e && e.xValue !== undefined && e.yValue !== undefined) {
      setIsDragging(true);
      setRefAreaLeft(e.xValue);
      setRefAreaBottom(e.yValue); // Start Y
      setRefAreaRight(e.xValue); // Init end to start
      setRefAreaTop(e.yValue);
    }
  };

  const handleMouseMove = (e: any) => {
    if (isDragging && e && e.xValue !== undefined && e.yValue !== undefined) {
      setRefAreaRight(e.xValue);
      setRefAreaTop(e.yValue);
    }
  };

  const handleMouseUp = (data: any[], xKey: string, yKey: string) => {
    if (isDragging && refAreaLeft !== null && refAreaRight !== null && refAreaTop !== null && refAreaBottom !== null) {
      const minX = Math.min(refAreaLeft as number, refAreaRight as number);
      const maxX = Math.max(refAreaLeft as number, refAreaRight as number);
      const minY = Math.min(refAreaBottom as number, refAreaTop as number);
      const maxY = Math.max(refAreaBottom as number, refAreaTop as number);

      if (minX !== maxX || minY !== maxY) {
        const selected = data.filter(item => {
          const x = item[xKey];
          const y = item[yKey];
          return x >= minX && x <= maxX && y >= minY && y <= maxY;
        });
        
        const newIds = selected.map((s: any) => s.id);
        setGlobalSelection(newIds);
      }
    }
    setIsDragging(false);
    setRefAreaLeft(null);
    setRefAreaRight(null);
    setRefAreaTop(null);
    setRefAreaBottom(null);
  };

  const handlePointClick = (car: Car) => {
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

  // Filtering for charts (Base search + Hide Selected)
  const filteredCars = useMemo(() => {
    return cars.filter(car => {
      // Hide Selected Filter
      if (hideSelected && globalSelection.includes(car.id)) {
        return false;
      }

      // Search Filter (Fuzzy)
      if (searchQuery) {
        const searchableText = `${car.manufacturer} ${car.model} ${car.year} ${car.type}`.toLowerCase();
        // Check subsequence or classic includes as fallback
        if (!fuzzyMatch(searchableText, searchQuery)) {
          return false;
        }
      }
      return true;
    });
  }, [cars, searchQuery, hideSelected, globalSelection]);


  const renderControls = () => (
    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-white p-2 border-b border-slate-200 shrink-0 gap-2 pl-24">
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
                placeholder="Search (e.g. sub imp)..." 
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
              title="Hide currently selected cars"
            >
              <EyeOff size={12} />
              <span>Hide Selected</span>
            </button>
          </>
        )}
      </div>

      {(mode === 'scatter' || mode === 'map') && (
        <div className="flex flex-wrap gap-2 items-center">
          {mode === 'scatter' && (
            <>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">X</span>
                <select value={xAxis} onChange={(e) => setXAxis(e.target.value)} className="text-[10px] border border-slate-300 rounded px-1 py-0.5 bg-white max-w-[100px]">
                  <optgroup label="Ground Truth">
                    <option value="price">Price</option>
                    <option value="year">Year</option>
                    <option value="odometer">Odometer</option>
                  </optgroup>
                  <optgroup label="LLM Enriched">
                    <option value="lifestyle.urbanPracticality">Urban Practicality</option>
                    <option value="lifestyle.longTripComfort">Long Trip Comfort</option>
                    <option value="lifestyle.familyFriendliness">Family Friendliness</option>
                    <option value="lifestyle.ecoImage">Eco Image</option>
                    <option value="lifestyle.maintenanceRisk">Maintenance Risk</option>
                    <option value="lifestyle.familyFriendlinessNhtsa">NHTSA Score</option>
                    <option value="lifestyle.ecoImageCo2">CO2 Footprint</option>
                    <option value="lifestyle.ecoImageMileage">Est. Mileage</option>
                    <option value="lifestyle.maintenanceRiskCosts">Maint. Costs</option>
                    <option value="lifestyle.maintenanceRiskLifeExpectancy">Life Expectancy</option>
                  </optgroup>
                  <optgroup label="Confidence">
                    <option value="confidence.urbanPracticality">Conf. Urban</option>
                    <option value="confidence.longTripComfort">Conf. Comfort</option>
                    <option value="confidence.familyFriendliness">Conf. Family</option>
                    <option value="confidence.ecoImage">Conf. Eco</option>
                    <option value="confidence.maintenanceRisk">Conf. Risk</option>
                  </optgroup>
                  <optgroup label="Advanced">
                    <option value="pcaFeatures.component1">PCA Comp 1</option>
                    <option value="pcaFeatures.component2">PCA Comp 2</option>
                    <option value="lat">Latitude</option>
                    <option value="long">Longitude</option>
                  </optgroup>
                </select>
              </div>
              <div className="flex items-center gap-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Y</span>
                <select value={yAxis} onChange={(e) => setYAxis(e.target.value)} className="text-[10px] border border-slate-300 rounded px-1 py-0.5 bg-white max-w-[100px]">
                  <optgroup label="Ground Truth">
                    <option value="price">Price</option>
                    <option value="year">Year</option>
                    <option value="odometer">Odometer</option>
                  </optgroup>
                  <optgroup label="LLM Enriched">
                    <option value="lifestyle.urbanPracticality">Urban Practicality</option>
                    <option value="lifestyle.longTripComfort">Long Trip Comfort</option>
                    <option value="lifestyle.familyFriendliness">Family Friendliness</option>
                    <option value="lifestyle.ecoImage">Eco Image</option>
                    <option value="lifestyle.maintenanceRisk">Maintenance Risk</option>
                    <option value="lifestyle.familyFriendlinessNhtsa">NHTSA Score</option>
                    <option value="lifestyle.ecoImageCo2">CO2 Footprint</option>
                    <option value="lifestyle.ecoImageMileage">Est. Mileage</option>
                    <option value="lifestyle.maintenanceRiskCosts">Maint. Costs</option>
                    <option value="lifestyle.maintenanceRiskLifeExpectancy">Life Expectancy</option>
                  </optgroup>
                  <optgroup label="Confidence">
                    <option value="confidence.urbanPracticality">Conf. Urban</option>
                    <option value="confidence.longTripComfort">Conf. Comfort</option>
                    <option value="confidence.familyFriendliness">Conf. Family</option>
                    <option value="confidence.ecoImage">Conf. Eco</option>
                    <option value="confidence.maintenanceRisk">Conf. Risk</option>
                  </optgroup>
                  <optgroup label="Advanced">
                    <option value="pcaFeatures.component1">PCA Comp 1</option>
                    <option value="pcaFeatures.component2">PCA Comp 2</option>
                    <option value="lat">Latitude</option>
                    <option value="long">Longitude</option>
                  </optgroup>
                </select>
              </div>
            </>
          )}
          <div className="flex items-center gap-1">
            <span className="text-[10px] font-bold text-slate-400 uppercase">Color</span>
            <select value={colorBy} onChange={(e) => setColorBy(e.target.value)} className="text-[10px] border border-slate-300 rounded px-1 py-0.5 bg-white max-w-[100px]">
              <option value="type">Type</option>
              <option value="dataSource">Data Source</option>
              <option value="manufacturer">Manufacturer</option>
              <option value="fuel">Fuel</option>
              <option value="transmission">Transmission</option>
              <option value="paint_color">Paint Color</option>
              <option value="state">State</option>
              <option value="clusterGroup">Cluster</option>
            </select>
          </div>
        </div>
      )}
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
      // 1. Primary Sort: Explicit Sort Config
      if (sortConfig.key && sortConfig.direction) {
        const dir = sortConfig.direction === 'asc' ? 1 : -1;
        
        let valA, valB;
        
        switch(sortConfig.key) {
            case 'vehicle':
                valA = `${a.manufacturer} ${a.model}`;
                valB = `${b.manufacturer} ${b.model}`;
                break;
            case 'type':
                valA = a.type;
                valB = b.type;
                break;
            case 'price':
                valA = a.price;
                valB = b.price;
                break;
            case 'miles':
                valA = a.odometer;
                valB = b.odometer;
                break;
            case 'lifestyle':
                valA = (a.lifestyle.urbanPracticality + a.lifestyle.longTripComfort + a.lifestyle.ecoImage + a.lifestyle.familyFriendliness) / 4;
                valB = (b.lifestyle.urbanPracticality + b.lifestyle.longTripComfort + b.lifestyle.ecoImage + b.lifestyle.familyFriendliness) / 4;
                break;
            default:
                valA = 0;
                valB = 0;
        }

        if (valA < valB) return -1 * dir;
        if (valA > valB) return 1 * dir;
        return 0;
      }

      if (!sortConfig.key) {
        const aSel = globalSelection.includes(a.id);
        const bSel = globalSelection.includes(b.id);
        if (aSel === bSel) return 0;
        return aSel ? -1 : 1;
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
              {renderHeader('Miles', 'miles', 'right')}
              {renderHeader('Lifestyle Fit', 'lifestyle', 'center')}
              <th className="px-3 py-2 border-b border-slate-200 text-center">Select</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {listCars.map((car) => {
              const isGloballySelected = globalSelection.includes(car.id);
              const avgLifestyle = (car.lifestyle.urbanPracticality + car.lifestyle.longTripComfort + car.lifestyle.ecoImage + car.lifestyle.familyFriendliness) / 4;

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
                  <td className="px-3 py-2">
                    <div className="flex flex-col items-center gap-1">
                      <span className="text-[9px] text-slate-400">Avg Score ({Math.round(avgLifestyle)})</span>
                      <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div 
                          className="h-full rounded-full"
                          style={{ 
                            width: `${avgLifestyle}%`,
                            backgroundColor: avgLifestyle > 70 ? '#10b981' : avgLifestyle > 40 ? '#f59e0b' : '#ef4444'
                          }}
                        />
                      </div>
                    </div>
                  </td>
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
            {listCars.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-400 text-sm">
                  {hideSelected && globalSelection.length > 0 ? "All matching cars are currently hidden." : "No cars match your search."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    );
  };

  const renderMapView = () => {
    // Custom SVG Map Rendering
    // Coordinate system: 0 to 800 (width), 0 to 500 (height)
    const width = 800;
    const height = 500;

    // Projection function: Linear mapping from lat/lon to SVG coordinates
    const project = (lat: number, lon: number) => {
       const x = (lon - US_BOUNDS.minLon) / (US_BOUNDS.maxLon - US_BOUNDS.minLon) * width;
       // Flip Y axis because SVG 0 is top
       const y = height - ((lat - US_BOUNDS.minLat) / (US_BOUNDS.maxLat - US_BOUNDS.minLat) * height);
       return { x, y };
    };

    // Calculate colors for Map View based on current colorBy selection
    const uniqueCategories = Array.from(new Set(filteredCars.map(d => {
        const val = getValue(d, colorBy);
        return val !== undefined && val !== null ? String(val) : 'Unknown';
    }))).sort() as string[];

    const colorMap = new Map();
    uniqueCategories.forEach((cat, i) => {
        colorMap.set(cat, getCategoryColor(cat, i));
    });
    
    const getPointColor = (car: Car) => {
         const val = getValue(car, colorBy);
         const valStr = val !== undefined && val !== null ? String(val) : 'Unknown';
         return colorMap.get(valStr) || '#cbd5e1';
    };

    return (
       <div className="h-full w-full bg-slate-50 relative overflow-hidden">
          <div className="absolute inset-0 flex items-center justify-center">
             <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full max-h-[90%] max-w-[90%] drop-shadow-sm">
                 {/* Render States */}
                 <g className="stroke-white stroke-[1] fill-slate-200">
                    {US_STATES_PATHS.map(state => (
                        <path 
                            key={state.id} 
                            d={state.d} 
                            id={state.id}
                            className="hover:fill-slate-300 transition-colors cursor-default"
                        >
                           <title>{state.name}</title>
                        </path>
                    ))}
                 </g>
                 
                 {/* Render Points */}
                 <g>
                    {filteredCars.map(car => {
                       const { x, y } = project(car.lat, car.long);
                       if (x < 0 || x > width || y < 0 || y > height) return null;

                       const isSelected = globalSelection.includes(car.id);
                       const isDimmed = globalSelection.length > 0 && !isSelected;
                       
                       // Matching Scatter plot styles:
                       // Radius: 4 (normal), 6 (selected)
                       // Opacity: 0.8 (normal), 0.1 (dimmed)
                       // Stroke: #94a3b8 (normal), #1e40af (selected)
                       
                       return (
                          <circle 
                             key={car.id}
                             cx={x}
                             cy={y}
                             r={isSelected ? 6 : 4} 
                             fill={getPointColor(car)}
                             fillOpacity={isDimmed ? 0.1 : 0.8} 
                             stroke={isSelected ? '#1e40af' : '#94a3b8'} 
                             strokeWidth={isSelected ? 2 : 1} 
                             className="cursor-pointer transition-all hover:r-6 hover:fill-opacity-100"
                             onClick={(e) => {
                                 e.stopPropagation();
                                 handlePointClick(car);
                             }}
                          >
                             <title>{`${car.year} ${car.manufacturer} ${car.model} ($${car.price.toLocaleString()})`}</title>
                          </circle>
                       );
                    })}
                 </g>
             </svg>
          </div>
          
          <div className="absolute bottom-2 right-2 bg-white/90 p-2 rounded border border-slate-200 text-[10px] shadow-sm max-h-[120px] overflow-y-auto">
             <div className="font-bold mb-1 text-slate-500 uppercase sticky top-0 bg-white/90">{colorBy}</div>
             {uniqueCategories.map((cat) => {
                 const color = colorMap.get(cat);
                 const isWhite = color?.toLowerCase() === '#f8fafc' || color?.toLowerCase() === '#ffffff';
                 return (
                    <div key={cat} className="flex items-center gap-2 mb-1">
                         <div 
                            className="w-2 h-2 rounded-full"
                            style={{ 
                                backgroundColor: color,
                                border: isWhite ? '1px solid #cbd5e1' : 'none'
                            }}
                        />
                        <span className="capitalize truncate max-w-[100px]">{cat.replace('_', ' ')}</span>
                    </div>
                 );
             })}
          </div>
       </div>
    );
  };

  const renderChart = (chartData: any[], xKey: string, yKey: string, xLabel: string, yLabel: string) => {
    // Calculate unique values for Legend based on current dataset and colorBy selection
    const uniqueCategories = Array.from(new Set(chartData.map(d => {
        const val = getValue(d, colorBy);
        return val !== undefined && val !== null ? String(val) : 'Unknown';
    }))).sort() as string[];

    const legendPayload = uniqueCategories.map((cat, i) => {
        const color = getCategoryColor(cat, i);
        const isWhite = color.toLowerCase() === '#f8fafc' || color.toLowerCase() === '#ffffff';
        return {
            value: cat,
            type: 'circle',
            id: cat,
            color: color,
            stroke: isWhite ? '#cbd5e1' : 'none'
        };
    });
    
    const getPointColor = (entry: any) => {
         const val = getValue(entry, colorBy);
         const valStr = val !== undefined && val !== null ? String(val) : 'Unknown';
         const payloadItem = legendPayload.find(p => p.value === valStr);
         return payloadItem ? payloadItem.color : '#cbd5e1';
    };

    return (
      <div className="h-full w-full p-2 select-none relative">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart 
            margin={{ top: 50, right: 10, bottom: 20, left: 0 }}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={() => handleMouseUp(chartData, xKey, yKey)}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={1} />
            <XAxis 
              type="number" 
              dataKey={xKey} 
              name={xLabel} 
              tick={{fontSize: 9}}
              domain={['auto', 'auto']}
              label={{ value: xLabel, position: 'insideBottom', offset: -15, fontSize: 10, fill: '#94a3b8' }} 
            />
            <YAxis 
              type="number" 
              dataKey={yKey} 
              name={yLabel} 
              tick={{fontSize: 9}}
              domain={['auto', 'auto']}
              label={{ value: yLabel, angle: -90, position: 'insideLeft', fontSize: 10, fill: '#94a3b8' }}
            />
            <Tooltip 
                cursor={{ strokeDasharray: '3 3' }} 
                content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                        const d = payload[0].payload;
                        return (
                            <div className="bg-white p-2 border border-slate-200 shadow-lg rounded text-xs z-50">
                                <p className="font-bold text-slate-800">{d.year} {d.manufacturer} {d.model}</p>
                                <p className="text-slate-500">{xLabel}: {Number(d[xKey]).toLocaleString()}</p>
                                <p className="text-slate-500">{yLabel}: {Number(d[yKey]).toLocaleString()}</p>
                                <div className="flex items-center gap-1 mt-1">
                                    <div 
                                        className="w-2 h-2 rounded-full border border-slate-200" 
                                        style={{backgroundColor: getPointColor(d)}}
                                    ></div>
                                    <span className="capitalize">{String(getValue(d, colorBy)).replace('_', ' ')}</span>
                                </div>
                            </div>
                        );
                    }
                    return null;
                }}
            />
            
            <Legend 
                verticalAlign="top"
                height={36}
                content={() => (
                    <div className="flex flex-wrap justify-center gap-3 text-[10px] pb-1 overflow-y-auto max-h-[60px]">
                        {legendPayload.map((entry, index) => (
                            <div key={`item-${index}`} className="flex items-center gap-1">
                                <div 
                                    className="w-2 h-2 rounded-full"
                                    style={{ 
                                        backgroundColor: entry.color,
                                        border: entry.stroke !== 'none' ? `1px solid ${entry.stroke}` : 'none'
                                    }}
                                />
                                <span className="text-slate-600 font-medium capitalize">{entry.value.replace('_', ' ')}</span>
                            </div>
                        ))}
                    </div>
                )}
            />

            <Scatter name="Cars" data={chartData} onClick={(p: any) => handlePointClick(p)}>
              {chartData.map((entry, index) => {
                 const isSelected = globalSelection.includes(entry.id);
                 const isDimmed = globalSelection.length > 0 && !isSelected;
                 return (
                   <Cell 
                      key={`cell-${index}`} 
                      fill={getPointColor(entry)} 
                      fillOpacity={isDimmed ? 0.1 : 0.8} 
                      stroke={isSelected ? '#1e40af' : '#94a3b8'}
                      strokeWidth={isSelected ? 2 : 1}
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
            {renderChart(
              filteredCars.map(c => ({ ...c, [xAxis]: getValue(c, xAxis), [yAxis]: getValue(c, yAxis) })), 
              xAxis, 
              yAxis, 
              xAxis, 
              yAxis
            )}
          </div>
        )}
      </div>
    </div>
  );
};
