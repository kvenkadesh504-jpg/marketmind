import { Loader2, MapPin, X } from 'lucide-react';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@/lib';
import { ApiError, marketmindApi } from '@/services/api';
import type { LocationSuggestion } from '@/types';

export interface LocationAutocompleteProps {
  label?: string;
  placeholder?: string;
  required?: boolean;
  value: string;
  isSelected: boolean;
  error?: string;
  onQueryChange: (value: string) => void;
  onSelectSuggestion: (suggestion: LocationSuggestion) => void;
  onClear?: () => void;
}

export function LocationAutocomplete({
  label = 'Location / Market',
  placeholder = 'Search city, area, district, state, or country...',
  required = false,
  value,
  isSelected,
  error,
  onQueryChange,
  onSelectSuggestion,
  onClear,
}: LocationAutocompleteProps) {
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [hasSearchedQuery, setHasSearchedQuery] = useState('');

  useEffect(() => {
    function handleOutsideClick(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  useEffect(() => {
    const trimmed = value.trim();
    if (isSelected || trimmed.length < 2) {
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      setFetchError(null);
      void marketmindApi
        .autocompleteLocations(trimmed, 6, controller.signal)
        .then((res) => {
          if (controller.signal.aborted) return;
          setSuggestions(res.suggestions);
          setHasSearchedQuery(trimmed);
          setHighlightedIndex(res.suggestions.length > 0 ? 0 : -1);
          setIsOpen(true);
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setSuggestions([]);
          setHighlightedIndex(-1);
          if (err instanceof ApiError && err.status === 404) {
            setFetchError(
              'Location autocomplete endpoint not found (404). Please restart the FastAPI backend server.',
            );
          } else {
            setFetchError(
              err instanceof Error
                ? err.message
                : 'Unable to fetch location suggestions. Please try again.',
            );
          }
          setIsOpen(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        });
    }, 280);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, isSelected]);

  const handleSelect = (item: LocationSuggestion) => {
    onSelectSuggestion(item);
    setSuggestions([]);
    setHighlightedIndex(-1);
    setFetchError(null);
    setIsOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      if (suggestions.length > 0) {
        setIsOpen(true);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      if (suggestions.length === 0) return;
      event.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter') {
      if (isOpen && highlightedIndex >= 0 && suggestions[highlightedIndex]) {
        event.preventDefault();
        handleSelect(suggestions[highlightedIndex]);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const trimmedValue = value.trim();
  const showDropdown =
    isOpen &&
    !isSelected &&
    trimmedValue.length >= 2 &&
    (isLoading || fetchError !== null || hasSearchedQuery === trimmedValue);

  return (
    <div ref={containerRef} className="relative flex w-full min-w-0 flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
          {label}
        </label>
      )}

      <div className="relative flex min-w-0 items-center">
        <span className="pointer-events-none absolute left-3 inline-flex items-center text-text-secondary">
          <MapPin className="h-4 w-4" aria-hidden="true" />
        </span>

        <input
          id={inputId}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showDropdown}
          aria-controls={showDropdown ? listboxId : undefined}
          aria-activedescendant={
            showDropdown && highlightedIndex >= 0
              ? `${listboxId}-option-${highlightedIndex}`
              : undefined
          }
          aria-invalid={error ? true : undefined}
          autoComplete="off"
          required={required}
          placeholder={placeholder}
          value={value}
          onFocus={() => {
            if (!isSelected && (suggestions.length > 0 || fetchError || hasSearchedQuery)) {
              setIsOpen(true);
            }
          }}
          onChange={(e) => {
            const next = e.target.value;
            onQueryChange(next);
            if (next.trim().length < 2) {
              setIsLoading(false);
              setFetchError(null);
              setSuggestions([]);
              setHighlightedIndex(-1);
              setHasSearchedQuery('');
            }
            setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          className={cn(
            'h-10 w-full rounded-[4px] border bg-surface-elevated pl-9 pr-9 text-sm text-text-primary placeholder:text-text-muted',
            'transition-colors duration-150',
            'focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20',
            error ? 'border-rose focus:border-rose focus:ring-rose/25' : 'border-deep-blue',
          )}
        />

        <span className="absolute right-2.5 inline-flex items-center gap-1">
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin text-cobalt" aria-hidden="true" />
          ) : (
            value.length > 0 && (
              <button
                type="button"
                aria-label="Clear location"
                onClick={() => {
                  onClear?.();
                  onQueryChange('');
                  setSuggestions([]);
                  setFetchError(null);
                  setIsOpen(false);
                }}
                className="rounded p-0.5 text-text-secondary hover:bg-surface hover:text-text-primary cursor-pointer"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )
          )}
        </span>
      </div>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          aria-label="Location suggestions"
          className="absolute top-[calc(100%+4px)] left-0 right-0 z-40 max-h-64 overflow-y-auto rounded-[5px] border border-deep-blue bg-surface shadow-lg"
        >
          {isLoading && (
            <div className="flex items-center gap-2 px-3 py-2.5 text-xs text-text-secondary">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-cobalt" aria-hidden="true" />
              <span>Searching locations...</span>
            </div>
          )}

          {!isLoading && fetchError && (
            <p role="alert" className="px-3 py-2.5 text-xs text-[var(--mm-rose-text)]">
              {fetchError}
            </p>
          )}

          {!isLoading && !fetchError && suggestions.length === 0 && (
            <p className="px-3 py-2.5 text-xs text-text-secondary">
              No matching locations found. Try another city, area, district, or state.
            </p>
          )}

          {!isLoading &&
            !fetchError &&
            suggestions.map((item, idx) => {
              const isHighlighted = idx === highlightedIndex;
              const subline = [item.city, item.state, item.country]
                .filter((part): part is string => Boolean(part && part.trim()))
                .join(', ');

              return (
                <button
                  key={item.place_id}
                  id={`${listboxId}-option-${idx}`}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleSelect(item);
                  }}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className={cn(
                    'flex w-full items-start gap-2.5 border-b border-deep-blue/50 px-3 py-2 text-left last:border-b-0 cursor-pointer',
                    isHighlighted ? 'bg-cobalt/10 text-text-primary' : 'hover:bg-surface-elevated',
                  )}
                >
                  <MapPin
                    className={cn(
                      'mt-0.5 h-3.5 w-3.5 shrink-0',
                      isHighlighted ? 'text-cobalt' : 'text-text-secondary',
                    )}
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-text-primary">
                      {item.name}
                    </span>
                    <span className="block truncate text-[11px] text-text-secondary">
                      {subline || item.display_name}
                    </span>
                  </span>
                </button>
              );
            })}
        </div>
      )}

      {error ? (
        <p role="alert" className="text-xs text-[var(--mm-rose-text)]">
          {error}
        </p>
      ) : (
        trimmedValue.length > 0 &&
        !isSelected && (
          <p className="text-[11px] text-text-secondary">
            Select a matching location from the dropdown list.
          </p>
        )
      )}
    </div>
  );
}
