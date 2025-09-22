import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix for default markers in react-leaflet
import icon from "leaflet/dist/images/marker-icon.png";
import iconShadow from "leaflet/dist/images/marker-shadow.png";

const DefaultIcon = L.icon({
  iconUrl: icon,
  shadowUrl: iconShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

L.Marker.prototype.options.icon = DefaultIcon;

// Custom icons for different marker types
const driverIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="3" y="3" width="18" height="12" rx="2" ry="2"/>
      <circle cx="7" cy="17" r="2"/>
      <circle cx="17" cy="17" r="2"/>
      <path d="M5 9l4-4h6l4 4"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

const clientIcon = new L.Icon({
  iconUrl: 'data:image/svg+xml;base64,' + btoa(`
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
      <circle cx="12" cy="7" r="4"/>
    </svg>
  `),
  iconSize: [32, 32],
  iconAnchor: [16, 32],
  popupAnchor: [0, -32],
});

interface MapLocation {
  lat: number;
  lng: number;
  label?: string;
  type?: 'pickup' | 'destination' | 'driver' | 'client';
}

interface LiveMapProps {
  height?: string;
  center?: [number, number];
  zoom?: number;
  locations?: MapLocation[];
  route?: [number, number][];
  showCurrentLocation?: boolean;
  onLocationSelect?: (lat: number, lng: number) => void;
  className?: string;
}

// Component to handle map events
function MapClickHandler({ onLocationSelect }: { onLocationSelect?: (lat: number, lng: number) => void }) {
  useMapEvents({
    click: (e) => {
      if (onLocationSelect) {
        onLocationSelect(e.latlng.lat, e.latlng.lng);
      }
    },
  });
  return null;
}

export function LiveMap({ 
  height = "400px",
  center = [47.0105, 28.8638], // Chisinau, Moldova center
  zoom = 13,
  locations = [],
  route = [],
  showCurrentLocation = false,
  onLocationSelect,
  className = ""
}: LiveMapProps) {
  const mapRef = useRef<any>(null);

  useEffect(() => {
    // Request user location if showCurrentLocation is true
    if (showCurrentLocation && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          const map = mapRef.current;
          if (map) {
            map.setView([latitude, longitude], 15);
          }
        },
        (error) => {
          console.log("Location access denied:", error);
        }
      );
    }
  }, [showCurrentLocation]);


  const getMarkerIcon = (type?: string) => {
    switch (type) {
      case 'driver':
        return driverIcon;
      case 'client':
        return clientIcon;
      default:
        return DefaultIcon;
    }
  };

  return (
    <div className={`relative ${className}`} style={{ height }} data-testid="live-map">
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: "100%", width: "100%" }}
        ref={mapRef}
      >
        <MapClickHandler onLocationSelect={onLocationSelect} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        {/* Render location markers */}
        {locations.map((location, index) => (
          <Marker
            key={index}
            position={[location.lat, location.lng]}
            icon={getMarkerIcon(location.type)}
          >
            {location.label && (
              <Popup>
                <div className="text-sm font-medium">
                  {location.label}
                </div>
              </Popup>
            )}
          </Marker>
        ))}

        {/* Render route polyline */}
        {route.length > 1 && (
          <Polyline
            positions={route}
            pathOptions={{
              color: '#3b82f6',
              weight: 4,
              opacity: 0.8,
            }}
          />
        )}
      </MapContainer>
      
      {/* Map controls overlay */}
      <div className="absolute top-4 right-4 z-[1000] flex flex-col gap-2">
        {showCurrentLocation && (
          <button
            className="bg-white p-2 rounded-md shadow-md hover:bg-gray-50 transition-colors"
            onClick={() => {
              if (navigator.geolocation && mapRef.current) {
                navigator.geolocation.getCurrentPosition(
                  (position) => {
                    const { latitude, longitude } = position.coords;
                    mapRef.current.setView([latitude, longitude], 15);
                  }
                );
              }
            }}
            title="Locația mea"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <polygon points="3 11 22 2 13 21 11 13 3 11"/>
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}