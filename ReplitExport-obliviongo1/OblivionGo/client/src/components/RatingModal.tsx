import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { StarRating } from "./StarRating";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/useLanguage";
import type { Ride } from "@shared/schema";

interface RatingModalProps {
  ride: Ride | null;
  isOpen: boolean;
  onClose: () => void;
}

export function RatingModal({ ride, isOpen, onClose }: RatingModalProps) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const ratingMutation = useMutation({
    mutationFn: async () => {
      if (!ride) throw new Error("No ride selected");
      await apiRequest('POST', `/api/rides/${ride.id}/rate`, { rating, comment });
    },
    onSuccess: () => {
      toast({
        title: "Evaluare trimisă",
        description: "Mulțumim pentru feedback!",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/rides/client'] });
      onClose();
      // Reset form
      setRating(5);
      setComment("");
    },
    onError: (error: any) => {
      toast({
        title: "Eroare",
        description: error.message || "Nu s-a putut trimite evaluarea",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    ratingMutation.mutate();
  };

  const handleClose = () => {
    setRating(5);
    setComment("");
    onClose();
  };

  if (!ride) return null;

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md" data-testid="rating-modal">
        <DialogHeader>
          <DialogTitle className="text-center">
            Evaluează cursa
          </DialogTitle>
        </DialogHeader>
        
        <div className="space-y-6 py-4">
          <div className="text-center space-y-2">
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Cum a fost experiența cu șoferul?
            </p>
            <div className="flex justify-center">
              <StarRating 
                rating={rating}
                onRatingChange={setRating}
                size="lg"
                data-testid="rating-stars"
              />
            </div>
            <p className="text-xs text-gray-500">
              {rating} din 5 stele
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="comment" className="text-sm font-medium">
              Comentariu (opțional)
            </Label>
            <Textarea
              id="comment"
              placeholder="Spune-ne cum a fost cursa..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              className="resize-none"
              data-testid="input-comment"
            />
          </div>

          <div className="bg-gray-50 dark:bg-gray-800 rounded-lg p-3 space-y-1">
            <div className="flex justify-between text-sm">
              <span>Cursă de la:</span>
              <span className="font-medium">{ride.fromAddress}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Către:</span>
              <span className="font-medium">{ride.toAddress}</span>
            </div>
            {ride.finalPrice && (
              <div className="flex justify-between text-sm">
                <span>Preț:</span>
                <span className="font-medium">{ride.finalPrice} MDL</span>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button 
            variant="outline" 
            onClick={handleClose}
            data-testid="button-cancel"
          >
            Anulează
          </Button>
          <Button 
            onClick={handleSubmit}
            disabled={ratingMutation.isPending}
            data-testid="button-submit"
          >
            {ratingMutation.isPending ? "Se trimite..." : "Trimite evaluarea"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}