import React, { useState } from 'react';
import { Star } from 'lucide-react';

const LABELS = ['', 'Poor', 'Fair', 'Good', 'Very Good', 'Excellent'];

export const StarRating = ({
  value = 0,
  onChange = null,
  readOnly = false,
  size = 22,
  showLabel = false,
}) => {
  const [hovered, setHovered] = useState(0);
  const activeValue = !readOnly && hovered > 0 ? hovered : Number(value) || 0;

  if (readOnly) {
    return (
      <span
        className="rev-stars-row"
        aria-label={`Rated ${activeValue} out of 5 stars`}
      >
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            size={size}
            fill={star <= Math.round(activeValue) ? '#f59e0b' : 'none'}
            color={star <= Math.round(activeValue) ? '#f59e0b' : '#d4d4d8'}
            aria-hidden="true"
          />
        ))}
      </span>
    );
  }

  return (
    <div className="rev-star-picker">
      <div
        className="rev-stars-row"
        role="radiogroup"
        aria-label="Select rating from 1 to 5 stars"
        onMouseLeave={() => setHovered(0)}
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= activeValue;
          return (
            <button
              key={star}
              type="button"
              role="radio"
              aria-checked={Number(value) === star}
              aria-label={`${star} ${star === 1 ? 'star' : 'stars'} — ${LABELS[star]}`}
              className={`rev-star-btn ${filled ? 'filled' : ''}`}
              onMouseEnter={() => setHovered(star)}
              onFocus={() => setHovered(star)}
              onBlur={() => setHovered(0)}
              onClick={() => onChange?.(star)}
            >
              <Star
                size={size}
                fill={filled ? '#f59e0b' : 'none'}
                color={filled ? '#f59e0b' : '#a1a1aa'}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
      {showLabel && activeValue > 0 && (
        <span className="rev-star-label">{LABELS[activeValue]} ({activeValue}/5)</span>
      )}
    </div>
  );
};

export default StarRating;
