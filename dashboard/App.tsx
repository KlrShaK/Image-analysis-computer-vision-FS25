import React, { useState, useMemo, useEffect } from 'react';
import { Car, FilterState, DashboardView } from './types';
import { fetchCars } from './services/mockData';
import { FilterPanel } from './components/FilterPanel';
import { Discover } from './components/views/Discover';
import { Compare } from './components/views/Compare';
import { Summarize } from './components/views/Summarize';
import { Assess } from './components/views/Assess';
import { LayoutDashboard, CheckCircle, X, Loader2 } from 'lucide-react';

// Shared color palette for consistent linking across views
export const COMPARE_COLORS = ['#3b82f6', '#ec4899', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#6366f1'];

function App() {
  const [allCars, setAllCars] = useState([] as Car[]);
  const [isLoading, setIsLoading] = useState(true);
  const [maxCompareCount, setMaxCompareCount] = useState(3);
  const [expandedView, setExpandedView] = useState(null as 'discover' | null);
  
  // Initialize with broad defaults
  const [filters, setFilters] = useState({
    minPrice: 0,
    maxPrice: 100000,
    minYear: 1990,
    maxYear: 2025,
    manufacturers: []
  } as FilterState);

  // Track which filters have been manually set by the user ("touched")
  const [touchedFilters, setTouchedFilters] = useState({
    minPrice: false,
    maxPrice: false,
    minYear: false,
    maxYear: false
  });
  
  // Global Selection State (The "Lasso" selection)
  const [globalSelection, setGlobalSelection] = useState([] as string[]);
  
  // Compare List (Specific cars for the Compare tab)
  const [compareList, setCompareList] = useState([] as string[]);

  // Fetch Data on Mount
  useEffect(() => {
    const loadData = async () => {
      setIsLoading(true);
      const cars = await fetchCars();
      
      setAllCars(cars);

      // Initialize filters to full data extent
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
      setIsLoading(false);
    };
    loadData();
  }, []);

  // Filter Logic for Main View
  const filteredCars = useMemo(() => {
    return allCars.filter(car => {
      // CRITICAL: Always include selected or compared cars regardless of range filters
      // This ensures they don't disappear from graphs when context filtering changes
      const isSelected = globalSelection.includes(car.id);
      const isCompared = compareList.includes(car.id);
      
      if (isSelected || isCompared) return true;

      const priceMatch = car.price >= filters.minPrice && car.price <= filters.maxPrice;
      const yearMatch = car.year >= filters.minYear && car.year <= filters.maxYear;
      const makeMatch = filters.manufacturers.length === 0 || filters.manufacturers.includes(car.manufacturer);
      return priceMatch && yearMatch && makeMatch;
    });
  }, [allCars, filters, globalSelection, compareList]);

  // SMART DEFAULT ADJUSTMENT LOGIC
  useEffect(() => {
    if (allCars.length === 0) return;

    // 1. Base set: Filtered only by Manufacturer (the "Category")
    const byManuf = filters.manufacturers.length > 0 
        ? allCars.filter(c => filters.manufacturers.includes(c.manufacturer))
        : allCars;

    if (byManuf.length === 0) return; 

    let updates: Partial<FilterState> = {};
    let hasUpdates = false;

    // 2. Adjust Price Filters
    if (!touchedFilters.minPrice || !touchedFilters.maxPrice) {
        let priceContext = byManuf;
        if (touchedFilters.minYear || touchedFilters.maxYear) {
            priceContext = priceContext.filter(c => c.year >= filters.minYear && c.year <= filters.maxYear);
        }

        if (priceContext.length > 0) {
            const prices = priceContext.map(c => c.price);
            const minP = Math.min(...prices);
            const maxP = Math.max(...prices);

            if (!touchedFilters.minPrice && filters.minPrice !== minP) {
                updates.minPrice = minP;
                hasUpdates = true;
            }
            if (!touchedFilters.maxPrice && filters.maxPrice !== maxP) {
                updates.maxPrice = maxP;
                hasUpdates = true;
            }
        }
    }

    // 3. Adjust Year Filters
    if (!touchedFilters.minYear || !touchedFilters.maxYear) {
        let yearContext = byManuf;
        if (touchedFilters.minPrice || touchedFilters.maxPrice) {
            yearContext = yearContext.filter(c => c.price >= filters.minPrice && c.price <= filters.maxPrice);
        }

        if (yearContext.length > 0) {
            const years = yearContext.map(c => c.year);
            const minY = Math.min(...years);
            const maxY = Math.max(...years);

            if (!touchedFilters.minYear && filters.minYear !== minY) {
                updates.minYear = minY;
                hasUpdates = true;
            }
            if (!touchedFilters.maxYear && filters.maxYear !== maxY) {
                updates.maxYear = maxY;
                hasUpdates = true;
            }
        }
    }

    if (hasUpdates) {
        setFilters(prev => ({ ...prev, ...updates }));
    }

  }, [
    allCars, 
    filters.manufacturers, 
    filters.minPrice, filters.maxPrice, filters.minYear, filters.maxYear,
    touchedFilters
  ]);


  // Handlers
  const handleFilterChange = (key: keyof FilterState, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    if (['minPrice', 'maxPrice', 'minYear', 'maxYear'].includes(key)) {
        setTouchedFilters(prev => ({ ...prev, [key]: true }));
    }
  };

  const handleResetFilters = () => {
    if (allCars.length > 0) {
        const prices = allCars.map(c => c.price);
        const years = allCars.map(c => c.year);
        setFilters({
            minPrice: Math.min(...prices),
            maxPrice: Math.max(...prices),
            minYear: Math.min(...years),
            maxYear: Math.max(...years),
            manufacturers: []
        });
    } else {
        setFilters({
            minPrice: 0, maxPrice: 100000, minYear: 1990, maxYear: 2025, manufacturers: [] 
        });
    }
    setTouchedFilters({
        minPrice: false, maxPrice: false, minYear: false, maxYear: false
    });
  };


  const globalStats = useMemo(() => {
    if (allCars.length === 0) return { priceRange: [0, 100000], yearRange: [2000, 2025], manufacturers: [] };

    const prices = allCars.map(c => c.price);
    const years = allCars.map(c => c.year);
    
    const manufCounts: Record<string, number> = {};
    allCars.forEach(c => {
        const m = c.manufacturer || 'Other';
        manufCounts[m] = (manufCounts[m] || 0) + 1;
    });

    const sortedManufs = Object.entries(manufCounts)
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

    return {
        priceRange: [Math.min(...prices), Math.max(...prices)],
        yearRange: [Math.min(...years), Math.max(...years)],
        manufacturers: sortedManufs
    };
  }, [allCars]);

  const currentStats = useMemo(() => {
    if (filteredCars.length === 0) {
        return { 
            priceRange: globalStats.priceRange, 
            yearRange: globalStats.yearRange, 
            manufacturers: {} 
        };
    }

    const prices = filteredCars.map(c => c.price);
    const years = filteredCars.map(c => c.year);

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
    compareList,
    compareColors: COMPARE_COLORS
  };

  if (isLoading) {
      return (
        <div className="h-screen w-screen flex flex-col items-center justify-center bg-slate-50 text-slate-400 gap-4">
            <Loader2 size={40} className="animate-spin text-blue-500" />
            <p className="text-sm font-medium">Loading Dataset...</p>
        </div>
      );
  }

  // Dimension Helper for cleaner classes
  // Gap is 0.5rem (2 * 0.25rem). So half width is calc(50% - 0.25rem)
  const HALF_SIZE = 'lg:w-[calc(50%-0.25rem)] lg:h-[calc(50%-0.25rem)]';

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-100 text-slate-900 overflow-hidden">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 px-6 py-3 flex items-center justify-between shrink-0 z-20 shadow-sm relative">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600 p-2 rounded-lg text-white">
            <LayoutDashboard size={20} />
          </div>
          <div>
             <h1 className="font-bold text-slate-800 text-lg leading-none">Craigslist Cars Lifestyle Fit</h1>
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
                     const newSet = globalSelection.slice(0, maxCompareCount);
                     setCompareList(newSet);
                   }}
                   className="text-xs bg-white/20 hover:bg-white/30 px-3 py-0.5 rounded transition-colors"
                 >
                   Compare Selection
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
      <div className="flex flex-1 overflow-hidden relative">
        <FilterPanel 
          filters={filters} 
          onFilterChange={handleFilterChange}
          onReset={handleResetFilters}
          totalCount={allCars.length}
          shownCount={filteredCars.length}
          selectedCount={globalSelection.length}
          globalStats={globalStats}
          currentStats={currentStats}
        />
        
        {/* Layout Container using Absolute Positioning for Transitions */}
        <main className="flex-1 p-2 overflow-hidden relative w-full h-full">
           
           {/* Quadrant 1: Discover (Top Left) */}
           <div 
             className={`
                bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col 
                transition-all duration-500 ease-in-out
                w-full
                ${expandedView === 'discover' 
                    ? 'absolute inset-0 z-50 shadow-2xl h-full' 
                    : `h-[50%] mb-2 lg:mb-0 lg:absolute lg:top-0 lg:left-0 ${HALF_SIZE} z-10`
                }
             `}
           >
             <div className="absolute top-0 left-0 bg-gray-600 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                Discover
             </div>
             <Discover 
                {...commonProps} 
                onToggleCompare={handleToggleCompare} 
                isExpanded={expandedView === 'discover'}
                onToggleExpand={() => setExpandedView(expandedView === 'discover' ? null : 'discover')}
             />
           </div>

           {/* Quadrant 2: Compare (Top Right) */}
           <div 
             className={`
                bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col
                w-full h-[50%] mb-2 lg:mb-0
                lg:absolute lg:top-0 lg:right-0 ${HALF_SIZE}
             `}
           >
             <div className="absolute top-0 left-0 bg-gray-600 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                Compare
             </div>
             <Compare 
                selectedCars={compareCarsData} 
                maxCount={maxCompareCount} 
                setMaxCount={setMaxCompareCount} 
                colors={COMPARE_COLORS}
             />
           </div>

           {/* Quadrant 3: Summarize (Bottom Left) */}
           <div 
             className={`
                bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col
                w-full h-[50%] mb-2 lg:mb-0
                lg:absolute lg:bottom-0 lg:left-0 ${HALF_SIZE}
             `}
           >
             <div className="absolute top-0 left-0 bg-gray-600 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                Summarize (Clusters)
             </div>
             <Summarize {...commonProps} />
           </div>

           {/* Quadrant 4: Assess (Bottom Right) */}
           <div 
             className={`
                bg-white rounded-lg shadow border border-slate-200 overflow-hidden flex flex-col
                w-full h-[50%]
                lg:absolute lg:bottom-0 lg:right-0 ${HALF_SIZE}
             `}
           >
             <div className="absolute top-0 left-0 bg-gray-500 text-white text-[10px] font-bold px-2 py-1 rounded-br z-20 uppercase tracking-wider">
                LLM Assessment
             </div>
             <Assess {...commonProps} compareCars={compareCarsData} />
           </div>

           {/* Overlay Background for expanded view - Positioned inside main to not cover sidebar */}
           {expandedView && (
               <div 
                 className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm z-40 rounded-lg animate-in fade-in duration-300" 
                 onClick={() => setExpandedView(null)} 
               />
           )}
        </main>
      </div>
    </div>
  );
}

export default App;