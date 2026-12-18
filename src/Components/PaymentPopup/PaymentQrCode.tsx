import * as React from 'react';

/** QR encoding stays local. The chain lifecycle owns the immutable payment request. */
export default function PaymentQrCode({ uri, network }: { uri: string; network: string }) {
    const [image, setImage] = React.useState('');
    const [failed, setFailed] = React.useState(false);
    React.useEffect(() => {
        let current = true;
        setImage(''); setFailed(false);
        import('qrcode').then(qr => qr.toDataURL(uri, { errorCorrectionLevel: 'M', margin: 4, width: 320,
            color: { dark: '#000000', light: '#ffffff' } })).then(value => { if (current) setImage(value); })
            .catch(() => { if (current) setFailed(true); });
        return () => { current = false; };
    }, [uri]);
    return <section className="payment-qr" aria-label="Scan payment request">
        <p>Scan with your wallet · {network}</p>
        {image ? <img src={image} width={320} height={320} alt="QR code for this payment request" /> : <p role="status">{failed ? 'QR image unavailable. Open the payment request in your wallet instead.' : 'Preparing payment QR code…'}</p>}
        <a href={uri}>Open this request in your wallet</a>
        <p>Use the network shown above. Scanning does not approve payment. Review the destination, token and amount in your wallet. Pay this request only once.</p>
    </section>;
}
