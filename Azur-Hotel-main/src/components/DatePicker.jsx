import { useState, useRef, useEffect, useLayoutEffect } from "react";
import { createPortal } from "react-dom";

const WEEKDAYS_FR = ["L", "M", "M", "J", "V", "S", "D"];
const MONTHS_FR = [
  "Janvier", "Février", "Mars", "Avril", "Mai", "Juin",
  "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre",
];

function fmt(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function parseDateStr(s) {
  if (!s) return null;
  const [y, m, d] = s.split("-").map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function displayFr(s) {
  const d = parseDateStr(s);
  if (!d) return "";
  return d.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

const POPOVER_WIDTH = 280;

/**
 * Custom calendar date picker matching the site's dark editorial theme.
 * Unlike a native <input type="date">, this gives full control over which
 * days are selectable — days before `min` are rendered greyed-out and
 * struck-through, and are not clickable at all (no reliance on the browser's
 * own, sometimes inconsistent, handling of the HTML "min" attribute).
 *
 * The popover is rendered through a portal into document.body and
 * positioned with `fixed` coordinates computed from the trigger button, so
 * it is never clipped by an ancestor's `overflow-hidden` (used throughout
 * this site's cards).
 *
 * value / min are plain "YYYY-MM-DD" strings, same as a native date input.
 */
export default function DatePicker({
  value,
  onChange,
  min,
  placeholder = "jj/mm/aaaa",
  triggerClassName = "",
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState(null);
  const seed = parseDateStr(value) || parseDateStr(min) || new Date();
  const [viewYear, setViewYear] = useState(seed.getFullYear());
  const [viewMonth, setViewMonth] = useState(seed.getMonth());
  const triggerRef = useRef(null);
  const popoverRef = useRef(null);

  function computeCoords() {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const viewportWidth = window.innerWidth;
    let left = rect.left;
    if (left + POPOVER_WIDTH > viewportWidth - 8) {
      left = Math.max(8, rect.right - POPOVER_WIDTH);
    }
    let top = rect.bottom + 8;
    // If there isn't enough room below, open upward instead
    const estimatedHeight = 360;
    if (top + estimatedHeight > window.innerHeight && rect.top > estimatedHeight) {
      top = rect.top - estimatedHeight - 8;
    }
    setCoords({ top, left });
  }

  useLayoutEffect(() => {
    if (open) computeCoords();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (
        triggerRef.current && !triggerRef.current.contains(e.target) &&
        popoverRef.current && !popoverRef.current.contains(e.target)
      ) {
        setOpen(false);
      }
    }
    function handleKeyDown(e) {
      if (e.key === "Escape") setOpen(false);
    }
    function handleReposition() {
      if (open) computeCoords();
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keep the visible month in sync if the value/min changes from outside
  useEffect(() => {
    const d = parseDateStr(value) || parseDateStr(min) || new Date();
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  }, [value, min]);

  const minDate = parseDateStr(min);
  const selectedDate = parseDateStr(value);

  const firstOfMonth = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstOfMonth.getDay() + 6) % 7; // Monday-first grid
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) cells.push(day);

  function isPast(day) {
    if (!minDate) return false;
    const cellDate = new Date(viewYear, viewMonth, day);
    const minOnly = new Date(minDate.getFullYear(), minDate.getMonth(), minDate.getDate());
    return cellDate < minOnly;
  }
  function isSelected(day) {
    return (
      selectedDate &&
      selectedDate.getFullYear() === viewYear &&
      selectedDate.getMonth() === viewMonth &&
      selectedDate.getDate() === day
    );
  }
  function isToday(day) {
    const t = new Date();
    return t.getFullYear() === viewYear && t.getMonth() === viewMonth && t.getDate() === day;
  }

  function selectDay(day) {
    if (isPast(day)) return;
    onChange(fmt(new Date(viewYear, viewMonth, day)));
    setOpen(false);
  }

  function prevMonth() {
    let m = viewMonth - 1, y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    setViewMonth(m); setViewYear(y);
  }
  function nextMonth() {
    let m = viewMonth + 1, y = viewYear;
    if (m > 11) { m = 0; y += 1; }
    setViewMonth(m); setViewYear(y);
  }

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen((o) => !o)}
        className={
          triggerClassName ||
          "w-full text-left bg-transparent text-cream editorial text-lg outline-none [color-scheme:dark]"
        }
      >
        {value ? displayFr(value) : <span className="text-cream/40">{placeholder}</span>}
      </button>

      {open && coords &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ position: "fixed", top: coords.top, left: coords.left, width: POPOVER_WIDTH }}
            className="z-[999] rounded-2xl border border-cream/15 bg-canvasSoft/95 backdrop-blur-xl p-4 shadow-2xl"
          >
            <div className="flex items-center justify-between mb-3">
              <button
                type="button"
                onClick={prevMonth}
                className="text-cream/60 hover:text-cream w-7 h-7 flex items-center justify-center rounded-full hover:bg-cream/10 transition-colors"
                aria-label="Mois précédent"
              >
                ‹
              </button>
              <span className="editorial text-cream text-sm">
                {MONTHS_FR[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="text-cream/60 hover:text-cream w-7 h-7 flex items-center justify-center rounded-full hover:bg-cream/10 transition-colors"
                aria-label="Mois suivant"
              >
                ›
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 mb-1">
              {WEEKDAYS_FR.map((w, i) => (
                <span
                  key={i}
                  className="text-center font-mono text-[9px] uppercase tracking-widest2 text-cream/35 py-1"
                >
                  {w}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {cells.map((day, i) => {
                if (day === null) return <span key={i} />;
                const past = isPast(day);
                const selected = isSelected(day);
                const todayFlag = isToday(day);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={past}
                    onClick={() => selectDay(day)}
                    className={[
                      "w-9 h-9 rounded-full text-[13px] editorial flex items-center justify-center transition-colors",
                      past
                        ? "text-cream/20 line-through cursor-not-allowed"
                        : "text-cream hover:bg-cream/10 cursor-pointer",
                      selected ? "bg-clay text-cream hover:bg-clay" : "",
                      todayFlag && !selected ? "border border-gold/50" : "",
                    ].join(" ")}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
