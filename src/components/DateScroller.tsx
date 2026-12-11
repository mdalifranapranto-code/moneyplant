import React, { useEffect, useMemo, useRef } from 'react';
import { Calendar } from 'lucide-react';
import { getDatesForScroller } from '../utils/dateUtils';

interface DateScrollerProps {
  selectedDate: string;
  todayDate: string;
  onSelectDate: (dateStr: string) => void;
}

export const DateScroller: React.FC<DateScrollerProps> = ({
  selectedDate,
  todayDate,
  onSelectDate,
}) => {
  const days = useMemo(
    () => getDatesForScroller(selectedDate, todayDate),
    [selectedDate, todayDate]
  );
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const selectedBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (selectedBtnRef.current) {
      selectedBtnRef.current.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    } else if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollLeft = scrollContainerRef.current.scrollWidth;
    }
  }, [selectedDate, todayDate]);

  return (
    <div className="flex items-center gap-2">
      <div
        ref={scrollContainerRef}
        className="no-scrollbar flex flex-1 items-center gap-2 overflow-x-auto py-1"
      >
        {days.map((day) => {
          const isSelected = day.dateStr === selectedDate;
          return (
            <button
              key={day.dateStr}
              ref={isSelected ? selectedBtnRef : undefined}
              type="button"
              onClick={() => onSelectDate(day.dateStr)}
              className={`min-h-[54px] min-w-[50px] shrink-0 flex flex-col items-center justify-center rounded-2xl px-2.5 py-1.5 text-center transition-all ${
                isSelected
                  ? 'bg-gradient-to-br from-violet-600 to-rose-500 text-white shadow-md shadow-violet-500/20'
                  : 'glass-surface-subtle text-[#4A4458] hover:bg-white/90'
              }`}
            >
              <span
                className={`text-[11px] font-medium leading-tight ${
                  isSelected ? 'text-white/90' : 'text-[#645D76]'
                }`}
              >
                {day.isToday ? 'Today' : day.dayShort}
              </span>
              <span className="mt-0.5 font-num text-sm font-bold leading-tight">
                {day.dayNum}
              </span>
            </button>
          );
        })}
      </div>

      {/* Calendar Picker Trigger */}
      <label className="relative min-h-[54px] min-w-[48px] shrink-0 cursor-pointer glass-surface-subtle rounded-2xl flex items-center justify-center text-[#5B21B6] hover:bg-white/90 transition">
        <Calendar className="h-4 w-4" aria-hidden="true" />
        <span className="sr-only">Pick a custom date</span>
        <input
          type="date"
          value={selectedDate}
          onChange={(e) => {
            if (e.target.value) onSelectDate(e.target.value);
          }}
          aria-label="Choose date"
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
    </div>
  );
};
