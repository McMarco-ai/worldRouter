import { h } from '../lib/dom';

/** A labelled −/+ counter. */
export function stepper(opts: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange(n: number): void;
}) {
  let value = opts.value;
  const out = h('output', { class: 'stepper-value', 'aria-live': 'polite' }, String(value));
  const minus = h('button', { type: 'button', class: 'stepper-btn', 'aria-label': `Fewer ${opts.label.toLowerCase()}` }, '−');
  const plus = h('button', { type: 'button', class: 'stepper-btn', 'aria-label': `More ${opts.label.toLowerCase()}` }, '+');
  const sync = () => {
    out.textContent = String(value);
    minus.disabled = value <= opts.min;
    plus.disabled = value >= opts.max;
  };
  minus.addEventListener('click', () => {
    value = Math.max(opts.min, value - 1);
    sync();
    opts.onChange(value);
  });
  plus.addEventListener('click', () => {
    value = Math.min(opts.max, value + 1);
    sync();
    opts.onChange(value);
  });
  sync();
  const el = h(
    'div',
    { class: 'stepper' },
    h('div', { class: 'stepper-text' }, h('span', { class: 'stepper-label' }, opts.label), opts.hint && h('small', null, opts.hint)),
    h('div', { class: 'stepper-controls' }, minus, out, plus),
  );
  return {
    el,
    set(n: number) {
      value = n;
      sync();
    },
  };
}

let fieldSeq = 0;

/** A labelled date input. */
export function dateField(opts: { label: string; value: string; min: string; onChange(v: string): void }) {
  const id = `f${++fieldSeq}`;
  const input = h('input', { type: 'date', id, value: opts.value, min: opts.min, required: true });
  input.addEventListener('change', () => input.value && opts.onChange(input.value));
  const el = h('div', { class: 'field' }, h('label', { for: id }, opts.label), input);
  return { el, input };
}

/** Two or more mutually exclusive options. */
export function segmented<T extends string>(opts: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange(v: T): void;
}) {
  const buttons = opts.options.map((o) =>
    h(
      'button',
      {
        type: 'button',
        role: 'radio',
        class: 'seg-btn',
        'aria-checked': String(o.value === opts.value),
        onclick: () => {
          buttons.forEach((b, i) => b.setAttribute('aria-checked', String(opts.options[i].value === o.value)));
          opts.onChange(o.value);
        },
      },
      o.label,
    ),
  );
  return h('div', { class: 'segmented', role: 'radiogroup', 'aria-label': opts.label }, buttons);
}
