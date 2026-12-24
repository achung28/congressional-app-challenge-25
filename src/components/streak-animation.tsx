'use client';

import 'nextjs-animated-counter/dist/esm/styles.css';

import React, { useState } from 'react';
import { AnimatedCounter } from 'nextjs-animated-counter';
import { useEffect } from 'react';

type StreakAnimationProps = {
  streak: number;
}

function StreakAnimation({ streak }: StreakAnimationProps) {
  const [counterValue, setCounterValue] = useState(streak);

  // Count up by one shortly after showing, so the new streak "ticks" into place.
  useEffect(() => {
    const timer = setTimeout(() => setCounterValue((value) => value + 1), 750);
    return () => clearTimeout(timer);
  }, []);


  return (
    <div className="w-fit">
      <AnimatedCounter value={counterValue} color="white" incrementColor="#FFA500" decrementColor="#FFA500" fontSize="40px" includeDecimals={false} />
    </div>
  );
};

export default StreakAnimation;
