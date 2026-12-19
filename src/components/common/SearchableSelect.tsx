import Select from "react-select";

export interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  options: SelectOption[];
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
  isDisabled?: boolean;
}

export default function SearchableSelect({
  options,
  value,
  placeholder,
  onChange,
  isDisabled = false,
}: Props) {
  return (
    <Select
  options={options}
  value={options.find((o) => o.value === value) ?? null}
  onChange={(option) => onChange(option?.value ?? "")}
  placeholder={placeholder}
  isSearchable
  isClearable
  isDisabled={isDisabled}
  menuPortalTarget={document.body}
  styles={{
    menuPortal: (base) => ({
      ...base,
      zIndex: 9999,
    }),
    control: (base) => ({
      ...base,
      minHeight: 42,
      backgroundColor: "var(--surface)",
      borderColor: "var(--border-soft)",
    }),
    singleValue: (base) => ({
      ...base,
      color: "var(--ink-900)",
      fontWeight: 600,
    }),
    input: (base) => ({
      ...base,
      color: "var(--ink-900)",
    }),
    placeholder: (base) => ({
      ...base,
      color: "var(--ink-500)",
    }),
    menu: (base) => ({
      ...base,
      backgroundColor: "var(--surface)",
      border: "1px solid var(--border-soft)",
      boxShadow: "0 12px 32px rgba(0,0,0,.28)",
      overflow: "hidden",
    }),
    option: (base, state) => ({
      ...base,
      fontWeight: 600,
      color: state.isSelected ? "#ffffff" : "var(--ink-900)",
      backgroundColor: state.isSelected
        ? "#1f6f6d"
        : state.isFocused
        ? "color-mix(in srgb, #1f6f6d 18%, var(--surface))"
        : "transparent",
      cursor: "pointer",
    }),
    noOptionsMessage: (base) => ({
      ...base,
      color: "var(--ink-500)",
    }),
  }}
/>
  );
}