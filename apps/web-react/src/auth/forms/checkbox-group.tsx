import type { Field } from './use-api-form';

interface Props {
  legend: string;
  options: readonly { value: string; label: string }[];
  hint?: string;
  field: Field<readonly string[]>;
}

/** Chooses any number of options. Its value is the list of the chosen ones. */
export function CheckboxGroup({ legend, options, hint, field }: Props) {
  const chosen = field.value;
  const toggle = (option: string) => {
    field.onChange(
      chosen.includes(option) ? chosen.filter((other) => other !== option) : [...chosen, option],
    );
  };
  return (
    <fieldset>
      <legend>{legend}</legend>
      {hint && <p className="hint">{hint}</p>}
      {options.map(({ value, label }) => (
        <label key={value} className="checkbox">
          <input
            type="checkbox"
            checked={chosen.includes(value)}
            onChange={() => {
              toggle(value);
            }}
          />
          {label}
        </label>
      ))}
      {options.length === 0 && <p>There is nothing to choose yet.</p>}
    </fieldset>
  );
}
