import React from 'react';

export const BackgroundCanvas: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#FCFBFD]"
    >
      {/* Top-left soft lavender glow */}
      <div
        className="absolute -top-28 -left-24 h-[420px] w-[420px] rounded-full opacity-75 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(221, 214, 254, 0.85) 0%, rgba(233, 213, 255, 0.35) 55%, rgba(252, 251, 253, 0) 75%)',
        }}
      />
      {/* Top-right soft light rose glow */}
      <div
        className="absolute -top-16 -right-20 h-[390px] w-[390px] rounded-full opacity-75 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(253, 226, 232, 0.9) 0%, rgba(251, 207, 232, 0.4) 55%, rgba(252, 251, 253, 0) 75%)',
        }}
      />
      {/* Mid-lower gentle lavender-rose ambient wash */}
      <div
        className="absolute top-[42%] left-1/2 h-[460px] w-[520px] -translate-x-1/2 rounded-full opacity-60 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(243, 232, 255, 0.7) 0%, rgba(252, 231, 243, 0.5) 50%, rgba(252, 251, 253, 0) 75%)',
        }}
      />
      {/* Bottom-left rose tint */}
      <div
        className="absolute -bottom-24 -left-16 h-[340px] w-[340px] rounded-full opacity-65 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(254, 205, 211, 0.55) 0%, rgba(252, 251, 253, 0) 75%)',
        }}
      />
    </div>
  );
};
