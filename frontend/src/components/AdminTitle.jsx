import React from 'react';

export default function AdminTitle({ eyebrow = 'SHOP MANAGEMENT', title, description }) { return <div className="mb-6"><span className="eyebrow">{eyebrow}</span><h1 className="mt-2 font-['Playfair_Display',serif] text-[29px] font-medium tracking-[-.03em] sm:text-[34px]">{title}</h1>{description && <p className="my-[9px] text-[11px] text-[#918780]">{description}</p>}</div>; }
