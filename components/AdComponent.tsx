import React, { useEffect } from 'react';

interface AdComponentProps {
    slot: string;
    style?: React.CSSProperties;
    format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
}

const AdComponent: React.FC<AdComponentProps> = ({ slot, style, format = 'auto' }) => {
    useEffect(() => {
        try {
            if (typeof window !== 'undefined') {
                ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
            }
        } catch (e) {
            console.error("AdSense Error:", e);
        }
    }, []);

    return (
        <div className="ad-container overflow-hidden rounded-2xl border border-gray-100 bg-white/50 p-1 shadow-sm mx-auto w-full max-w-md">
            <ins
                className="adsbygoogle"
                style={style || { display: 'block' }}
                data-ad-client="ca-pub-5240158357882882"
                data-ad-slot={slot}
                data-ad-format={format}
                data-full-width-responsive="true"
            ></ins>
        </div>
    );
};

export default AdComponent;
