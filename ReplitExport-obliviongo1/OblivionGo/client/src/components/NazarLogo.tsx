import { useEffect, useRef } from "react";

interface NazarLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  animated?: boolean;
  className?: string;
}

export function NazarLogo({ size = 'md', animated = false, className = '' }: NazarLogoProps) {
  const pupilRef = useRef<HTMLDivElement>(null);

  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-24 h-24',
    xl: 'w-32 h-32',
  };

  const eyeSizes = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-18 h-18',
    xl: 'w-24 h-24',
  };

  const pupilSizes = {
    sm: 'w-3 h-3',
    md: 'w-4 h-4',
    lg: 'w-9 h-9',
    xl: 'w-12 h-12',
  };

  useEffect(() => {
    if (!animated || !pupilRef.current) return;

    const handleMouseMove = (e: MouseEvent) => {
      const pupil = pupilRef.current;
      if (!pupil) return;

      const rect = pupil.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;

      const deltaX = e.clientX - centerX;
      const deltaY = e.clientY - centerY;
      const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
      const maxDistance = size === 'xl' ? 8 : size === 'lg' ? 6 : 4;

      if (distance > 0) {
        const moveX = (deltaX / distance) * Math.min(distance, maxDistance);
        const moveY = (deltaY / distance) * Math.min(distance, maxDistance);
        pupil.style.transform = `translate(${moveX}px, ${moveY}px)`;
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    return () => document.removeEventListener('mousemove', handleMouseMove);
  }, [animated, size]);

  return (
    <div 
      className={`nazar-logo ${sizeClasses[size]} flex items-center justify-center ${animated ? 'glow-effect' : ''} ${className}`}
      data-testid="nazar-logo"
    >
      <div className={`nazar-eye ${eyeSizes[size]} rounded-full flex items-center justify-center ${size === 'xl' ? 'm-4' : size === 'lg' ? 'm-3' : 'm-1'}`}>
        <div 
          ref={pupilRef}
          className={`nazar-pupil ${pupilSizes[size]} rounded-full transition-transform duration-300`}
        />
      </div>
    </div>
  );
}
