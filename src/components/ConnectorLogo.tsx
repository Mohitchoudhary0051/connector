import React from "react";

interface ConnectorLogoProps {
  size?: number;
  className?: string;
}

/** Simple hand-crafted mark of two linked campus nodes. */
export function ConnectorLogo({ size = 32, className = "" }: ConnectorLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="11" fill="#3B6E57" />
      <path
        d="M14.5 23.5L25.5 16.5"
        stroke="#FAF7F2"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle
        cx="13"
        cy="24.5"
        r="5.2"
        fill="#FAF7F2"
      />
      <circle
        cx="13"
        cy="24.5"
        r="2.2"
        fill="#C46345"
      />
      <circle
        cx="27"
        cy="15.5"
        r="5.2"
        fill="#FAF7F2"
      />
      <circle
        cx="27"
        cy="15.5"
        r="2.2"
        fill="#3B6E57"
      />
    </svg>
  );
}

