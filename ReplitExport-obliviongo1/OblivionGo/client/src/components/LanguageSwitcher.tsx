import { useLanguage, type Language } from "@/hooks/useLanguage";
import { Button } from "@/components/ui/button";

export function LanguageSwitcher() {
  const { language, changeLanguage } = useLanguage();

  const languages: { code: Language; label: string }[] = [
    { code: 'ro', label: 'RO' },
    { code: 'ru', label: 'RU' },
    { code: 'en', label: 'EN' },
  ];

  return (
    <div className="flex bg-muted rounded-lg p-1" data-testid="language-switcher">
      {languages.map(({ code, label }) => (
        <Button
          key={code}
          onClick={() => changeLanguage(code)}
          variant={language === code ? "default" : "ghost"}
          size="sm"
          className={`px-3 py-1 text-sm font-medium ${
            language === code
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
          data-testid={`lang-${code}`}
        >
          {label}
        </Button>
      ))}
    </div>
  );
}
