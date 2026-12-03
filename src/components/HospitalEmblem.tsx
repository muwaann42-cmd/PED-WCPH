import React, { useRef } from 'react';
import { Camera } from 'lucide-react';

interface HospitalEmblemProps {
  customSrc?: string | null;
  onUploadEmblem?: (dataUrl: string) => void;
  onClickEmblem?: () => void;
  size?: 'sm' | 'md' | 'lg';
  editable?: boolean;
}

export const HospitalEmblem: React.FC<HospitalEmblemProps> = ({
  customSrc,
  onUploadEmblem,
  onClickEmblem,
  size = 'md',
  editable = false,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const dims =
    size === 'sm' ? 'w-11 h-11' : size === 'lg' ? 'w-16 h-16' : 'w-12 h-12';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onUploadEmblem) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadEmblem(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const emblemContent = (
    <div
      className={`${dims} rounded-full bg-[#FADCDC] border-2 border-white ring-1 ring-[#D4B082]/60 shadow-md overflow-hidden flex items-center justify-center`}
    >
        {customSrc ? (
          <img
            src={customSrc}
            alt="ตราโรงพยาบาลสมเด็จพระยุพราชเวียงสระ"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        ) : (
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full"
            aria-label="ตราตัวอย่าง โรงพยาบาลสมเด็จพระยุพราชเวียงสระ"
          >
            <defs>
              <linearGradient id="cosmosRing" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#FADCDC" />
                <stop offset="100%" stopColor="#F6B8C3" />
              </linearGradient>
              <linearGradient id="crownGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#F4CE6A" />
                <stop offset="100%" stopColor="#C89328" />
              </linearGradient>
            </defs>
            <circle cx="50" cy="50" r="48" fill="url(#cosmosRing)" />
            <circle cx="50" cy="50" r="42" fill="#FFFDFD" stroke="#D9A84E" strokeWidth="2" />
            {/* Royal Crown motif */}
            <path
              d="M34 32 L38 20 L45 26 L50 14 L55 26 L62 20 L66 32 Z"
              fill="url(#crownGold)"
              stroke="#9D6F16"
              strokeWidth="1.2"
              strokeLinejoin="round"
            />
            <rect x="34" y="32" width="32" height="4" rx="2" fill="url(#crownGold)" />
            {/* Medical Heart + Cross */}
            <path
              d="M50 75 C36 65 29 56 29 47 C29 40 34.5 36 40.5 36 C44.5 36 48 38.2 50 41.2 C52 38.2 55.5 36 59.5 36 C65.5 36 71 40 71 47 C71 56 64 65 50 75 Z"
              fill="#FADCDC"
              stroke="#D95D78"
              strokeWidth="2.2"
            />
            <path
              d="M47.5 46 H52.5 V51 H57.5 V56 H52.5 V61 H47.5 V56 H42.5 V51 H47.5 Z"
              fill="#D95D78"
            />
            {/* Sage laurel accents */}
            <path
              d="M24 58 C22 48 26 40 31 37"
              fill="none"
              stroke="#79B496"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M76 58 C78 48 74 40 69 37"
              fill="none"
              stroke="#79B496"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <text
              x="50"
              y="86"
              textAnchor="middle"
              fontSize="8"
              fontWeight="700"
              fill="#6E4A50"
            >
              รพร.เวียงสระ
            </text>
          </svg>
        )}
      </div>
  );

  return (
    <div className="relative shrink-0 group">
      {onClickEmblem ? (
        <button
          type="button"
          onClick={onClickEmblem}
          aria-label="กลับหน้าหลักหอผู้ป่วย"
          className="block rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D95D78]"
        >
          {emblemContent}
        </button>
      ) : (
        emblemContent
      )}

      {editable && onUploadEmblem && (
        <>
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            title="อัปโหลดรูปตราโรงพยาบาล"
            aria-label="อัปโหลดรูปตราโรงพยาบาล"
            className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-[#FADCDC] text-[#B83E59] flex items-center justify-center shadow hover:bg-[#FFF5F5] transition-colors cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5" />
          </button>
        </>
      )}
    </div>
  );
};
