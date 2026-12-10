// Mẫu component — thay ComponentName bằng tên thật.
type ComponentNameProps = {
  title: string;
  disabled?: boolean;
  onSelect?: () => void;
};

export function ComponentName({ title, disabled = false, onSelect }: ComponentNameProps) {
  return (
    <button type="button" className="component-name" disabled={disabled} onClick={onSelect}>
      {title}
    </button>
  );
}
