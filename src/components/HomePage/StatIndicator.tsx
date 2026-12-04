"use client";

import React, { memo } from "react";

// 状态指示器组件
const StatIndicator = memo(({
    icon,
    label,
    value,
    bgColor,
    iconColor,
    onClick,
    expanded,
    isDisabled,
    title
}: {
    icon: React.ReactNode;
    label: string;
    value: string | number;
    bgColor: string;
    iconColor: string;
    onClick?: () => void;
    expanded?: boolean;
    isDisabled?: boolean;
    title?: string;
}) => {
    const className = `flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-gray-600 ${bgColor} ${onClick && !isDisabled ? "cursor-pointer motion-safe:hover:scale-105 motion-safe:transition-[transform,background-color] motion-safe:duration-200" :
        isDisabled ? "cursor-not-allowed" : ""
        }`;
    const content = <>
        {React.cloneElement(icon as React.ReactElement, {
            className: `w-4 h-4 ${iconColor} translate-y-[1px]`,
            'aria-hidden': true,
        })}
        <span className="text-sm whitespace-nowrap">{label}</span>
        <span className="bg-white/50 px-1.5 py-0.5 rounded text-sm min-w-[2rem] text-center whitespace-nowrap tabular-nums">
            {value}
        </span>
    </>;

    return onClick ? (
        <button type="button" disabled={isDisabled} aria-expanded={expanded} onClick={onClick} title={title} className={`${className} focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-500`}>
            {content}
        </button>
    ) : <div className={className} title={title}>{content}</div>;
});

StatIndicator.displayName = 'StatIndicator';

export default StatIndicator;
