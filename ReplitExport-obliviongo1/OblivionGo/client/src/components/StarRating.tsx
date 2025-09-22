import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

interface StarRatingProps {
  rating: number;
  onRatingChange?: (rating: number) => void;
  size?: 'sm' | 'md' | 'lg';
  readonly?: boolean;
  showText?: boolean;
  className?: string;
}

export function StarRating({ 
  rating, 
  onRatingChange, 
  size = 'md',
  readonly = false,
  showText = false,
  className = ""
}: StarRatingProps) {
  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-5 h-5", 
    lg: "w-6 h-6"
  };

  const handleStarClick = (starIndex: number) => {
    if (!readonly && onRatingChange) {
      onRatingChange(starIndex + 1);
    }
  };

  const getRatingText = (rating: number) => {
    if (rating === 0) return "No rating";
    if (rating <= 1) return "Poor";
    if (rating <= 2) return "Fair";
    if (rating <= 3) return "Good";
    if (rating <= 4) return "Very Good";
    return "Excellent";
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <div className="flex items-center" data-testid="star-rating">
        {[0, 1, 2, 3, 4].map((index) => (
          <Star
            key={index}
            className={cn(
              sizeClasses[size],
              index < Math.floor(rating) ? "text-yellow-500 fill-yellow-500" : 
              index < rating ? "text-yellow-500 fill-yellow-200" : 
              "text-gray-300 fill-gray-100",
              !readonly && "cursor-pointer hover:text-yellow-400 hover:fill-yellow-300 transition-colors"
            )}
            onClick={() => handleStarClick(index)}
            data-testid={`star-${index}`}
          />
        ))}
      </div>
      
      {showText && (
        <span className="ml-2 text-sm text-gray-600 dark:text-gray-400" data-testid="rating-text">
          {rating.toFixed(1)} • {getRatingText(rating)}
        </span>
      )}
    </div>
  );
}