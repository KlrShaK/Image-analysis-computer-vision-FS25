
import React, { useState } from 'react';
import { FilterState } from '../types';
import { Search, RotateCcw, Filter } from 'lucide-react';

interface GlobalStats {
    priceRange: number[];
    yearRange: number[];
    manufacturers: { name: string, count: number }[];
}

interface CurrentStats {
    priceRange: number[];
    yearRange: number[];
    manufacturers: Record<string, number>;
}

interface FilterPanelProps {
  filters: FilterState;
  onFilterChange: (key: keyof FilterState, value: any) => void;
  onReset: () => void;
  totalCount: number;
  shownCount: number;
  selectedCount: number;
  globalStats: GlobalStats;
  currentStats: CurrentStats;
}

export const FilterPanel = ({ 
  filters, 
  onFilterChange,
  onReset,
  totalCount, 
  shownCount, 
  selectedCount,
  globalStats,
  currentStats
}: FilterPanelProps) => {
  const [manufSearch, setManufSearch] = useState('');

  const handleManufChange = (m: string) => {
    let newManufs;
    if (filters.manufacturers.includes(m)) {
      newManufs = filters.manufacturers.filter((i: string) => i !== m);
    } else {
      newManufs = [...filters.manufacturers, m];
    }
    onFilterChange('manufacturers', newManufs);
  };

  const handleReset = () => {
    onReset();
    setManufSearch('');
  };

  // We filter the global list of manufacturers by the search term
  const filteredManufacturers = globalStats.manufacturers.filter(m => 
    m.name.toLowerCase().includes(manufSearch.toLowerCase())
  );

  return (
    <div className="w-64 bg-white border-r border-slate-200 flex flex-col h-full shrink-0">
      {/* Header Stats */}
      <div className="p-5 border-b border-slate-100 shrink-0">
        <h2 className="font-bold text-slate-800 text-lg flex items-center gap-2">
            <Filter size={18} />
            Filters
        </h2>
        
        <div className="grid grid-cols-3 gap-2 mt-3 text-center">
            <div className="bg-slate-50 p-1.5 rounded border border-slate-100">
                <div className="text-[9px] text-slate-400 uppercase tracking-wider font-semibold">Total</div>
                <div className="text-sm font-bold text-slate-700">{totalCount}</div>
            </div>
            <div className="bg-blue-50 p-1.5 rounded border border-blue-100">
                <div className="text-[9px] text-blue-400 uppercase tracking-wider font-semibold">Shown</div>
                <div className="text-sm font-bold text-blue-700">{shownCount}</div>
            </div>
            <div className="bg-indigo-50 p-1.5 rounded border border-indigo-100">
                <div className="text-[9px] text-indigo-400 uppercase tracking-wider font-semibold">Selected</div>
                <div className="text-sm font-bold text-indigo-700">{selectedCount}</div>
            </div>
        </div>
      </div>

      {/* Top Controls: Price & Year (Fixed Height) */}
      <div className="p-5 space-y-6 border-b border-slate-100 shrink-0">
        {/* Price Range */}
        <div>
          <div className="flex justify-between items-end mb-1">
             <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Price</label>
             <span className="text-[10px] text-slate-400 font-mono">
                Total: ${globalStats.priceRange[0].toLocaleString()} - ${globalStats.priceRange[1].toLocaleString()}
             </span>
          </div>
          <div className="flex gap-2 items-center">
            <input 
              type="number" 
              value={filters.minPrice}
              onChange={(e) => onFilterChange('minPrice', Number(e.target.value))}
              className="w-full px-2 py-1 border border-slate-300 rounded text-sm bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder={globalStats.priceRange[0].toString()}
            />
            <span className="text-slate-400">-</span>
             <input 
              type="number" 
              value={filters.maxPrice}
              onChange={(e) => onFilterChange('maxPrice', Number(e.target.value))}
              className="w-full px-2 py-1 border border-slate-300 rounded text-sm bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder={globalStats.priceRange[1].toString()}
            />
          </div>
          <div className="text-[9px] text-slate-400 mt-1 text-right">
             Visible range
          </div>
        </div>

         {/* Year Range */}
        <div>
          <div className="flex justify-between items-end mb-1">
             <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">Model Year</label>
             <span className="text-[10px] text-slate-400 font-mono">
                Total: {globalStats.yearRange[0]} - {globalStats.yearRange[1]}
             </span>
          </div>
          <div className="flex gap-2 items-center">
            <input 
              type="number" 
              value={filters.minYear}
              onChange={(e) => onFilterChange('minYear', Number(e.target.value))}
              className="w-full px-2 py-1 border border-slate-300 rounded text-sm bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder={globalStats.yearRange[0].toString()}
            />
            <span className="text-slate-400">-</span>
             <input 
              type="number" 
              value={filters.maxYear}
              onChange={(e) => onFilterChange('maxYear', Number(e.target.value))}
              className="w-full px-2 py-1 border border-slate-300 rounded text-sm bg-white text-slate-900 focus:ring-2 focus:ring-blue-500 outline-none"
              placeholder={globalStats.yearRange[1].toString()}
            />
          </div>
          <div className="text-[9px] text-slate-400 mt-1 text-right">
             Visible range
          </div>
        </div>
      </div>

      {/* Manufacturers: Fills remaining space */}
      <div className="flex flex-col flex-1 min-h-0">
          <div className="px-5 pt-4 pb-2 shrink-0">
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">Manufacturer</label>
            <div className="relative">
                <div className="absolute inset-y-0 left-0 flex items-center pl-2 pointer-events-none">
                <Search size={12} className="text-slate-400" />
                </div>
                <input 
                    type="text"
                    value={manufSearch}
                    onChange={(e) => setManufSearch(e.target.value)}
                    placeholder="Search makes..."
                    className="w-full pl-8 pr-2 py-1 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500 bg-slate-50"
                />
            </div>
          </div>

          {/* Scrollable List */}
          <div className="flex-1 overflow-y-auto px-5 pb-2 space-y-1">
            {filteredManufacturers.map(m => {
              const currentCount = currentStats.manufacturers[m.name] || 0;
              const globalCount = m.count;
              const isSelected = filters.manufacturers.includes(m.name);
              
              const isZero = currentCount === 0;

              return (
              <label key={m.name} className={`flex items-center gap-2 cursor-pointer p-1 rounded transition-colors ${isZero && !isSelected ? 'opacity-50' : 'hover:bg-slate-50'}`}>
                <input 
                  type="checkbox"
                  checked={isSelected}
                  onChange={() => handleManufChange(m.name)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 bg-white h-3 w-3"
                />
                <div className="flex-1 flex justify-between items-center w-full min-w-0">
                    <span className="text-xs text-slate-700 capitalize truncate">{m.name}</span>
                    <span className={`text-[10px] font-mono ${isSelected ? 'text-blue-600 font-bold' : 'text-slate-400'}`}>
                        {currentCount}/{globalCount}
                    </span>
                </div>
              </label>
              );
            })}
          </div>
          
          <div className="p-5 border-t border-slate-100 shrink-0">
             <button 
                onClick={handleReset}
                className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold rounded-lg transition-colors"
             >
                <RotateCcw size={14} />
                Reset Filters
             </button>
          </div>
          {/* Group Members Footer */}
          <div className="p-4 border-t border-slate-200 shrink-0 bg-slate-100 text-[10px] text-slate-500">
            <div className="font-bold uppercase tracking-wider mb-1.5">Group Members</div>
            <div className="space-y-0.5">
              <div>
                21-171-905 | {" "}
                <a href="mailto:alexandru.schneider@uzh.ch" className="text-blue-600 underline">
                  Alexandru Schneider
                </a>
              </div>

              <div>
                01-924-695 | {" "}
                <a href="mailto:andreasdaniel.huesler@uzh.ch " className="text-blue-600 underline">
                  Andreas Daniel Hüsler
                </a>
              </div>

              <div>
                24-744-856 | {" "}
                <a href="mailto:shauryakishore.panwar@uzh.ch" className="text-blue-600 underline">
                  Shaurya Kishore Panwar
                </a>
              </div>
            </div>
          </div>
      </div>
    </div>
  );
};
