import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { NazarLogo } from "@/components/NazarLogo";
import { SupportButton } from "@/components/SupportButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { ObjectUploader } from "@/components/ObjectUploader";
import { useLanguage } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { UploadResult } from "@uppy/core";

export default function DriverApp() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [isOnline, setIsOnline] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<{lat: number, lng: number} | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);

  // Redirect if not authenticated or not a driver
  useEffect(() => {
    if (!isLoading && (!user || user.role !== 'driver')) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/auth";
      }, 500);
    }
  }, [user, isLoading, toast]);

  // Set initial online status
  useEffect(() => {
    if (user) {
      setIsOnline(user.isOnline || false);
    }
  }, [user]);

  // Fetch driver rides
  const { data: rides, isLoading: ridesLoading } = useQuery({
    queryKey: ['/api/rides/driver'],
    enabled: !!user,
  });

  // Update driver status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async (online: boolean) => {
      await apiRequest('PUT', '/api/drivers/status', { isOnline: online });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/auth/user'] });
      toast({
        title: "Status actualizat",
        description: isOnline ? "Sunteți acum online" : "Sunteți acum offline",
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
        description: "Nu s-a putut actualiza statusul.",
        variant: "destructive",
      });
      setIsOnline(!isOnline); // Revert the change
    },
  });

  // Accept ride mutation
  const acceptRideMutation = useMutation({
    mutationFn: async (rideId: string) => {
      await apiRequest('POST', `/api/rides/${rideId}/accept`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/rides/driver'] });
      toast({
        title: "Cursă acceptată",
        description: "Ați acceptat cursa cu succes.",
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
        description: "Nu s-a putut accepta cursa.",
        variant: "destructive",
      });
    },
  });

  // Location update mutation
  const updateLocationMutation = useMutation({
    mutationFn: async (location: {lat: number, lng: number}) => {
      await apiRequest('PUT', '/api/drivers/location', location);
    },
    onError: (error) => {
      console.error('Failed to update location:', error);
      setLocationError('Nu s-a putut actualiza locația');
    },
  });

  // GPS Location tracking
  useEffect(() => {
    if (!isOnline || !user) return;

    let watchId: number | null = null;
    
    // Get initial position
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setCurrentLocation(location);
          setLocationError(null);
          updateLocationMutation.mutate(location);
        },
        (error) => {
          console.error('Geolocation error:', error);
          setLocationError('Nu se poate obține locația. Verificați permisiunile.');
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
      );

      // Watch position changes every 10 seconds when online
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude
          };
          setCurrentLocation(location);
          setLocationError(null);
          updateLocationMutation.mutate(location);
        },
        (error) => {
          console.error('Geolocation watch error:', error);
          setLocationError('Eroare la urmărirea locației');
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 10000 }
      );
    } else {
      setLocationError('Geolocation nu este suportat de browser');
    }

    return () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, [isOnline, user, updateLocationMutation]);

  const handleStatusChange = (checked: boolean) => {
    setIsOnline(checked);
    updateStatusMutation.mutate(checked);
  };

  const handleAcceptRide = (rideId: string) => {
    acceptRideMutation.mutate(rideId);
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

  // Document upload handlers
  const handleGetUploadParameters = async () => {
    const response = await apiRequest('POST', '/api/objects/upload', {});
    const data = await response.json();
    return {
      method: 'PUT' as const,
      url: data.uploadURL,
    };
  };

  const handleDocumentUploadComplete = async (result: UploadResult<Record<string, unknown>, Record<string, unknown>>, docType: 'license' | 'registration') => {
    if (result.successful && result.successful.length > 0) {
      const uploadURL = result.successful[0].uploadURL;
      try {
        const response = await apiRequest('PUT', '/api/documents', { documentURL: uploadURL });
        const data = await response.json();
        
        // Create driver document record
        const documentData = docType === 'license' 
          ? { licenseImageUrl: data.objectPath }
          : { vehicleRegistrationUrl: data.objectPath };
        
        await apiRequest('POST', '/api/drivers/documents', documentData);
        
        toast({
          title: "Document încărcat",
          description: `${docType === 'license' ? 'Permisul de conducere' : 'Pașaportul tehnic'} a fost încărcat cu succes.`,
        });
      } catch (error) {
        toast({
          title: "Eroare",
          description: "Nu s-a putut înregistra documentul.",
          variant: "destructive",
        });
      }
    }
  };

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
                <p className="text-xs text-muted-foreground">Driver Dashboard</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              {/* Driver Approval Status */}
              <div className="flex items-center space-x-2">
                {user?.isApproved ? (
                  user?.activeUntil && new Date() > new Date(user.activeUntil) ? (
                    <Badge variant="destructive" className="bg-red-600">
                      <i className="fas fa-clock-rotate-left mr-1"></i>
                      Aprobare Expirată
                    </Badge>
                  ) : (
                    <div className="flex items-center space-x-2">
                      <Badge variant="default" className="bg-blue-600">
                        <i className="fas fa-check-circle mr-1"></i>
                        Aprobat
                      </Badge>
                      {user?.activeUntil && (
                        <span className="text-xs text-muted-foreground">
                          până la {new Date(user.activeUntil).toLocaleDateString('ro-RO', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit'
                          })}
                        </span>
                      )}
                    </div>
                  )
                ) : (
                  <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                    <i className="fas fa-clock mr-1"></i>
                    În Așteptare de Aprobare
                  </Badge>
                )}
              </div>

              {/* Online/Offline Status */}
              <div className="flex items-center space-x-2">
                <Label htmlFor="online-status" className="text-sm">
                  {isOnline ? "Online" : "Offline"}
                </Label>
                <Switch
                  id="online-status"
                  checked={isOnline}
                  onCheckedChange={handleStatusChange}
                  disabled={updateStatusMutation.isPending || !user?.isApproved || (user?.activeUntil && new Date() > new Date(user.activeUntil))}
                  data-testid="switch-online-status"
                />
                {isOnline ? (
                  <Badge variant="default" className="bg-green-500">
                    <i className="fas fa-circle mr-1"></i>
                    Online
                  </Badge>
                ) : (
                  <Badge variant="secondary">
                    <i className="fas fa-circle mr-1"></i>
                    Offline
                  </Badge>
                )}
              </div>
              
              <span className="text-sm text-muted-foreground">
                {user?.firstName || user?.email}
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
        <Tabs defaultValue="rides" className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="rides" data-testid="tab-rides">Curse</TabsTrigger>
            <TabsTrigger value="documents" data-testid="tab-documents">Documente</TabsTrigger>
            <TabsTrigger value="earnings" data-testid="tab-earnings">Câștiguri</TabsTrigger>
          </TabsList>

          <TabsContent value="rides" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Curse Disponibile / Cursele Mele</CardTitle>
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
                              {ride.estimatedPrice && (
                                <p className="text-sm font-medium text-primary">
                                  Preț estimat: {ride.estimatedPrice} MDL
                                </p>
                              )}
                            </div>
                            <div className="flex items-center space-x-2">
                              {getStatusBadge(ride.status)}
                              {ride.status === 'pending' && (
                                <Button
                                  size="sm"
                                  className="bg-green-500 hover:bg-green-600"
                                  onClick={() => handleAcceptRide(ride.id)}
                                  disabled={acceptRideMutation.isPending}
                                  data-testid={`button-accept-${ride.id}`}
                                >
                                  <i className="fas fa-check mr-1"></i>
                                  Acceptă
                                </Button>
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
                    <p className="text-muted-foreground">
                      {isOnline ? "Nu sunt curse disponibile momentan." : "Activați statusul online pentru a vedea cursele."}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Încărcați Documentele</CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h4 className="font-semibold mb-3">Permis de Conducere (față/verso)</h4>
                  <ObjectUploader
                    maxNumberOfFiles={2}
                    maxFileSize={10485760}
                    onGetUploadParameters={handleGetUploadParameters}
                    onComplete={(result) => handleDocumentUploadComplete(result, 'license')}
                    buttonClassName="w-full"
                  >
                    <div className="flex items-center gap-2">
                      <i className="fas fa-upload"></i>
                      <span>Încarcă Permis Conducere</span>
                    </div>
                  </ObjectUploader>
                </div>

                <div>
                  <h4 className="font-semibold mb-3">Pașaport Tehnic Vehicul (față/verso)</h4>
                  <ObjectUploader
                    maxNumberOfFiles={2}
                    maxFileSize={10485760}
                    onGetUploadParameters={handleGetUploadParameters}
                    onComplete={(result) => handleDocumentUploadComplete(result, 'registration')}
                    buttonClassName="w-full"
                  >
                    <div className="flex items-center gap-2">
                      <i className="fas fa-upload"></i>
                      <span>Încarcă Pașaport Tehnic</span>
                    </div>
                  </ObjectUploader>
                </div>

                <div className="bg-blue-50 p-4 rounded-lg">
                  <div className="flex items-start space-x-3">
                    <i className="fas fa-info-circle text-blue-500 mt-1"></i>
                    <div>
                      <h5 className="font-medium text-blue-900">Informații importante</h5>
                      <p className="text-sm text-blue-700 mt-1">
                        Documentele încărcate vor fi revizuite de administratori în maxim 24 de ore. 
                        Asigurați-vă că imaginile sunt clare și ușor de citit.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="earnings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Statistici Câștiguri</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-6">
                  <Card>
                    <CardContent className="p-6 text-center">
                      <i className="fas fa-coins text-3xl text-yellow-500 mb-3"></i>
                      <h3 className="font-semibold">Câștiguri Astăzi</h3>
                      <p className="text-2xl font-bold text-primary">0 MDL</p>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-6 text-center">
                      <i className="fas fa-calendar-week text-3xl text-blue-500 mb-3"></i>
                      <h3 className="font-semibold">Câștiguri Săptămâna</h3>
                      <p className="text-2xl font-bold text-primary">0 MDL</p>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-6 text-center">
                      <i className="fas fa-car text-3xl text-green-500 mb-3"></i>
                      <h3 className="font-semibold">Curse Completate</h3>
                      <p className="text-2xl font-bold text-primary">
                        {rides ? rides.filter((r: any) => r.status === 'completed').length : 0}
                      </p>
                    </CardContent>
                  </Card>
                </div>

                <div className="mt-6 text-center text-muted-foreground">
                  <p>Statisticile detaliate vor fi disponibile după completarea primelor curse.</p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
