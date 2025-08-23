import React from 'react';
import { RomCard, Rom } from './RomCard';

interface RomGridProps {
  roms: Rom[];
  onFavorite: (id: string) => void;
  onDownload: (id: string) => void;
  showDownloadButton?: boolean;
  emptyMessage?: string;
  hasMoreRoms?: boolean;
  isLoadingMore?: boolean;
}

export function RomGrid({ 
  roms, 
  onFavorite, 
  onDownload, 
  showDownloadButton = true,
  emptyMessage = "No ROMs found",
  hasMoreRoms = false,
  isLoadingMore = false
}: RomGridProps) {
  if (roms.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <div className="text-muted-foreground mb-2">
          <svg
            className="h-12 w-12 mx-auto mb-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1}
              d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
            />
          </svg>
        </div>
        <h3 className="mb-2">No ROMs Available</h3>
        <p className="text-muted-foreground">{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
        {roms.map((rom) => (
          <RomCard
            key={rom.id}
            rom={rom}
            onFavorite={onFavorite}
            onDownload={onDownload}
            showDownloadButton={showDownloadButton}
          />
        ))}
                   </div>
             
             {/* Loading indicator for infinite scroll */}
             {isLoadingMore && (
               <div className="flex justify-center py-4">
                 <div className="flex items-center gap-2 text-muted-foreground">
                   <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-current"></div>
                   Loading more ROMs...
                 </div>
               </div>
             )}
             
             {/* Progress indicator */}
             {!isLoadingMore && hasMoreRoms && (
               <div className="flex justify-center py-2">
                 <div className="text-sm text-muted-foreground">
                   Showing {roms.length} ROMs • Scroll down to load more
                 </div>
               </div>
             )}
           </div>
         );
       }