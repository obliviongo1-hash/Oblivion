import { useState, useEffect, useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { MapPin, X } from "lucide-react";

interface AddressSuggestion {
  id: string;
  address: string;
  type: string;
}

interface AddressAutocompleteProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  id?: string;
  required?: boolean;
  onMapClick?: () => void;
  mapMode?: boolean;
  'data-testid'?: string;
}

export function AddressAutocomplete({
  value,
  onChange,
  placeholder = "Introduceți adresa...",
  id,
  required = false,
  onMapClick,
  mapMode = false,
  'data-testid': testId
}: AddressAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Debounced search
  useEffect(() => {
    if (value.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    const timeoutId = setTimeout(async () => {
      setIsLoading(true);
      try {
        const response = await fetch(`/api/addresses/search?query=${encodeURIComponent(value)}`);
        if (response.ok) {
          const data = await response.json();
          setSuggestions(data);
          setIsOpen(data.length > 0);
        }
      } catch (error) {
        console.error('Address search error:', error);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 300);

    return () => clearTimeout(timeoutId);
  }, [value]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current && 
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelectSuggestion = (suggestion: AddressSuggestion) => {
    onChange(suggestion.address);
    setIsOpen(false);
    setSuggestions([]);
  };

  const handleClearInput = () => {
    onChange("");
    setIsOpen(false);
    setSuggestions([]);
    inputRef.current?.focus();
  };

  return (
    <div className="relative w-full">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Input
            ref={inputRef}
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            required={required}
            data-testid={testId}
            className={`pr-8 ${isOpen ? 'rounded-b-none border-b-0' : ''}`}
          />
          
          {/* Clear button */}
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleClearInput}
              className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 p-0 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </Button>
          )}
          
          {/* Loading indicator */}
          {isLoading && (
            <div className="absolute right-8 top-1/2 -translate-y-1/2">
              <div className="animate-spin h-4 w-4 border-2 border-primary border-t-transparent rounded-full" />
            </div>
          )}

          {/* Dropdown */}
          {isOpen && suggestions.length > 0 && (
            <Card 
              ref={dropdownRef}
              className="absolute top-full left-0 right-0 z-50 rounded-t-none border-t-0 max-h-60 overflow-y-auto"
            >
              <CardContent className="p-0">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion.id}
                    type="button"
                    onClick={() => handleSelectSuggestion(suggestion)}
                    className="w-full px-3 py-2 text-left text-sm hover:bg-muted/50 border-b border-border last:border-b-0 focus:bg-muted/50 focus:outline-none transition-colors"
                    data-testid={`suggestion-${suggestion.id}`}
                  >
                    <div className="flex items-center gap-2">
                      <MapPin className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span className="flex-1">{suggestion.address}</span>
                    </div>
                  </button>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
        
        {/* Map selection button */}
        {onMapClick && (
          <Button
            type="button"
            variant={mapMode ? 'default' : 'outline'}
            size="sm"
            onClick={onMapClick}
            data-testid={`${testId}-map-button`}
          >
            <MapPin className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}