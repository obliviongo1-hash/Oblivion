import { useState, useEffect, createContext, useContext, ReactNode } from "react";

export type Language = 'ro' | 'ru' | 'en';

interface Translations {
  [key: string]: {
    ro: string;
    ru: string;
    en: string;
  };
}

const translations: Translations = {
  // Header
  'header.protection': {
    ro: 'protecție și mobilitate',
    ru: 'защита и мобильность',
    en: 'protection and mobility'
  },
  'header.support': {
    ro: 'SUPORT ADMIN',
    ru: 'АДМИН ПОДДЕРЖКА',
    en: 'ADMIN SUPPORT'
  },
  
  // Hero section
  'hero.subtitle': {
    ro: 'protecție, inovație și mobilitate pentru toată Moldova 🚖✨',
    ru: 'защита, инновации и мобильность для всей Молдовы 🚖✨',
    en: 'protection, innovation and mobility for all of Moldova 🚖✨'
  },
  'hero.clientTitle': {
    ro: 'Pentru Clienți',
    ru: 'Для Клиентов',
    en: 'For Clients'
  },
  'hero.clientDesc': {
    ro: 'Comandă curse rapide și sigure în toată Moldova',
    ru: 'Заказывайте быстрые и безопасные поездки по всей Молдове',
    en: 'Order fast and safe rides throughout Moldova'
  },
  'hero.driverTitle': {
    ro: 'Pentru Șoferi',
    ru: 'Для Водителей',
    en: 'For Drivers'
  },
  'hero.driverDesc': {
    ro: 'Alătură-te echipei noastre și câștigă bani',
    ru: 'Присоединяйтесь к нашей команде и зарабатывайте деньги',
    en: 'Join our team and earn money'
  },
  'button.clientRegister': {
    ro: 'Înregistrare Client',
    ru: 'Регистрация Клиента',
    en: 'Client Registration'
  },
  'button.clientLogin': {
    ro: 'Intrare Client',
    ru: 'Вход Клиента',
    en: 'Client Login'
  },
  'button.driverRegister': {
    ro: 'Înregistrare Șofer',
    ru: 'Регистрация Водителя',
    en: 'Driver Registration'
  },
  'button.driverLogin': {
    ro: 'Intrare Șofer',
    ru: 'Вход Водителя',
    en: 'Driver Login'
  },
  
  // Features
  'features.title': {
    ro: 'De ce OblivionGo?',
    ru: 'Почему OblivionGo?',
    en: 'Why OblivionGo?'
  },
  'features.subtitle': {
    ro: 'Platforma completă de ride-sharing cu tehnologii avansate pentru Moldova',
    ru: 'Полная платформа каршеринга с передовыми технологиями для Молдовы',
    en: 'Complete ride-sharing platform with advanced technologies for Moldova'
  },
  
  // Pricing
  'pricing.title': {
    ro: 'Tarife Transparente',
    ru: 'Прозрачные Тарифы',
    en: 'Transparent Pricing'
  },
  'pricing.subtitle': {
    ro: 'Prețuri clare în Lei Moldovenești (MDL) cu coeficienți dinamici',
    ru: 'Четкие цены в молдавских леях (MDL) с динамическими коэффициентами',
    en: 'Clear prices in Moldovan Lei (MDL) with dynamic coefficients'
  },
  
  // Forms
  'form.firstName': {
    ro: 'Nume',
    ru: 'Имя',
    en: 'First Name'
  },
  'form.lastName': {
    ro: 'Prenume',
    ru: 'Фамилия',
    en: 'Last Name'
  },
  'form.email': {
    ro: 'Email',
    ru: 'Эл. почта',
    en: 'Email'
  },
  'form.password': {
    ro: 'Parola',
    ru: 'Пароль',
    en: 'Password'
  },
  'form.confirmPassword': {
    ro: 'Confirmare Parola',
    ru: 'Подтвердить Пароль',
    en: 'Confirm Password'
  },
};

// Create context
interface LanguageContextType {
  language: Language;
  changeLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// Provider component
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>('ro');

  useEffect(() => {
    const savedLang = localStorage.getItem('oblivion-go-lang') as Language;
    if (savedLang && ['ro', 'ru', 'en'].includes(savedLang)) {
      setLanguage(savedLang);
    }
  }, []);

  const changeLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('oblivion-go-lang', lang);
  };

  const t = (key: string): string => {
    return translations[key]?.[language] || key;
  };

  return (
    <LanguageContext.Provider value={{ language, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

// Hook to use the context
export function useLanguage() {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
