import { usePaymentLocalization } from '../../localization/PaymentLocalization';
import * as React from 'react';

export interface SelectOption { value: string; label: string; disabled?: boolean }

export default function CheckoutSelect(props: {
    id: string; label: string; value: string; options: SelectOption[];
    onChange: (value: string) => void; disabled: boolean; changedTo?: string;
}) {
    const { t } = usePaymentLocalization();
    const noteId = `${props.id}-changed`;
    return <div className="payment-popup-form-group">
        <label className="payment-popup-label" htmlFor={props.id}>{props.label}</label>
        <select id={props.id} className={`payment-popup-select${props.changedTo ? ' payment-selection-changed' : ''}`}
            value={props.value} disabled={props.disabled || props.options.filter(o => !o.disabled).length <= 1}
            aria-describedby={props.changedTo ? noteId : undefined}
            onChange={event => {
                if (props.options.some(o => o.value === event.target.value && !o.disabled)) props.onChange(event.target.value);
            }}>
            {props.options.map(o => <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>)}
        </select>
        {props.changedTo && <span id={noteId} className="payment-selection-note" aria-live="polite">{t('Changed to {value}', { value: props.changedTo })}</span>}
    </div>;
}
