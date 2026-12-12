import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { cn } from '../../../lib/utils';

export interface MultiSelectOption {
  value: string;
  label: string;
}

interface MultiSelectDropdownProps {
  id?: string;
  label: string;
  placeholder?: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (nextSelected: string[]) => void;
  disabled?: boolean;
  searchable?: boolean;
}

export function MultiSelectDropdown({
  id,
  label,
  placeholder = 'Semua',
  options,
  selected,
  onChange,
  disabled = false,
  searchable = true,
}: MultiSelectDropdownProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (option) =>
        option.label.toLowerCase().includes(q) || option.value.toLowerCase().includes(q)
    );
  }, [options, query]);

  const toggleValue = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((item) => item !== val));
    } else {
      onChange([...selected, val]);
    }
  };

  const selectedLabels = useMemo(() => {
    const labelMap = new Map(options.map((opt) => [opt.value, opt.label]));
    return selected.map((val) => labelMap.get(val) ?? val);
  }, [options, selected]);

  const summaryText =
    selected.length === 0
      ? placeholder
      : selected.length <= 2
        ? selectedLabels.join(', ')
        : `${selectedLabels[0]} +${selected.length - 1} lainnya`;

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={label}
        onClick={() => {
          setOpen((prev) => !prev);
          setQuery('');
        }}
        className={cn(
          'flex h-11 w-full items-center justify-between gap-2 rounded-xl border bg-surface-1 px-3 py-2 text-left text-sm outline-none transition-all',
          open
            ? 'border-accent ring-2 ring-accent/25'
            : 'border-border hover:border-accent/50',
          selected.length > 0 ? 'text-text-h' : 'text-text/80',
          disabled && 'cursor-not-allowed opacity-50'
        )}
      >
        <span className="truncate">{summaryText}</span>
        <span className="flex shrink-0 items-center gap-1.5">
          {selected.length > 0 && !disabled && (
            <span
              role="button"
              tabIndex={-1}
              title={`Hapus pilihan ${label}`}
              onClick={(event) => {
                event.stopPropagation();
                onChange([]);
              }}
              className="rounded-md p-0.5 text-text hover:bg-surface-2 hover:text-text-h"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-text transition-transform duration-200',
              open && 'rotate-180'
            )}
          />
        </span>
      </button>

      {open && (
        <div
          role="listbox"
          aria-multiselectable="true"
          className="absolute left-0 right-0 z-40 mt-2 overflow-hidden rounded-xl border border-border bg-surface-1 shadow-default"
        >
          {searchable && (
            <div className="border-b border-border/80 p-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-text" />
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={`Cari ${label.toLowerCase()}...`}
                  className="h-8 w-full rounded-lg border border-border bg-surface-2/80 pl-8 pr-2.5 text-xs text-text-h outline-none placeholder:text-text/70 focus:border-accent"
                  autoFocus
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-b border-border/60 bg-surface-2/40 px-3 py-1.5 text-[11px]">
            <span className="text-text">{selected.length} dipilih</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChange(options.map((opt) => opt.value))}
                className="font-medium text-accent hover:underline"
              >
                Pilih Semua
              </button>
              {selected.length > 0 && (
                <button
                  type="button"
                  onClick={() => onChange([])}
                  className="font-medium text-text hover:text-text-h hover:underline"
                >
                  Hapus
                </button>
              )}
            </div>
          </div>

          <div className="max-h-56 overflow-y-auto p-1.5">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-4 text-center text-xs text-text">
                Tidak ada opsi yang cocok.
              </p>
            ) : (
              filteredOptions.map((option) => {
                const isChecked = selected.includes(option.value);
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isChecked}
                    onClick={() => toggleValue(option.value)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                      isChecked
                        ? 'bg-accent/15 text-text-h'
                        : 'text-text hover:bg-surface-2 hover:text-text-h'
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors',
                        isChecked
                          ? 'border-accent bg-accent text-white'
                          : 'border-border bg-surface-2'
                      )}
                    >
                      {isChecked && <Check className="h-3 w-3" />}
                    </span>
                    <span className="truncate">{option.label}</span>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
