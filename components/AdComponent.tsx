import React, { useEffect } from 'react';

interface AdComponentProps {
    slot: string;
    style?: React.CSSProperties;
    format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal' | 'vertical';
}

const AdComponent: React.FC<AdComponentProps> = ({ slot, style, format = 'auto' }) => {
    useEffect(() => {
        try {
            // 1. Ensure the AdSense script is loaded
            const scriptId = 'adsense-script';
            if (!document.getElementById(scriptId)) {
                const script = document.createElement('script');
                script.id = scriptId;
                script.async = true;
                script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5240158357882882";
                script.crossOrigin = "anonymous";
                document.head.appendChild(script);
            }

            // 2. Initialize the ad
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
