import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { NazarLogo } from "@/components/NazarLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SupportButton } from "@/components/SupportButton";
import { useLanguage } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

export default function Landing() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [showModal, setShowModal] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleFormSubmit = async (e: React.FormEvent<HTMLFormElement>, type: string) => {
    e.preventDefault();
    setIsSubmitting(true);

    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    try {
      if (type === 'driver-register') {
        await apiRequest('POST', '/api/drivers/register', data);
        toast({
          title: "Înregistrare reușită",
          description: "Contul de șofer a fost creat. Vă rugăm să vă autentificați.",
        });
      } else {
        // For client registration and login, redirect to Replit Auth
        window.location.href = '/auth';
        return;
      }
      
      setShowModal(null);
    } catch (error) {
      toast({
        title: "Eroare",
        description: "A apărut o eroare. Vă rugăm să încercați din nou.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/60 border-b border-border">
        <div className="container mx-auto px-4">
          <nav className="flex items-center justify-between h-16">
            <div className="flex items-center space-x-4">
              <NazarLogo size="md" />
              <div>
                <h1 className="text-xl font-bold text-primary">OblivionGo</h1>
                <p className="text-xs text-muted-foreground">{t('header.protection')}</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <LanguageSwitcher />
              <SupportButton />
            </div>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-20 overflow-hidden">
        <div className="absolute inset-0 gradient-bg opacity-5"></div>
        <div className="container mx-auto px-4 text-center relative">
          <NazarLogo size="xl" animated className="mx-auto mb-8 pulse-animation" />

          <h1 className="text-5xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent">
            OblivionGo
          </h1>
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            {t('hero.subtitle')}
          </p>

          {/* Role-based CTA buttons */}
          <div className="grid md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            {/* Client Section */}
            <Card className="glass-card">
              <CardContent className="p-8">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-user text-2xl text-primary"></i>
                </div>
                <h3 className="text-2xl font-semibold mb-4">{t('hero.clientTitle')}</h3>
                <p className="text-muted-foreground mb-6">{t('hero.clientDesc')}</p>
                <div className="space-y-3">
                  <Button 
                    className="w-full bg-primary text-primary-foreground hover:bg-primary/90"
                    onClick={() => window.location.href = '/auth'}
                    data-testid="button-client-register"
                  >
                    <i className="fas fa-user-plus mr-2"></i>
                    {t('button.clientRegister')}
                  </Button>
                  <Button 
                    variant="outline"
                    className="w-full"
                    onClick={() => window.location.href = '/auth'}
                    data-testid="button-client-login"
                  >
                    <i className="fas fa-sign-in-alt mr-2"></i>
                    {t('button.clientLogin')}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Driver Section */}
            <Card className="glass-card">
              <CardContent className="p-8">
                <div className="w-16 h-16 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                  <i className="fas fa-car text-2xl text-secondary"></i>
                </div>
                <h3 className="text-2xl font-semibold mb-4">{t('hero.driverTitle')}</h3>
                <p className="text-muted-foreground mb-6">{t('hero.driverDesc')}</p>
                <div className="space-y-3">
                  <Button 
                    className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
                    onClick={() => setShowModal('driver-register')}
                    data-testid="button-driver-register"
                  >
                    <i className="fas fa-id-card mr-2"></i>
                    {t('button.driverRegister')}
                  </Button>
                  <Button 
                    variant="outline"
                    className="w-full"
                    onClick={() => window.location.href = '/auth'}
                    data-testid="button-driver-login"
                  >
                    <i className="fas fa-key mr-2"></i>
                    {t('button.driverLogin')}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">{t('features.title')}</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              {t('features.subtitle')}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {/* Feature cards would go here */}
            <Card className="feature-card glass-card text-center">
              <CardContent className="p-8">
                <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <i className="fas fa-map-marker-alt text-2xl text-primary"></i>
                </div>
                <h3 className="text-xl font-semibold mb-4">Tracking în Timp Real</h3>
                <p className="text-muted-foreground">Urmărește cursele live pe hartă cu actualizări în timp real</p>
              </CardContent>
            </Card>

            <Card className="feature-card glass-card text-center">
              <CardContent className="p-8">
                <div className="w-16 h-16 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <i className="fas fa-shield-alt text-2xl text-secondary"></i>
                </div>
                <h3 className="text-xl font-semibold mb-4">Plăți Securizate</h3>
                <p className="text-muted-foreground">Sistem de plăți sigur în Lei Moldovenești (MDL)</p>
              </CardContent>
            </Card>

            <Card className="feature-card glass-card text-center">
              <CardContent className="p-8">
                <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto mb-6">
                  <i className="fas fa-globe text-2xl text-accent"></i>
                </div>
                <h3 className="text-xl font-semibold mb-4">Multilingv</h3>
                <p className="text-muted-foreground">Disponibil în română, rusă și engleză</p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold mb-4">{t('pricing.title')}</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              {t('pricing.subtitle')}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
            {/* Pricing cards */}
            <Card className="pricing-card glass-card border-2 border-muted">
              <CardContent className="p-8">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="fas fa-car text-2xl text-green-600"></i>
                  </div>
                  <h3 className="text-2xl font-bold mb-2">Econom</h3>
                  <p className="text-muted-foreground">Cel mai accesibil</p>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span>Pornire:</span>
                    <span className="font-bold text-green-600">30 MDL</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Per km:</span>
                    <span className="font-bold text-green-600">4 MDL</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Așteptare/min:</span>
                    <span className="font-bold text-green-600">2 MDL</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="pricing-card glass-card border-2 border-primary scale-105">
              <CardContent className="p-8">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="fas fa-star text-2xl text-primary"></i>
                  </div>
                  <h3 className="text-2xl font-bold mb-2">Confort</h3>
                  <p className="text-muted-foreground">Recomandat</p>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span>Pornire:</span>
                    <span className="font-bold text-primary">45 MDL</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Per km:</span>
                    <span className="font-bold text-primary">5 MDL</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Așteptare/min:</span>
                    <span className="font-bold text-primary">3 MDL</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="pricing-card glass-card border-2 border-muted">
              <CardContent className="p-8">
                <div className="text-center mb-6">
                  <div className="w-16 h-16 bg-secondary/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <i className="fas fa-crown text-2xl text-secondary"></i>
                  </div>
                  <h3 className="text-2xl font-bold mb-2">Confort+</h3>
                  <p className="text-muted-foreground">Premium</p>
                </div>
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <span>Pornire:</span>
                    <span className="font-bold text-secondary">60 MDL</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Per km:</span>
                    <span className="font-bold text-secondary">5 MDL</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Așteptare/min:</span>
                    <span className="font-bold text-secondary">3 MDL</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          <div className="text-center mt-8">
            <p className="text-sm text-muted-foreground">
              * Tarifele pot varia în funcție de cerere și coeficienții dinamici
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-card border-t border-border py-12">
        <div className="container mx-auto px-4">
          <div className="grid md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center space-x-2 mb-4">
                <NazarLogo size="sm" />
                <h3 className="text-lg font-bold text-primary">OblivionGo</h3>
              </div>
              <p className="text-muted-foreground text-sm">
                Platforma modernă de ride-sharing pentru Moldova cu protecție și siguranță garantată.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Legături Rapide</h4>
              <div className="space-y-2 text-sm">
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Despre Noi</a>
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Cum Funcționează</a>
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Prețuri</a>
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Suport</a>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Pentru Șoferi</h4>
              <div className="space-y-2 text-sm">
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Devino Șofer</a>
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Cerințe Documente</a>
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">Beneficii</a>
                <a href="#" className="block text-muted-foreground hover:text-foreground transition-colors">FAQ Șoferi</a>
              </div>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Suport</h4>
              <div className="space-y-3">
                <SupportButton className="w-full justify-start" />
                <div className="text-sm text-muted-foreground">
                  <p>Email: support@oblivion.go</p>
                  <p>Telefon: +373 XXX XXX</p>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-border mt-8 pt-8 text-center">
            <p className="text-sm text-muted-foreground">
              © 2024 OblivionGo. Toate drepturile rezervate. Protecție și mobilitate pentru Moldova.
            </p>
          </div>
        </div>
      </footer>

      {/* Driver Registration Modal */}
      <Dialog open={showModal === 'driver-register'} onOpenChange={() => setShowModal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Înregistrare Șofer</DialogTitle>
          </DialogHeader>
          
          <form onSubmit={(e) => handleFormSubmit(e, 'driver-register')} className="space-y-4">
            <div>
              <Label htmlFor="firstName">{t('form.firstName')}</Label>
              <Input
                id="firstName"
                name="firstName"
                type="text"
                required
                placeholder="Introduceti numele"
                data-testid="input-firstName"
              />
            </div>
            <div>
              <Label htmlFor="lastName">{t('form.lastName')}</Label>
              <Input
                id="lastName"
                name="lastName"
                type="text"
                required
                placeholder="Introduceti prenumele"
                data-testid="input-lastName"
              />
            </div>
            <div>
              <Label htmlFor="email">{t('form.email')}</Label>
              <Input
                id="email"
                name="email"
                type="email"
                required
                placeholder="exemplu@email.com"
                data-testid="input-email"
              />
            </div>
            
            <Button 
              type="submit" 
              className="w-full bg-secondary text-secondary-foreground hover:bg-secondary/90"
              disabled={isSubmitting}
              data-testid="button-submit-driver"
            >
              {isSubmitting ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>
                  Se procesează...
                </>
              ) : (
                <>
                  <i className="fas fa-id-card mr-2"></i>
                  Creează Cont Șofer
                </>
              )}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
