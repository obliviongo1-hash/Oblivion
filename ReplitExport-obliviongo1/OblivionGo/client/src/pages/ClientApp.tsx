import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { NazarLogo } from "@/components/NazarLogo";
import { SupportButton } from "@/components/SupportButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LiveMap } from "@/components/LiveMap";
import { RatingModal } from "@/components/RatingModal";
import { StarRating } from "@/components/StarRating";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { useLanguage } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import L from "leaflet";
import "leaflet-routing-machine";

export default function ClientApp() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [rideRequest, setRideRequest] = useState({
    fromAddress: '',
    toAddress: '',
    vehicleType: 'confort',
    fromLat: null as number | null,
    fromLng: null as number | null,
    toLat: null as number | null,
    toLng: null as number | null,
  });
  const [mapMode, setMapMode] = useState<'pickup' | 'destination' | 'view'>('view');
  const [nearbyDrivers, setNearbyDrivers] = useState<any[]>([]);
  const [ratingModalOpen, setRatingModalOpen] = useState(false);
  const [selectedRideForRating, setSelectedRideForRating] = useState<any>(null);
  const [routeInfo, setRouteInfo] = useState<{
    distance: number; // in km
    duration: number; // in minutes
    route: [number, number][];
  } | null>(null);

  // Redirect if not authenticated or not a client
  useEffect(() => {
    if (!isLoading && (!user || user.role !== 'client')) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [user, isLoading, toast]);

  // Fetch client rides
  const { data: rides, isLoading: ridesLoading } = useQuery({
    queryKey: ['/api/rides/client'],
    enabled: !!user,
  });

  // Fetch pricing config
  const { data: pricing } = useQuery({
    queryKey: ['/api/pricing'],
  });

  // Fetch nearby drivers for map display - reduced polling as backup
  const { data: drivers, refetch: refetchDrivers } = useQuery({
    queryKey: ['/api/drivers/nearby'],
    enabled: !!user,
    refetchInterval: 60000, // Reduced to 60 seconds as backup
  });

  // Real-time driver locations state
  const [realtimeDrivers, setRealtimeDrivers] = useState<any[]>([]);
  
  // WebSocket connection for real-time updates
  useEffect(() => {
    if (!user) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
    
    ws.onopen = () => {
      // Auth handled by server session, no need to send userId
      console.log('WebSocket connected for real-time driver tracking');
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === 'driver_location_update') {
          // Update driver location in real-time without refetch
          setRealtimeDrivers(prev => {
            const updated = prev.map(driver => 
              driver.id === message.data.driverId 
                ? { ...driver, currentLat: message.data.lat, currentLng: message.data.lng }
                : driver
            );
            // Add new driver if not found
            if (!updated.find(d => d.id === message.data.driverId)) {
              updated.push({
                id: message.data.driverId,
                firstName: message.data.firstName,
                currentLat: message.data.lat,
                currentLng: message.data.lng,
                role: 'driver',
                isOnline: true
              });
            }
            return updated;
          });
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    return () => ws.close();
  }, [user]);

  // Auto-detect current location for pickup address
  useEffect(() => {
    if (!user || rideRequest.fromAddress) return; // Don't override if already set

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const { latitude, longitude } = position.coords;
          setRideRequest(prev => ({
            ...prev,
            fromLat: latitude,
            fromLng: longitude,
            fromAddress: `Locația curentă (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
          }));
          toast({
            title: "Locația detectată",
            description: "Adresa de plecare a fost setată automat la locația dvs. curentă.",
          });
        },
        (error) => {
          console.warn('Geolocation error:', error);
          toast({
            title: "Locația nu poate fi detectată",
            description: "Vă rugăm să introduceți manual adresa de plecare.",
            variant: "default",
          });
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
      );
    }
  }, [user, rideRequest.fromAddress, toast]);

  // Calculate route and pricing when coordinates change
  useEffect(() => {
    if (!rideRequest.fromLat || !rideRequest.fromLng || !rideRequest.toLat || !rideRequest.toLng) {
      setRouteInfo(null);
      return;
    }

    const calculateRoute = async () => {
      try {
        // Use OpenStreetMap routing service (OSRM demo server)
        const response = await fetch(
          `https://router.project-osrm.org/route/v1/driving/${rideRequest.fromLng},${rideRequest.fromLat};${rideRequest.toLng},${rideRequest.toLat}?overview=full&geometries=geojson`
        );
        
        if (!response.ok) {
          throw new Error('Routing service unavailable');
        }

        const data = await response.json();
        
        if (data.routes && data.routes[0]) {
          const route = data.routes[0];
          const distanceKm = route.distance / 1000; // Convert from meters to km
          const durationMinutes = route.duration / 60; // Convert from seconds to minutes
          
          // Convert route coordinates to [lat, lng] format for Leaflet
          const routeCoordinates: [number, number][] = route.geometry.coordinates.map(
            (coord: [number, number]) => [coord[1], coord[0]] // Swap lng,lat to lat,lng
          );
          
          setRouteInfo({
            distance: distanceKm,
            duration: durationMinutes,
            route: routeCoordinates
          });
        }
      } catch (error) {
        console.warn('Could not calculate route, using direct distance:', error);
        
        // Fallback: calculate direct distance using Haversine formula
        const R = 6371; // Earth's radius in kilometers
        const dLat = (rideRequest.toLat - rideRequest.fromLat) * Math.PI / 180;
        const dLng = (rideRequest.toLng - rideRequest.fromLng) * Math.PI / 180;
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(rideRequest.fromLat * Math.PI / 180) * Math.cos(rideRequest.toLat * Math.PI / 180) *
                  Math.sin(dLng / 2) * Math.sin(dLng / 2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        const directDistance = R * c;
        
        // Estimate driving time (assuming average city speed of 30 km/h)
        const estimatedDuration = (directDistance / 30) * 60; // minutes
        
        setRouteInfo({
          distance: directDistance * 1.3, // Add 30% for road routing vs direct distance
          duration: estimatedDuration,
          route: [[rideRequest.fromLat, rideRequest.fromLng], [rideRequest.toLat, rideRequest.toLng]]
        });
      }
    };

    calculateRoute();
  }, [rideRequest.fromLat, rideRequest.fromLng, rideRequest.toLat, rideRequest.toLng]);

  // Create ride mutation
  const createRideMutation = useMutation({
    mutationFn: async (rideData: any) => {
      const response = await apiRequest('POST', '/api/rides', rideData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/rides/client'] });
      setRideRequest({ 
        fromAddress: '', 
        toAddress: '', 
        vehicleType: 'confort',
        fromLat: null,
        fromLng: null,
        toLat: null,
        toLng: null,
      });
      setMapMode('view');
      toast({
        title: "Cursă solicitată",
        description: "Cererea dvs. a fost trimisă șoferilor disponibili.",
      });
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/auth";
        }, 500);
        return;
      }
      toast({
        title: "Eroare",
        description: "Nu s-a putut crea cererea de cursă.",
        variant: "destructive",
      });
    },
  });

  const handleRequestRide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rideRequest.fromAddress || !rideRequest.toAddress) {
      toast({
        title: "Eroare",
        description: "Vă rugăm să completați toate câmpurile.",
        variant: "destructive",
      });
      return;
    }

    createRideMutation.mutate(rideRequest);
  };

  const calculateEstimatedPrice = (vehicleType: string) => {
    if (!pricing || !Array.isArray(pricing)) return 0;
    const config = pricing.find((p: any) => p.vehicleType === vehicleType);
    if (!config) return 0;
    
    const baseFare = parseFloat(config.baseFare);
    const perKm = parseFloat(config.perKmRate);
    const perMinute = parseFloat(config.perMinuteWait);
    const dynamicMultiplier = parseFloat(config.dynamicMultiplier) || 1.0;
    
    if (routeInfo) {
      // Use real route data for accurate pricing
      // Formula: (baseFare + km*perKm + minutes*perMinute) * dynamicMultiplier
      const kmPrice = routeInfo.distance * perKm;
      const timePrice = routeInfo.duration * perMinute;
      const totalPrice = (baseFare + kmPrice + timePrice) * dynamicMultiplier;
      
      return Math.round(totalPrice * 100) / 100; // Round to 2 decimal places
    } else {
      // Fallback estimation: base fare + 5km average
      return baseFare + (perKm * 5);
    }
  };

  const getStatusBadge = (status: string) => {
    const variants = {
      pending: "secondary",
      accepted: "default",
      in_progress: "default",
      completed: "outline",
      cancelled: "destructive",
    } as const;

    return (
      <Badge variant={variants[status as keyof typeof variants] || "secondary"}>
        {status.replace('_', ' ').toUpperCase()}
      </Badge>
    );
  };

  // Location selection handlers
  const handleLocationSelect = (lat: number, lng: number) => {
    if (mapMode === 'pickup') {
      setRideRequest(prev => ({ ...prev, fromLat: lat, fromLng: lng }));
      // Reverse geocode to get address (simplified)
      const address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      setRideRequest(prev => ({ ...prev, fromAddress: address }));
      setMapMode('view');
      toast({
        title: "Locație selectată",
        description: "Punct de plecare selectat pe hartă.",
      });
    } else if (mapMode === 'destination') {
      setRideRequest(prev => ({ ...prev, toLat: lat, toLng: lng }));
      const address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
      setRideRequest(prev => ({ ...prev, toAddress: address }));
      setMapMode('view');
      toast({
        title: "Locație selectată",
        description: "Destinația selectată pe hartă.",
      });
    }
  };

  // Prepare map locations
  const mapLocations = [];
  if (rideRequest.fromLat && rideRequest.fromLng) {
    mapLocations.push({
      lat: rideRequest.fromLat,
      lng: rideRequest.fromLng,
      label: 'Punct de plecare',
      type: 'pickup' as const
    });
  }
  if (rideRequest.toLat && rideRequest.toLng) {
    mapLocations.push({
      lat: rideRequest.toLat,
      lng: rideRequest.toLng,
      label: 'Destinația',
      type: 'destination' as const
    });
  }
  // Merge real-time and polled drivers for map display
  const allDrivers = [...(Array.isArray(drivers) ? drivers : []), ...realtimeDrivers];
  const uniqueDrivers = allDrivers.reduce((acc, driver) => {
    acc[driver.id] = driver; // Latest update wins
    return acc;
  }, {});
  
  Object.values(uniqueDrivers).forEach((driver: any) => {
    if (driver.currentLat && driver.currentLng && driver.isOnline) {
      mapLocations.push({
        lat: parseFloat(driver.currentLat),
        lng: parseFloat(driver.currentLng),
        label: `Șofer ${driver.firstName}`,
        type: 'driver' as const
      });
    }
  });

  // Generate route if both pickup and destination are set
  const route: [number, number][] = (rideRequest.fromLat && rideRequest.fromLng && rideRequest.toLat && rideRequest.toLng)
    ? [[rideRequest.fromLat, rideRequest.fromLng], [rideRequest.toLat, rideRequest.toLng]]
    : [];

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <NazarLogo size="lg" animated />
          <p className="mt-4 text-muted-foreground">Se încarcă...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur border-b border-border">
        <div className="container mx-auto px-4">
          <nav className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <NazarLogo size="md" />
              <div>
                <h1 className="text-xl font-bold text-primary">OblivionGo</h1>
                <p className="text-xs text-muted-foreground">Client Dashboard</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <span className="text-sm text-muted-foreground">
                Bună ziua, {user?.firstName || user?.email}
              </span>
              <LanguageSwitcher />
              <SupportButton />
              <Button 
                variant="outline" 
                size="sm" 
                onClick={async () => {
                  try {
                    await fetch('/api/auth/logout', { method: 'POST' });
                  } catch (error) {
                    console.error('Logout error:', error);
                  }
                  window.location.href = '/auth';
                }}
                data-testid="button-logout"
              >
                Ieșire
              </Button>
            </div>
          </nav>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8">
        <Tabs defaultValue="book-ride" className="space-y-6">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="book-ride" data-testid="tab-book-ride">Comandă Cursă</TabsTrigger>
            <TabsTrigger value="history" data-testid="tab-history">Istoric Curse</TabsTrigger>
          </TabsList>

          <TabsContent value="book-ride" className="space-y-6">
            {/* Request Ride Form */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center">
                  <i className="fas fa-route mr-2 text-primary"></i>
                  Comandă o cursă nouă
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleRequestRide} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="fromAddress">De la</Label>
                      <AddressAutocomplete
                        id="fromAddress"
                        value={rideRequest.fromAddress}
                        onChange={(value) => setRideRequest(prev => ({ ...prev, fromAddress: value }))}
                        placeholder="Introduceți adresa de plecare..."
                        required
                        data-testid="input-from-address"
                        onMapClick={() => setMapMode(mapMode === 'pickup' ? 'view' : 'pickup')}
                        mapMode={mapMode === 'pickup'}
                      />
                    </div>
                    <div>
                      <Label htmlFor="toAddress">La</Label>
                      <AddressAutocomplete
                        id="toAddress"
                        value={rideRequest.toAddress}
                        onChange={(value) => setRideRequest(prev => ({ ...prev, toAddress: value }))}
                        placeholder="Introduceți adresa destinației..."
                        required
                        data-testid="input-to-address"
                        onMapClick={() => setMapMode(mapMode === 'destination' ? 'view' : 'destination')}
                        mapMode={mapMode === 'destination'}
                      />
                    </div>
                  </div>

                  {/* Live Map */}
                  <div className="space-y-2">
                    <Label>
                      Hartă Interactivă {mapMode !== 'view' && (
                        <span className="text-sm text-muted-foreground">
                          - Clicați pe hartă pentru a selecta {mapMode === 'pickup' ? 'punctul de plecare' : 'destinația'}
                        </span>
                      )}
                    </Label>
                    <div className={`rounded-lg overflow-hidden border ${mapMode !== 'view' ? 'border-primary ring-2 ring-primary/20' : 'border-border'}`}>
                      <LiveMap
                        height="300px"
                        locations={mapLocations}
                        route={routeInfo?.route || route}
                        showCurrentLocation={true}
                        onLocationSelect={mapMode !== 'view' ? handleLocationSelect : undefined}
                        className="transition-all duration-200"
                      />
                    </div>
                    {mapMode !== 'view' && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setMapMode('view')}
                        >
                          Anulează Selecția
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* Route Information */}
                  {routeInfo && (
                    <Card className="bg-muted/50">
                      <CardContent className="p-4">
                        <div className="flex items-center gap-2 mb-3">
                          <i className="fas fa-route text-primary"></i>
                          <h3 className="font-semibold">Informații Rută</h3>
                        </div>
                        <div className="grid grid-cols-2 gap-4 text-sm">
                          <div className="flex items-center gap-2">
                            <i className="fas fa-road text-muted-foreground"></i>
                            <span>
                              <strong>Distanță:</strong> {routeInfo.distance.toFixed(1)} km
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <i className="fas fa-clock text-muted-foreground"></i>
                            <span>
                              <strong>Timp:</strong> {Math.round(routeInfo.duration)} min
                            </span>
                          </div>
                        </div>
                        <div className="mt-3 p-3 bg-primary/10 rounded-lg">
                          <div className="text-center">
                            <span className="text-sm text-muted-foreground">Preț calculat pentru {rideRequest.vehicleType}:</span>
                            <div className="text-lg font-bold text-primary">
                              {calculateEstimatedPrice(rideRequest.vehicleType)} MDL
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  <div>
                    <Label htmlFor="vehicleType">Tipul vehiculului</Label>
                    <Select 
                      value={rideRequest.vehicleType} 
                      onValueChange={(value) => setRideRequest(prev => ({ ...prev, vehicleType: value }))}
                    >
                      <SelectTrigger data-testid="select-vehicle-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="econom">
                          Econom - {routeInfo ? 'Preț' : 'Estimare'}: {calculateEstimatedPrice('econom')} MDL
                        </SelectItem>
                        <SelectItem value="confort">
                          Confort - {routeInfo ? 'Preț' : 'Estimare'}: {calculateEstimatedPrice('confort')} MDL
                        </SelectItem>
                        <SelectItem value="confort_plus">
                          Confort+ - {routeInfo ? 'Preț' : 'Estimare'}: {calculateEstimatedPrice('confort_plus')} MDL
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                    disabled={createRideMutation.isPending}
                    data-testid="button-request-ride"
                  >
                    {createRideMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Se trimite cererea...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-car mr-2"></i>
                        Comandă Cursă
                      </>
                    )}
                  </Button>
                </form>
              </CardContent>
            </Card>

            {/* GPS Location Button */}
            <Card>
              <CardContent className="p-6">
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    if (navigator.geolocation) {
                      navigator.geolocation.getCurrentPosition((position) => {
                        toast({
                          title: "Locația detectată",
                          description: `Lat: ${position.coords.latitude}, Lng: ${position.coords.longitude}`,
                        });
                      });
                    }
                  }}
                  data-testid="button-gps"
                >
                  <i className="fas fa-location-arrow mr-2"></i>
                  Detectează locația curentă (GPS)
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="history" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Istoric Curse</CardTitle>
              </CardHeader>
              <CardContent>
                {ridesLoading ? (
                  <div className="text-center py-8">
                    <i className="fas fa-spinner fa-spin text-2xl text-muted-foreground"></i>
                    <p className="mt-2 text-muted-foreground">Se încarcă cursele...</p>
                  </div>
                ) : rides && rides.length > 0 ? (
                  <div className="space-y-4">
                    {rides.map((ride: any) => (
                      <Card key={ride.id} data-testid={`ride-${ride.id}`}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="space-y-1 flex-1">
                              <p className="font-medium">
                                {ride.fromAddress} → {ride.toAddress}
                              </p>
                              <p className="text-sm text-muted-foreground">
                                {new Date(ride.requestedAt).toLocaleString('ro-RO')}
                              </p>
                              <p className="text-sm">
                                Tip: <span className="capitalize">{ride.vehicleType.replace('_', ' ')}</span>
                              </p>
                              {ride.finalPrice && (
                                <p className="text-sm font-medium text-primary">
                                  Preț: {ride.finalPrice} MDL
                                </p>
                              )}
                            </div>
                            <div className="text-right space-y-2">
                              {getStatusBadge(ride.status)}
                              {ride.status === 'completed' && (
                                <div className="mt-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                      setSelectedRideForRating(ride);
                                      setRatingModalOpen(true);
                                    }}
                                    data-testid={`button-rate-${ride.id}`}
                                  >
                                    Evaluează
                                  </Button>
                                </div>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-car text-4xl text-muted-foreground mb-4"></i>
                    <p className="text-muted-foreground">Nu aveți curse încă.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Rating Modal */}
        <RatingModal
          ride={selectedRideForRating}
          isOpen={ratingModalOpen}
          onClose={() => {
            setRatingModalOpen(false);
            setSelectedRideForRating(null);
          }}
        />
      </div>
    </div>
  );
}
