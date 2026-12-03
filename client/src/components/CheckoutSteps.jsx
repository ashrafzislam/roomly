// Cart → Delivery details → Payment → Confirmation
const STEPS = ['Cart', 'Delivery', 'Payment', 'Confirmation'];

export default function CheckoutSteps({ current }) {
  return (
    <ol className="checkout-steps" aria-label="Checkout progress">
      {STEPS.map((label, i) => {
        const state = i < current ? 'done' : i === current ? 'current' : '';
        return (
          <li key={label} className={state} aria-current={i === current ? 'step' : undefined}>
            <span className="step-dot" aria-hidden="true">{i < current ? '✓' : i + 1}</span>
            <span className="step-label">{label === 'Delivery' ? <>Delivery<span className="hide-xs"> details</span></> : label}</span>
            {i < current && <span className="sr-only"> (done)</span>}
          </li>
        );
      })}
    </ol>
  );
}
