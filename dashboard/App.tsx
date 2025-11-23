
import React, { useState, useMemo, useEffect } from 'react';
import { Car, FilterState, DashboardView } from './types';
import { fetchCars } from './services/mockData';
import { FilterPanel } from './components/FilterPanel';
import { Discover } from './components/views/Discover';
import { Compare } from './components/views/Compare';
import { Summarize } from './components/views/Summarize';
import { Assess } from './components/views/Assess';
import { LayoutDashboard, CheckCircle, X, Loader2 } from 'lucide-react';

function App() {
  const [allCars, setAllCars] = useState([] as Car[]);
  const [isLoading, setIsLoading] = useState(true);
  const [maxCompareCount, setMaxCompareCount] = useState(3);
  
  // Initialize with broad defaults, will be updated on data load
  const [filters, setFilters] = useState({
    minPrice: 0,
    maxPrice: 100000,
    minYear: 1990,
    maxYear: 2025,
    manufacturers: []
  } as FilterState);
  
  // Global Selection State (The "Lasso" selection)
  const [globalSelection, setGlobalSelection] = useState([] as string[]);
  
  // Compare List (Specific cars for the Compare tab)
  const [compareList, setCompareList] = useState([] as string[]);

  // Fetch Data on Mount
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      const cars = await fetchCars(1000);
      
      // Calculate dynamic ranges from data
      if (cars.length > 0) {
        const prices = cars.map(c => c.price);
        const years = cars.map(c => c.year);
        
        const minP = Math.min(...prices);
        const maxP = Math.max(...prices);
        const minY = Math.min(...years);
        const maxY = Math.max(...years);

        setFilters(prev => ({
          ...prev,
          minPrice: minP,
          maxPrice: maxP,
          minYear: minY,
          maxYear: maxY
        }));
      }
      
      setAllCars(cars);
      setIsLoading(false);
    };
    loadData();
  }, []);

  // Filter Logic
  const filteredCars = useMemo(() => {
    return allCars.filter(car => {
      const priceMatch = car.price >= filters.minPrice && car.price <= filters.maxPrice;
      const yearMatch = car.year >= filters.minYear && car.year <= filters.maxYear;
      const makeMatch = filters.manufacturers.length === 0 || filters.manufacturers.includes(car.manufacturer);
      return priceMatch && yearMatch && makeMatch;
    });
  }, [allCars, filters]);

  // Computed Statistics for Filter Panel (Global Context)
  const globalStats = useMemo(() => {
    if (allCars.length === 0) return { priceRange: [0, 100000], yearRange: [2000, 2025], manufacturers: [] };

    const prices = allCars.map(c => c.price);
    const years = allCars.map(c => c.year);
    
    // Aggregate manufacturers with counts
    const manufCounts: Record<string, number> = {};
    allCars.forEach(c => {
        const m = c.manufacturer || 'Other';
        manufCounts[m] = (manufCounts[m] || 0) + 1;
    });

    const sortedManufs = Object.entries(manufCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count); // Sort by popularity

    return {
        priceRange: [Math.min(...prices), Math.max(...prices)],
        yearRange: [Math.min(...years), Math.max(...years)],
        manufacturers: sortedManufs
    };
  }, [allCars]);

  // Computed Statistics for Filter Panel (Current View Context)
  const currentStats = useMemo(() => {
    // If no cars match, we still want to show 0 for manufacturers, but maybe keep ranges global or fallback to filter bounds
    if (filteredCars.length === 0) {
        return { 
            priceRange: globalStats.priceRange, 
            yearRange: globalStats.yearRange, 
            manufacturers: {} 
        };
    }

    const prices = filteredCars.map(c => c.price);
    const years = filteredCars.map(c => c.year);

    // Aggregate filtered manufacturers
    const manufCounts: Record<string, number> = {};
    filteredCars.forEach(c => {
        const m = c.manufacturer || 'Other';
        manufCounts[m] = (manufCounts[m] || 0) + 1;
    });

    return {
        priceRange: [Math.min(...prices), Math.max(...prices)],
        yearRange: [Math.min(...years), Math.max(...years)],
        manufacturers: manufCounts
    };
  }, [filteredCars, globalStats]);

  const compareCarsData = useMemo(() => {
    return allCars.filter(c => compareList.includes(c.id));
  }, [allCars, compareList]);

  const handleToggleCompare = (id: string) => {
    setCompareList(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= maxCompareCount) return prev; 
      return [...prev, id];
    });
  };

  const commonProps = {
    cars: filteredCars,
    globalSelection,
    setGlobalSelection,
  };

  if (isLoading) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-50 text-slate-400 gap-4">
            <Loader2 size={40} className="animate-spin text-blue-500" />
            <p className="text-sm font-medium">Loading Dataset...</p>
        </div>
      );
  }

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-100 text-slate-900">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 z-20 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg text-white">
            <LayoutDashboard size={20} />
          </div>
          <div>
             <h1 className="font-bold text-slate-800 text-lg leading-none">Craigslist Cars Lifestyle Dashboard</h1>
             <div className="flex items-center gap-2 text-[10px] text-slate-500 uppercase tracking-widest font-semibold mt-1">
                <span className="bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">Team 14</span>
                <span className="text-slate-300">•</span>
                <span>Interactisuals</span>
             </div>
          </div>
        </div>

        {/* Selection Toolbar in Header */}
        {globalSelection.length > 0 ? (
             <div className="bg-indigo-600 text-white px-4 py-1.5 rounded-full flex items-center gap-4 shadow-sm">
               <span className="text-xs font-bold flex items-center gap-2">
                 <CheckCircle size={14} />
                 {globalSelection.length} selected
               </span>
               <div className="h-4 w-px bg-indigo-400"></div>
               <div className="flex gap-2 items-center">
                 <button 
                   onClick={() => {
                     const newSet = [...new Set([...compareList, ...globalSelection])].slice(0, maxCompareCount);
                     setCompareList(newSet);
                   }}
                   className="text-xs bg-white/20 hover:bg-white/30 px-3 py-0.5 rounded transition-colors"
                 >
                   Add to Compare
                 </button>
                 {globalSelection.length > maxCompareCount && (
                    <span className="text-[10px] text-indigo-200 opacity-80 whitespace-nowrap">(Max {maxCompareCount})</span>
                 )}
                 <button 
                   onClick={() => {
                     setGlobalSelection([]);
                     setCompareList([]);
                   }}
                   className="text-xs flex items-center gap-1 hover:text-indigo-200 ml-2"
                 >
                   <X size={14} /> Clear
                 </button>
               </div>
             </div>
           ) : (
             <div className="text-xs text-slate-400 font-medium">Select cars to filter linked views</div>
           )}
      </header>

      {/* Main Body */}
      <div className="flex flex-1 overflow-hidden">
        <FilterPanel 
          filters={filters} 
          setFilters={setFilters} 
          totalCount={allCars.length}
          shownCount={filteredCars.length}
          selectedCount={globalSelection.length}
          globalStats={globalStats}
          currentStats={currentStats}
        />
        
        <main className="flex-1 p-2 overflow-hidden">
           <div className="h-full grid grid-cols-1 lg:grid-cols-2 grid-rows-2 gap-2">
              
              {/* Quadrant 1: Discover */}
              <div className="bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col relative">
                 <div className="absolute top-0 left-0 bg-blue-600 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                    1. Discover
                 </div>
                 <Discover {...commonProps} compareList={compareList} onToggleCompare={handleToggleCompare} />
              </div>

              {/* Quadrant 2: Compare */}
              <div className="bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col relative">
                 <div className="absolute top-0 left-0 bg-pink-600 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                    2. Compare
                 </div>
                 <Compare selectedCars={compareCarsData} maxCount={maxCompareCount} setMaxCount={setMaxCompareCount} />
              </div>

              {/* Quadrant 3: Summarize */}
              <div className="bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col relative">
                 <div className="absolute top-0 left-0 bg-emerald-600 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                    3. Summarize (Clusters)
                 </div>
                 <Summarize {...commonProps} />
              </div>

              {/* Quadrant 4: Assess */}
              <div className="bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col relative">
                 <div className="absolute top-0 left-0 bg-amber-500 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                    4. Assess (Confidence)
                 </div>
                 <Assess {...commonProps} compareCars={compareCarsData} />
              </div>

           </div>
        </main>
      </div>
    </div>
  );
}

export default App;
