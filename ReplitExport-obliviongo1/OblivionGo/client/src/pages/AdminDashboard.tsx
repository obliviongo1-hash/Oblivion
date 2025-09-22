import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { NazarLogo } from "@/components/NazarLogo";
import { SupportButton } from "@/components/SupportButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { useLanguage } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/authUtils";

export default function AdminDashboard() {
  const { user, isLoading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [showCreateDriverModal, setShowCreateDriverModal] = useState(false);
  const [showApproveDriverModal, setShowApproveDriverModal] = useState(false);
  const [selectedDriverForApproval, setSelectedDriverForApproval] = useState<any>(null);
  const [approvalDuration, setApprovalDuration] = useState<number>(24);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [driverForm, setDriverForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    isTestAccount: false,
  });

  // Redirect if not authenticated or not an admin
  useEffect(() => {
    if (!isLoading && (!user || user.role !== 'admin')) {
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

  // Fetch drivers
  const { data: drivers, isLoading: driversLoading } = useQuery({
    queryKey: ['/api/admin/drivers'],
    enabled: !!user && user.role === 'admin',
  });

  // Fetch clients  
  const { data: clients, isLoading: clientsLoading } = useQuery({
    queryKey: ['/api/admin/clients'],
    enabled: !!user && user.role === 'admin',
  });

  // Fetch pending documents
  const { data: pendingDocuments, isLoading: documentsLoading } = useQuery({
    queryKey: ['/api/admin/documents/pending'],
    enabled: !!user && user.role === 'admin',
  });

  // Fetch pending drivers  
  const { data: pendingDrivers, isLoading: pendingDriversLoading } = useQuery({
    queryKey: ['/api/admin/drivers/pending'],
    enabled: !!user && user.role === 'admin',
  });

  // Fetch pricing config
  const { data: pricing } = useQuery({
    queryKey: ['/api/pricing'],
  });

  // Create driver mutation
  const createDriverMutation = useMutation({
    mutationFn: async (driverData: any) => {
      const response = await apiRequest('POST', '/api/admin/drivers', driverData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/drivers'] });
      setShowCreateDriverModal(false);
      setDriverForm({ firstName: '', lastName: '', email: '', isTestAccount: false });
      toast({
        title: "Șofer creat",
        description: "Contul de șofer a fost creat cu succes.",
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
        description: "Nu s-a putut crea contul de șofer.",
        variant: "destructive",
      });
    },
  });

  // Update driver status mutation
  const updateDriverStatusMutation = useMutation({
    mutationFn: async ({ driverId, isActive, isOnline }: { driverId: string; isActive: boolean; isOnline?: boolean }) => {
      await apiRequest('PUT', `/api/admin/drivers/${driverId}/status`, { isActive, isOnline });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/drivers'] });
      toast({
        title: "Status actualizat",
        description: "Statusul șoferului a fost actualizat.",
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
    },
  });

  // Approve driver mutation
  const approveDriverMutation = useMutation({
    mutationFn: async ({ driverId, activeDuration }: { driverId: string; activeDuration: number }) => {
      await apiRequest('PUT', `/api/admin/drivers/${driverId}/approve`, { activeDuration });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/drivers'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/drivers/pending'] });
      setShowApproveDriverModal(false);
      setSelectedDriverForApproval(null);
      setApprovalDuration(24);
      toast({
        title: "Șofer aprobat",
        description: `Șoferul a fost aprobat pentru ${approvalDuration} ore.`,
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
        description: "Nu s-a putut aproba șoferul.",
        variant: "destructive",
      });
    },
  });

  // Review document mutation
  const reviewDocumentMutation = useMutation({
    mutationFn: async ({ documentId, status }: { documentId: string; status: 'approved' | 'rejected' }) => {
      await apiRequest('PUT', `/api/admin/documents/${documentId}/review`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/documents/pending'] });
      toast({
        title: "Document revizuit",
        description: "Documentul a fost revizuit cu succes.",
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
        description: "Nu s-a putut revizui documentul.",
        variant: "destructive",
      });
    },
  });

  // Update pricing mutation
  const updatePricingMutation = useMutation({
    mutationFn: async (pricingData: any) => {
      const response = await apiRequest('PUT', '/api/admin/pricing', pricingData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pricing'] });
      toast({
        title: "Tarife actualizate",
        description: "Configurația de prețuri a fost actualizată.",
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
        description: "Nu s-au putut actualiza tarifele.",
        variant: "destructive",
      });
    },
  });

  const handleCreateDriver = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      await createDriverMutation.mutateAsync(driverForm);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateDriverStatus = (driverId: string, isActive: boolean, isOnline?: boolean) => {
    updateDriverStatusMutation.mutate({ driverId, isActive, isOnline });
  };

  const handleReviewDocument = (documentId: string, status: 'approved' | 'rejected') => {
    reviewDocumentMutation.mutate({ documentId, status });
  };

  const getDriverStatusBadge = (driver: any) => {
    if (!driver.isActive) {
      return <Badge variant="destructive">Dezactivat</Badge>;
    }
    if (driver.isOnline) {
      return <Badge variant="default" className="bg-green-500">Online</Badge>;
    }
    return <Badge variant="secondary">Offline</Badge>;
  };

  const getDocumentStatusBadge = (status: string) => {
    const variants = {
      pending: "secondary",
      approved: "default",
      rejected: "destructive",
    } as const;

    return (
      <Badge variant={variants[status as keyof typeof variants] || "secondary"}>
        {status.toUpperCase()}
      </Badge>
    );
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
                <p className="text-xs text-muted-foreground">Admin Dashboard</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <Badge variant="default" className="bg-purple-500">
                <i className="fas fa-shield-alt mr-1"></i>
                Administrator
              </Badge>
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
        <Tabs defaultValue="overview" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview" data-testid="tab-overview">Prezentare Generală</TabsTrigger>
            <TabsTrigger value="clients" data-testid="tab-clients">Clienți</TabsTrigger>
            <TabsTrigger value="drivers" data-testid="tab-drivers">Șoferi</TabsTrigger>
            <TabsTrigger value="documents" data-testid="tab-documents">Documente</TabsTrigger>
            <TabsTrigger value="pricing" data-testid="tab-pricing">Tarife</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            {/* Statistics Cards */}
            <div className="grid md:grid-cols-5 gap-6">
              <Card>
                <CardContent className="p-6 text-center">
                  <i className="fas fa-user-friends text-3xl text-purple-500 mb-3"></i>
                  <h3 className="font-semibold">Total Clienți</h3>
                  <p className="text-2xl font-bold text-purple-500" data-testid="stat-total-clients">
                    {clients ? clients.length : 0}
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6 text-center">
                  <i className="fas fa-users text-3xl text-primary mb-3"></i>
                  <h3 className="font-semibold">Total Șoferi</h3>
                  <p className="text-2xl font-bold text-primary" data-testid="stat-total-drivers">
                    {drivers ? drivers.length : 0}
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6 text-center">
                  <i className="fas fa-user-check text-3xl text-green-500 mb-3"></i>
                  <h3 className="font-semibold">Șoferi Online</h3>
                  <p className="text-2xl font-bold text-green-500" data-testid="stat-online-drivers">
                    {drivers ? drivers.filter((d: any) => d.isOnline && d.isActive).length : 0}
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6 text-center">
                  <i className="fas fa-file-alt text-3xl text-yellow-500 mb-3"></i>
                  <h3 className="font-semibold">Documente în Așteptare</h3>
                  <p className="text-2xl font-bold text-yellow-500" data-testid="stat-pending-docs">
                    {pendingDocuments ? pendingDocuments.length : 0}
                  </p>
                </CardContent>
              </Card>
              
              <Card>
                <CardContent className="p-6 text-center">
                  <i className="fas fa-car text-3xl text-blue-500 mb-3"></i>
                  <h3 className="font-semibold">Curse Active</h3>
                  <p className="text-2xl font-bold text-blue-500" data-testid="stat-active-rides">0</p>
                </CardContent>
              </Card>
            </div>

            {/* Quick Actions */}
            <Card>
              <CardHeader>
                <CardTitle>Acțiuni Rapide</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-2 gap-4">
                  <Button 
                    onClick={() => setShowCreateDriverModal(true)}
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                    data-testid="button-create-driver"
                  >
                    <i className="fas fa-user-plus mr-2"></i>
                    Creează Cont Șofer
                  </Button>
                  <Button 
                    variant="outline"
                    className="w-full"
                    onClick={() => queryClient.invalidateQueries()}
                    data-testid="button-refresh-data"
                  >
                    <i className="fas fa-sync-alt mr-2"></i>
                    Reîmprospătează Datele
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="clients" className="space-y-6">
            <h2 className="text-2xl font-bold">Gestionare Clienți</h2>

            <Card>
              <CardContent className="p-6">
                {clientsLoading ? (
                  <div className="text-center py-8">
                    <i className="fas fa-spinner fa-spin text-2xl text-muted-foreground"></i>
                    <p className="mt-2 text-muted-foreground">Se încarcă clienții...</p>
                  </div>
                ) : clients && clients.length > 0 ? (
                  <div className="space-y-4">
                    {clients.map((client: any) => (
                      <Card key={client.id} data-testid={`client-${client.id}`}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-center">
                            <div className="space-y-1">
                              <p className="font-medium">
                                {client.firstName} {client.lastName}
                              </p>
                              <p className="text-sm text-muted-foreground">{client.email}</p>
                              {client.phoneNumber && (
                                <p className="text-sm text-muted-foreground">
                                  <i className="fas fa-phone mr-1"></i>
                                  {client.phoneNumber}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground">
                                Înregistrat: {new Date(client.createdAt).toLocaleDateString('ro-RO')}
                              </p>
                            </div>
                            <div className="flex items-center space-x-4">
                              <Badge 
                                variant={client.isActive ? "default" : "secondary"}
                                className={client.isActive ? "bg-green-500" : ""}
                              >
                                {client.isActive ? "Activ" : "Inactiv"}
                              </Badge>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-user-friends text-4xl text-muted-foreground mb-4"></i>
                    <p className="text-muted-foreground">Nu există clienți înregistrați încă.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="drivers" className="space-y-6">
            <div className="flex justify-between items-center">
              <h2 className="text-2xl font-bold">Gestionare Șoferi</h2>
              <Button 
                onClick={() => setShowCreateDriverModal(true)}
                className="bg-primary text-primary-foreground hover:bg-primary/90"
                data-testid="button-create-driver-page"
              >
                <i className="fas fa-user-plus mr-2"></i>
                Creează Șofer Nou
              </Button>
            </div>

            {/* Pending Drivers Section */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <i className="fas fa-clock text-yellow-500"></i>
                  <span>Șoferi în Așteptare de Aprobare</span>
                  {pendingDrivers && pendingDrivers.length > 0 && (
                    <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                      {pendingDrivers.length}
                    </Badge>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-6">
                {pendingDriversLoading ? (
                  <div className="text-center py-8">
                    <i className="fas fa-spinner fa-spin text-2xl text-muted-foreground"></i>
                    <p className="mt-2 text-muted-foreground">Se încarcă șoferii în așteptare...</p>
                  </div>
                ) : pendingDrivers && pendingDrivers.length > 0 ? (
                  <div className="space-y-4">
                    {pendingDrivers.map((driver: any) => (
                      <Card key={driver.id} className="border-l-4 border-yellow-400" data-testid={`pending-driver-${driver.id}`}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-center">
                            <div className="space-y-1">
                              <p className="font-medium">
                                {driver.firstName} {driver.lastName}
                              </p>
                              <p className="text-sm text-muted-foreground">{driver.email}</p>
                              {driver.phoneNumber && (
                                <p className="text-sm text-muted-foreground">
                                  <i className="fas fa-phone mr-1"></i>
                                  {driver.phoneNumber}
                                </p>
                              )}
                              <p className="text-xs text-muted-foreground">
                                Înregistrat: {new Date(driver.createdAt).toLocaleDateString('ro-RO', {
                                  year: 'numeric',
                                  month: 'long', 
                                  day: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </p>
                            </div>
                            <div className="flex items-center space-x-3">
                              <Badge variant="secondary" className="bg-yellow-100 text-yellow-800">
                                <i className="fas fa-clock mr-1"></i>
                                În așteptare
                              </Badge>
                              <Button
                                onClick={() => {
                                  setSelectedDriverForApproval(driver);
                                  setShowApproveDriverModal(true);
                                }}
                                className="bg-green-600 hover:bg-green-700 text-white"
                                data-testid={`button-approve-driver-${driver.id}`}
                              >
                                <i className="fas fa-check mr-2"></i>
                                Aprobă
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-check-circle text-4xl text-green-400 mb-4"></i>
                    <p className="text-muted-foreground">Nu există șoferi în așteptarea aprobării.</p>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* All Drivers Section */}
            <Card>
              <CardContent className="p-6">
                {driversLoading ? (
                  <div className="text-center py-8">
                    <i className="fas fa-spinner fa-spin text-2xl text-muted-foreground"></i>
                    <p className="mt-2 text-muted-foreground">Se încarcă șoferii...</p>
                  </div>
                ) : drivers && drivers.length > 0 ? (
                  <div className="space-y-4">
                    {drivers.map((driver: any) => (
                      <Card key={driver.id} data-testid={`driver-${driver.id}`}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-center">
                            <div className="space-y-1">
                              <p className="font-medium">
                                {driver.firstName} {driver.lastName}
                              </p>
                              <p className="text-sm text-muted-foreground">{driver.email}</p>
                              <p className="text-xs text-muted-foreground">
                                Creat: {new Date(driver.createdAt).toLocaleDateString('ro-RO')}
                              </p>
                            </div>
                            <div className="flex items-center space-x-4">
                              {getDriverStatusBadge(driver)}
                              <div className="flex items-center space-x-2">
                                <Label htmlFor={`active-${driver.id}`} className="text-sm">Activ</Label>
                                <Switch
                                  id={`active-${driver.id}`}
                                  checked={driver.isActive}
                                  onCheckedChange={(checked) => handleUpdateDriverStatus(driver.id, checked)}
                                  data-testid={`switch-active-${driver.id}`}
                                />
                              </div>
                              {driver.isActive && (
                                <div className="flex items-center space-x-2">
                                  <Label htmlFor={`online-${driver.id}`} className="text-sm">Online</Label>
                                  <Switch
                                    id={`online-${driver.id}`}
                                    checked={driver.isOnline}
                                    onCheckedChange={(checked) => handleUpdateDriverStatus(driver.id, driver.isActive, checked)}
                                    data-testid={`switch-online-${driver.id}`}
                                  />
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
                    <i className="fas fa-users text-4xl text-muted-foreground mb-4"></i>
                    <p className="text-muted-foreground">Nu există șoferi înregistrați încă.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="documents" className="space-y-6">
            <h2 className="text-2xl font-bold">Documente în Așteptare de Aprobare</h2>

            <Card>
              <CardContent className="p-6">
                {documentsLoading ? (
                  <div className="text-center py-8">
                    <i className="fas fa-spinner fa-spin text-2xl text-muted-foreground"></i>
                    <p className="mt-2 text-muted-foreground">Se încarcă documentele...</p>
                  </div>
                ) : pendingDocuments && pendingDocuments.length > 0 ? (
                  <div className="space-y-4">
                    {pendingDocuments.map((doc: any) => (
                      <Card key={doc.id} data-testid={`document-${doc.id}`}>
                        <CardContent className="p-4">
                          <div className="flex justify-between items-start">
                            <div className="space-y-2">
                              <p className="font-medium">Șofer ID: {doc.driverId}</p>
                              <p className="text-sm text-muted-foreground">
                                Trimis: {new Date(doc.createdAt).toLocaleString('ro-RO')}
                              </p>
                              {getDocumentStatusBadge(doc.status)}
                              <div className="mt-2">
                                {doc.licenseImageUrl && (
                                  <p className="text-sm">
                                    <i className="fas fa-id-card mr-1"></i>
                                    Permis de conducere încărcat
                                  </p>
                                )}
                                {doc.vehicleRegistrationUrl && (
                                  <p className="text-sm">
                                    <i className="fas fa-car mr-1"></i>
                                    Pașaport tehnic încărcat
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex space-x-2">
                              <Button
                                size="sm"
                                className="bg-green-500 hover:bg-green-600"
                                onClick={() => handleReviewDocument(doc.id, 'approved')}
                                disabled={reviewDocumentMutation.isPending}
                                data-testid={`button-approve-${doc.id}`}
                              >
                                <i className="fas fa-check mr-1"></i>
                                Aprobă
                              </Button>
                              <Button
                                size="sm"
                                variant="destructive"
                                onClick={() => handleReviewDocument(doc.id, 'rejected')}
                                disabled={reviewDocumentMutation.isPending}
                                data-testid={`button-reject-${doc.id}`}
                              >
                                <i className="fas fa-times mr-1"></i>
                                Respinge
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <i className="fas fa-file-alt text-4xl text-muted-foreground mb-4"></i>
                    <p className="text-muted-foreground">Nu există documente în așteptare de aprobare.</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="pricing" className="space-y-6">
            <h2 className="text-2xl font-bold">Configurare Tarife</h2>

            <div className="grid md:grid-cols-3 gap-6">
              {pricing && pricing.map((config: any) => (
                <Card key={config.vehicleType} data-testid={`pricing-${config.vehicleType}`}>
                  <CardHeader>
                    <CardTitle className="capitalize">
                      {config.vehicleType.replace('_', ' ')}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Tarif de pornire (MDL)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        defaultValue={config.baseFare}
                        onChange={(e) => {
                          const updatedConfig = { ...config, baseFare: e.target.value };
                          updatePricingMutation.mutate(updatedConfig);
                        }}
                        data-testid={`input-base-fare-${config.vehicleType}`}
                      />
                    </div>
                    <div>
                      <Label>Preț per km (MDL)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        defaultValue={config.perKmRate}
                        onChange={(e) => {
                          const updatedConfig = { ...config, perKmRate: e.target.value };
                          updatePricingMutation.mutate(updatedConfig);
                        }}
                        data-testid={`input-per-km-${config.vehicleType}`}
                      />
                    </div>
                    <div>
                      <Label>Preț per minut așteptare (MDL)</Label>
                      <Input
                        type="number"
                        step="0.01"
                        defaultValue={config.perMinuteWait}
                        onChange={(e) => {
                          const updatedConfig = { ...config, perMinuteWait: e.target.value };
                          updatePricingMutation.mutate(updatedConfig);
                        }}
                        data-testid={`input-per-minute-${config.vehicleType}`}
                      />
                    </div>
                    <div>
                      <Label>Multiplicator dinamic</Label>
                      <Input
                        type="number"
                        step="0.1"
                        min="0.5"
                        max="5.0"
                        defaultValue={config.dynamicMultiplier}
                        onChange={(e) => {
                          const updatedConfig = { ...config, dynamicMultiplier: e.target.value };
                          updatePricingMutation.mutate(updatedConfig);
                        }}
                        data-testid={`input-multiplier-${config.vehicleType}`}
                      />
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Create Driver Modal */}
      <Dialog open={showCreateDriverModal} onOpenChange={setShowCreateDriverModal}>
        <DialogContent className="max-w-md" data-testid="modal-create-driver">
          <DialogHeader>
            <DialogTitle>Creează Cont Șofer Nou</DialogTitle>
          </DialogHeader>
          
          <form onSubmit={handleCreateDriver} className="space-y-4">
            <div>
              <Label htmlFor="firstName">Nume</Label>
              <Input
                id="firstName"
                value={driverForm.firstName}
                onChange={(e) => setDriverForm(prev => ({ ...prev, firstName: e.target.value }))}
                required
                placeholder="Introduceti numele"
                data-testid="input-driver-firstName"
              />
            </div>
            <div>
              <Label htmlFor="lastName">Prenume</Label>
              <Input
                id="lastName"
                value={driverForm.lastName}
                onChange={(e) => setDriverForm(prev => ({ ...prev, lastName: e.target.value }))}
                required
                placeholder="Introduceti prenumele"
                data-testid="input-driver-lastName"
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={driverForm.email}
                onChange={(e) => setDriverForm(prev => ({ ...prev, email: e.target.value }))}
                required
                placeholder="exemplu@email.com"
                data-testid="input-driver-email"
              />
            </div>
            
            <div className="flex items-center space-x-2">
              <Switch
                id="testAccount"
                checked={driverForm.isTestAccount}
                onCheckedChange={(checked) => setDriverForm(prev => ({ ...prev, isTestAccount: checked }))}
                data-testid="switch-test-account"
              />
              <Label htmlFor="testAccount">Cont de test (fără documente)</Label>
            </div>
            
            <Button 
              type="submit" 
              className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={isSubmitting || createDriverMutation.isPending}
              data-testid="button-submit-create-driver"
            >
              {isSubmitting || createDriverMutation.isPending ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  Se creează...
                </>
              ) : (
                <>
                  <i className="fas fa-user-plus mr-2"></i>
                  Creează Cont Șofer
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Approve Driver Modal */}
      <Dialog open={showApproveDriverModal} onOpenChange={setShowApproveDriverModal}>
        <DialogContent className="max-w-md" data-testid="modal-approve-driver">
          <DialogHeader>
            <DialogTitle>Aprobă Șoferul</DialogTitle>
          </DialogHeader>
          
          {selectedDriverForApproval && (
            <div className="space-y-4">
              <div className="p-4 bg-muted rounded-lg">
                <p className="font-medium">
                  {selectedDriverForApproval.firstName} {selectedDriverForApproval.lastName}
                </p>
                <p className="text-sm text-muted-foreground">{selectedDriverForApproval.email}</p>
                {selectedDriverForApproval.phoneNumber && (
                  <p className="text-sm text-muted-foreground">
                    <i className="fas fa-phone mr-1"></i>
                    {selectedDriverForApproval.phoneNumber}
                  </p>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  Înregistrat: {new Date(selectedDriverForApproval.createdAt).toLocaleDateString('ro-RO', {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  })}
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="activeDuration">Timpul activ (ore)</Label>
                <div className="space-y-1">
                  <Input
                    id="activeDuration"
                    type="number"
                    min="1"
                    max="720"
                    value={approvalDuration}
                    onChange={(e) => setApprovalDuration(Math.max(1, Math.min(720, parseInt(e.target.value) || 1)))}
                    placeholder="Introduceți ore (1-720)"
                    data-testid="input-approval-duration"
                  />
                  <p className="text-xs text-muted-foreground">
                    Minimul: 1h, Maximul: 720h (30 zile). Actual: <strong>{approvalDuration} ore</strong>
                  </p>
                </div>

                <div className="bg-blue-50 p-3 rounded-lg">
                  <p className="text-sm text-blue-800">
                    <i className="fas fa-info-circle mr-2"></i>
                    Șoferul va fi activ până la: {new Date(new Date().getTime() + approvalDuration * 60 * 60 * 1000).toLocaleDateString('ro-RO', {
                      year: 'numeric',
                      month: 'long', 
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </p>
                </div>
              </div>

              <div className="flex space-x-3">
                <Button
                  variant="outline"
                  onClick={() => {
                    setShowApproveDriverModal(false);
                    setSelectedDriverForApproval(null);
                    setApprovalDuration(24);
                  }}
                  className="flex-1"
                  data-testid="button-cancel-approval"
                >
                  <i className="fas fa-times mr-2"></i>
                  Anulează
                </Button>
                <Button
                  onClick={() => {
                    if (selectedDriverForApproval) {
                      approveDriverMutation.mutate({
                        driverId: selectedDriverForApproval.id,
                        activeDuration: approvalDuration
                      });
                    }
                  }}
                  disabled={approveDriverMutation.isPending}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                  data-testid="button-confirm-approval"
                >
                  {approveDriverMutation.isPending ? (
                    <>
                      <i className="fas fa-spinner fa-spin mr-2"></i>
                      Se aprobă...
                    </>
                  ) : (
                    <>
                      <i className="fas fa-check mr-2"></i>
                      Aprobă pentru {approvalDuration}h
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
