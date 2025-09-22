import { Button } from "@/components/ui/button";
import { useLanguage } from "@/hooks/useLanguage";

export function SupportButton({ className = "" }: { className?: string }) {
  const { t } = useLanguage();

  return (
    <Button
      asChild
      className={`flex items-center space-x-2 bg-accent text-accent-foreground hover:bg-accent/90 transition-colors ${className}`}
      data-testid="support-button"
    >
      <a 
        href="https://t.me/OblivionUber_bot" 
        target="_blank" 
        rel="noopener noreferrer"
      >
        <i className="fab fa-telegram-plane" />
        <span className="text-sm font-medium">{t('header.support')}</span>
      </a>
    </Button>
  );
}
