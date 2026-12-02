import React from 'react';
import { CircleCheck, AlertCircle } from 'lucide-react';

const NOTICE_STYLE = { error: 'bg-[#fbefed] text-[#a6534b]', success: 'bg-[#edf5ef] text-[#477853]', info: 'bg-[#f0f0eb] text-[#756c62]' };

export default function Notice({ children, type = 'info' }) {
  if (!children) return null;
  return <div className={`my-3 flex items-center gap-2 rounded-[3px] px-3 py-2.5 text-[10px] ${NOTICE_STYLE[type] || NOTICE_STYLE.info}`} role="status">{type === 'success' ? <CircleCheck size={17}/> : <AlertCircle size={17}/>}<span>{children}</span></div>;
}
