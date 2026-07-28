"use client";

import { useMemo, useState } from "react";

export type CalendarEventMarker = {
  date: string; // ISO date, specific occurrence
  label: string;
  type: "event" | "celebration";
  href?: string;
};

export type CalendarRecurringMarker = {
  month: number; // 1-12
  day: number;
  label: string;
  type: "birthday" | "anniversary";
  userId: string;
};

const DOT_STYLE: Record<string, string> = {
  event: "bg-[#3B2E8C]",
  celebration: "bg-[#F2941D]",
  birthday: "bg-pink-500",
  anniversary: "bg-amber-500",
};

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

// Monday-first offset: getDay() is 0=Sun..6=Sat, so shift so Mon=0..Sun=6.
function mondayFirstOffset(year: number, month: number) {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

export default function EventsCalendarWidget({
  events,
  recurring,
}: {
  events: CalendarEventMarker[];
  recurring: CalendarRecurringMarker[];
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed

  const cells = useMemo(() => {
    const total = daysInMonth(viewYear, viewMonth);
    const offset = mondayFirstOffset(viewYear, viewMonth);
    const items: {
      day: number | null;
      markers: { label: string; type: string; href?: string }[];
    }[] = [];

    for (let i = 0; i < offset; i++) items.push({ day: null, markers: [] });

    for (let day = 1; day <= total; day++) {
      const markers: { label: string; type: string; href?: string }[] = [];

      for (const e of events) {
        const d = new Date(e.date);
        if (d.getFullYear() === viewYear && d.getMonth() === viewMonth && d.getDate() === day) {
          markers.push({ label: e.label, type: e.type, href: e.href });
        }
      }
      for (const r of recurring) {
        if (r.month === viewMonth + 1 && r.day === day) {
          markers.push({ label: r.label, type: r.type });
        }
      }

      items.push({ day, markers });
    }

    return items;
  }, [viewYear, viewMonth, events, recurring]);

  function shiftMonth(delta: number) {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) {
      m = 11;
      y -= 1;
    } else if (m > 11) {
      m = 0;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  }

  function goToday() {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  }

  const monthLabel = new Date(viewYear, viewMonth, 1).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-3 mb-4 max-w-xs">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold">{monthLabel}</p>
        <div className="flex items-center gap-0.5">
          <button
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="w-5 h-5 rounded-full hover:bg-gray-100 text-gray-500 text-xs"
          >
            ‹
          </button>
          <button
            onClick={goToday}
            className="text-[10px] px-1.5 py-0.5 rounded-full hover:bg-gray-100 text-gray-500 font-medium"
          >
            Today
          </button>
          <button
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="w-5 h-5 rounded-full hover:bg-gray-100 text-gray-500 text-xs"
          >
            ›
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-0.5 mb-0.5">
        {WEEKDAYS.map((w, i) => (
          <div key={i} className="text-[9px] font-medium text-gray-400 text-center">
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell, i) => {
          const isToday =
            cell.day === today.getDate() &&
            viewMonth === today.getMonth() &&
            viewYear === today.getFullYear();
          return (
            <div
              key={i}
              className={`h-7 rounded-md flex flex-col items-center justify-center gap-px text-[10px] ${
                cell.day === null ? "" : isToday ? "bg-blue-50 font-semibold text-accent" : "text-gray-600"
              }`}
              title={cell.markers.map((m) => m.label).join(", ")}
            >
              {cell.day && <span>{cell.day}</span>}
              {cell.markers.length > 0 && (
                <span className="flex items-center gap-0.5">
                  {cell.markers.slice(0, 3).map((m, j) => (
                    <span
                      key={j}
                      className={`w-1 h-1 rounded-full ${DOT_STYLE[m.type] ?? "bg-gray-400"}`}
                    />
                  ))}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
