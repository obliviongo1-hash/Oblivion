import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { NazarLogo } from "@/components/NazarLogo";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { SupportButton } from "@/components/SupportButton";
import { useLanguage } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { useLocation } from "wouter";

export default function Auth() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const [loginData, setLoginData] = useState({
    emailOrPhone: '',
    password: '',
  });
  
  const [registerData, setRegisterData] = useState({
    email: '',
    phoneNumber: '',
    password: '',
    firstName: '',
    lastName: '',
  });

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const response = await apiRequest('POST', '/api/auth/login', loginData);
      if (response.ok) {
        const result = await response.json();
        toast({
          title: "Autentificare reușită",
          description: `Bună ziua, ${result.user.firstName}!`,
        });
        // Redirect to appropriate dashboard
        window.location.href = '/';
      }
    } catch (error) {
      toast({
        title: "Eroare la autentificare",
        description: "Email/telefon sau parolă incorectă.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    
    try {
      const response = await apiRequest('POST', '/api/auth/register', registerData);
      if (response.ok) {
        const result = await response.json();
        toast({
          title: "Înregistrare reușită",
          description: `Bine ați venit, ${result.user.firstName}!`,
        });
        // Redirect to client dashboard
        window.location.href = '/';
      }
    } catch (error) {
      toast({
        title: "Eroare la înregistrare",
        description: "Nu s-a putut crea contul. Verificați datele introduse.",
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
                <p className="text-xs text-muted-foreground">Autentificare</p>
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <LanguageSwitcher />
              <SupportButton />
              <Button 
                variant="outline" 
                size="sm" 
                onClick={() => setLocation('/')}
                data-testid="button-back-home"
              >
                Acasă
              </Button>
            </div>
          </nav>
        </div>
      </header>

      <div className="container mx-auto px-4 py-8 max-w-md">
        <Card>
          <CardHeader>
            <CardTitle className="text-center">
              <NazarLogo size="lg" />
              <h2 className="mt-4 text-2xl font-bold">OblivionGo</h2>
              <p className="text-muted-foreground">Platformă de ride-sharing pentru Moldova</p>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Tabs defaultValue="login" className="space-y-4">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login" data-testid="tab-login">Autentificare</TabsTrigger>
                <TabsTrigger value="register" data-testid="tab-register">Înregistrare</TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="space-y-4">
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <Label htmlFor="emailOrPhone">Email sau Număr de telefon</Label>
                    <Input
                      id="emailOrPhone"
                      type="text"
                      value={loginData.emailOrPhone}
                      onChange={(e) => setLoginData(prev => ({ ...prev, emailOrPhone: e.target.value }))}
                      placeholder="exemplu@email.com sau +373xxxxxxxx"
                      required
                      data-testid="input-login-email-phone"
                    />
                  </div>
                  <div>
                    <Label htmlFor="loginPassword">Parola</Label>
                    <Input
                      id="loginPassword"
                      type="password"
                      value={loginData.password}
                      onChange={(e) => setLoginData(prev => ({ ...prev, password: e.target.value }))}
                      placeholder="Introduceți parola"
                      required
                      data-testid="input-login-password"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={isSubmitting}
                    data-testid="button-login-submit"
                  >
                    {isSubmitting ? "Se autentifică..." : "Autentificare"}
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="register" className="space-y-4">
                <form onSubmit={handleRegister} className="space-y-4">
                  <div>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      value={registerData.email}
                      onChange={(e) => setRegisterData(prev => ({ ...prev, email: e.target.value }))}
                      placeholder="exemplu@email.com"
                      required
                      data-testid="input-register-email"
                    />
                  </div>
                  <div>
                    <Label htmlFor="phoneNumber">Număr de telefon</Label>
                    <Input
                      id="phoneNumber"
                      type="tel"
                      value={registerData.phoneNumber}
                      onChange={(e) => setRegisterData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                      placeholder="+373xxxxxxxx"
                      required
                      data-testid="input-register-phone"
                    />
                  </div>
                  <div>
                    <Label htmlFor="firstName">Prenume</Label>
                    <Input
                      id="firstName"
                      type="text"
                      value={registerData.firstName}
                      onChange={(e) => setRegisterData(prev => ({ ...prev, firstName: e.target.value }))}
                      placeholder="Prenumele"
                      required
                      data-testid="input-register-firstname"
                    />
                  </div>
                  <div>
                    <Label htmlFor="lastName">Nume de familie</Label>
                    <Input
                      id="lastName"
                      type="text"
                      value={registerData.lastName}
                      onChange={(e) => setRegisterData(prev => ({ ...prev, lastName: e.target.value }))}
                      placeholder="Numele de familie"
                      required
                      data-testid="input-register-lastname"
                    />
                  </div>
                  <div>
                    <Label htmlFor="registerPassword">Parola</Label>
                    <Input
                      id="registerPassword"
                      type="password"
                      value={registerData.password}
                      onChange={(e) => setRegisterData(prev => ({ ...prev, password: e.target.value }))}
                      placeholder="Minim 6 caractere"
                      required
                      data-testid="input-register-password"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={isSubmitting}
                    data-testid="button-register-submit"
                  >
                    {isSubmitting ? "Se înregistrează..." : "Înregistrare"}
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}